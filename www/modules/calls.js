'use strict';
let callDemo=null,callSpeechId=0;
const novaSpeech=cap?.Plugins?.NovaSpeech;
const callPause=ms=>new Promise(r=>setTimeout(r,ms));
function callLive(entry){return callDemo===entry&&state.page==='chat'&&!!state.user;}
function cancelCallDemo(animate=true){
 const entry=callDemo;if(!entry)return;callDemo=null;stopCallSpeech(entry);
 stopVoice();document.body.classList.remove('nova-call-active');
 $('callPanel')?.remove();$('callBeams')?.remove();
 if(centeredProfile?.source===entry.source){centeredProfile.clone.classList.remove('call-absorbed','call-ringing');if(animate)centeredProfile.clone.style.opacity='1';releaseCenteredProfile(animate)}
}
function callCommand(text){return WassGoCommandKit.callDecision(text)}
function finishCallDecision(entry,decision){
 if(!callLive(entry))return;
 if(decision==='reject'){cancelCallDemo(true);return;}
 if(entry.phase!=='ringing')return;
 entry.phase='connected';showCallPanel(entry);

}
function stopCallSpeech(entry){
 entry.recognizing=false;entry.starting=false;WassGoMic.release(entry.micLease);entry.micLease=null;
 const session=entry.speechSession;entry.speechSession=0;
 if(session)entry.driver?.stop({session}).catch(()=>{});
 for(const listener of entry.speechListeners||[])listener.remove().catch(()=>{});
 entry.speechListeners=[];
}
async function listenForCall(entry){
 if(!callLive(entry)||entry.starting||entry.recognizing||!isForeground())return;
 const driver=createCommandCapture(entry.engine||commandEngine());if(!driver.available){error('Seçilen ses motoru bulunamadı.');return;}entry.engine=driver.engine;entry.driver=driver;
 const lease=WassGoMic.claim("call-demo");if(!lease)return;entry.micLease=lease;const session=++callSpeechId;entry.speechSession=session;entry.starting=true;entry.speechListeners=[];
 const active=()=>callLive(entry)&&entry.speechSession===session&&WassGoMic.owns(lease);
 try{
  let perm=await speech.checkPermissions();if(!active())return;
  if(perm.speechRecognition!=='granted')perm=await speech.requestPermissions();
  if(!active())return;
  if(perm.speechRecognition!=='granted')throw Error('Mikrofon izni gerekli.');
  if(!isForeground())return;
  const result=await driver.addListener('result',event=>{
   if(!active()||!isForeground()||speaking||entry.announcing||event.session!==session||event.mode!=='call'||!reliableCommandResult(event,driver.engine)||!callCommand(event.text))return;
   WassGoCommands.dispatch('call-demo',event.text,'voice');
  });
  if(!active()){await result.remove();return;}entry.speechListeners.push(result);
  const failure=await driver.addListener('voiceError',event=>{
   if(!active()||event.session!==session)return;
   stopCallSpeech(entry);error('Ses tanıma kesildi. Nova’ya dokunarak tekrar başlatabilirsin.');
  });
  if(!active()){await failure.remove();return;}entry.speechListeners.push(failure);
  await driver.start({session,mode:'call',armed:!entry.announcing&&!speaking},lease);
  if(!active()){await driver.stop({session});return;}
  entry.recognizing=true;
 }catch(e){if(active()){stopCallSpeech(entry);error(e?.message||'Ses tanıma başlatılamadı.');}}
 finally{if(active()){entry.starting=false;if(!entry.recognizing&&!isForeground())stopCallSpeech(entry)}}
}
function bindCallTouch(el,entry,allowAccept){
 let timer=0,held=false;
 el.onpointerdown=()=>{held=false;timer=setTimeout(()=>{held=true;if(callLive(entry))WassGoCommands.dispatch('call-demo','reddet','touch')},850)};
 el.onpointerup=el.onpointercancel=el.onpointerleave=()=>clearTimeout(timer);
 el.oncontextmenu=e=>e.preventDefault();
 el.onclick=e=>{e.stopPropagation();if(!held&&allowAccept&&callLive(entry))WassGoCommands.dispatch('call-demo','aç','touch');};
}
function showCallPanel(entry){
 if(!callLive(entry)||$('callPanel'))return;
 if(centeredProfile?.source===entry.source)centeredProfile.clone.classList.add('call-absorbed');
 const panel=node('div','');panel.id='callPanel';panel.setAttribute('role','region');panel.setAttribute('aria-label','Zeynep, temsili görüntülü arama');
 panel.innerHTML='<img id="callHuman" src="test-media/call-human.webp" alt="Zeynep için temsili insan hologramı"><div id="callProjector" aria-hidden="true"></div><strong>Zeynep</strong><small>TEST · TEMSİLİ HOLOGRAM</small>';
 document.body.append(panel);bindCallTouch($('callHuman'),entry,false);
}
function drawCallBeams(){
 const entry=callDemo,c=$('callBeams'),cat=$('miniCat');if(!entry||!c||!cat||!cat._wgCallEyes)return;
 const target=entry.phase==='connected'?$('callProjector'):(centeredProfile?.source===entry.source?centeredProfile.clone:entry.source)?.querySelector('.avatar');if(!target)return;
 const w=window.innerWidth,h=window.innerHeight,d=Math.min(2,window.devicePixelRatio||1);
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 const ctx=c.getContext('2d');if(!ctx)return;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const cr=cat.getBoundingClientRect(),pr=target.getBoundingClientRect(),t=performance.now()/1000,st=.70+.19*Math.sin(t*4);
 cat._wgCallEyes.forEach(([x,y],i)=>{
  const ex=cr.left+x*cr.width/Math.max(1,cat.clientWidth),ey=cr.top+y*cr.height/Math.max(1,cat.clientHeight),tx=pr.left+pr.width*(i?.67:.33),ty=pr.top+pr.height*.76;
  const spread=entry.phase==='connected'?pr.width*.30:pr.width*.15;
  const g=ctx.createLinearGradient(ex,ey,tx,ty);g.addColorStop(0,'rgba(170,255,255,'+st+')');g.addColorStop(.25,'rgba(69,221,250,.28)');g.addColorStop(1,'rgba(83,216,248,.08)');
  ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(tx-spread,ty);ctx.lineTo(tx+spread,ty);ctx.closePath();ctx.fill();
  ctx.strokeStyle=g;ctx.lineWidth=1.2;ctx.shadowColor='#52e5ff';ctx.shadowBlur=7;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(tx,ty);ctx.stroke();ctx.shadowBlur=0;
 });
}
async function startTestCall(){
 if(!state.user)return;render('chat');const source=[...document.querySelectorAll('#sampleChats .star-bubble')].find(b=>b.dataset.sampleName==='Zeynep');if(!source){error('Örnek profil bulunamadı.');return;}
 const entry={source,phase:'ringing',recognizing:false,announcing:true};callDemo=entry;document.body.classList.add('nova-call-active');stopVoice();
 const beam=node('canvas','');beam.id='callBeams';beam.setAttribute('aria-hidden','true');document.body.append(beam);
 await callPause(380);if(!callLive(entry))return;
 centerHomeProfile(source,'Zeynep');
 if(centeredProfile?.source===source){const clone=centeredProfile.clone;clone.classList.add('call-ringing');clone.setAttribute('aria-label','Zeynep, test araması. Sesli cevap ver. Dokunarak kabul veya uzun basarak reddet.');bindCallTouch(clone,entry,true);}
 await callPause(460);if(!callLive(entry))return;
 // Prepare recognition before announcing; Android starts listening only after TTS finishes.
 await listenForCall(entry);if(!callLive(entry))return;
 if(entry.phase==='ringing'&&!data.quiet)await speakReply((data.name||'Elif')+', Zeynep seni görüntülü arıyor.',voiceEpoch);
 if(!callLive(entry))return;entry.announcing=false;
 if(entry.recognizing)await entry.driver.setArmed({session:entry.speechSession,armed:true}).catch(()=>{});
 else if(isForeground()&&!entry.starting)await listenForCall(entry);
}


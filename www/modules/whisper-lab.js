'use strict';
// Independent offline test: context-aware preview only. Never dispatch a command.
const whisperPlugin=cap?.Plugins?.NovaWhisperLab;
let whisperLab=null,whisperSerial=0;
function whisperLabMarkup(){
 return '<section id="whisperSection"><h2>Nova · Yapay zekâ ses testi</h2><p class="muted">Whisper Base Türkçe · çevrimdışı. Bu ekran gerçek arama veya mesaj işlemi yapmaz.</p><div class="row"><button id="whisperStart" class="gold">Modeli ve mikrofonu başlat</button><button id="whisperStop" disabled>Bitir</button></div><p id="whisperStatus" role="status">Test hazır.</p><label for="whisperScope">Komut bağlamı</label><select id="whisperScope"><option value="call">Gelen arama</option><option value="message">Gelen mesaj</option></select><label for="whisperMeter">Mikrofon seviyesi</label><meter id="whisperMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="whisperDb" class="muted">—</p><button id="whisperOnce" class="gold wide" disabled>Tek örnekle dene (kısık ses)</button><button id="whisperContinuous" class="wide" disabled>Kesintisiz dene</button><button id="whisperPause" class="wide" hidden>Dinlemeyi duraklat</button><p><strong>Modelin tahmini:</strong> <span id="whisperText">—</span></p><p id="whisperDecision" role="status">—</p><p id="whisperStats" class="muted">—</p><p class="muted">Ses örnekleri cihazdan gönderilmez. Belirsiz sonuçlar işlem başlatmaz.</p></section>';
}
function whisperStatus(t){if($('whisperStatus'))$('whisperStatus').textContent=t}
function syncWhisperLab(){
 const e=whisperLab;
 if($('whisperStart'))$('whisperStart').disabled=!!e;
 if($('whisperStop'))$('whisperStop').disabled=!e;
 for(const id of ['whisperOnce','whisperContinuous','whisperScope'])if($(id))$(id).disabled=!e?.ready||e.mode!=='idle'||e.busy||e.changing;
 if($('whisperPause')){$('whisperPause').hidden=e?.mode!=='continuous';$('whisperPause').disabled=!!e?.changing}
}
function stopWhisperLab(message='Test durdu. Ses ve metin temizlendi.'){
 const e=whisperLab;if(!e)return;whisperLab=null;clearTimeout(e.timer);clearTimeout(e.sampleTimer);WassGoMic.release(e.lease);
 novaStopPending=novaStopPending.catch(()=>{}).then(()=>whisperPlugin?.stop({session:e.id})).catch(()=>{});
 if(e.listener)Promise.resolve(e.listener.remove()).catch(()=>{});
 syncWhisperLab();whisperStatus(message);
 for(const id of ['whisperText','whisperStats','whisperDecision','whisperDb'])if($(id))$(id).textContent='—';
}
function showWhisperResult(ev,scope){
 const text=typeof ev.text==='string'?ev.text.trim():'';
 $('whisperText').textContent=text||'Tanınmadı';
 // Exact phrases, context, no fuzzy correction. "Tamam" and "anladım"
 // must never turn into accept/reject. Use of this module is preview only.
 const command=NovaHybrid.preview(text,scope);
 const labels={accept:'Aramayı aç',reject:'Aramayı reddet',open:'Mesajı aç',read:'Mesajı oku',close:'Mesajı kapat'};
 const reason={silence:'Konuşma belirtisi bulunamadı; model çalıştırılmadı.',noise:'Sürekli/karışık ses; model çalıştırılmadı.',short:'Kısa veya belirsiz ses; model çalıştırılmadı.',clipped:'Ses bozulacak kadar yüksek.',weak:'Ses sinyali çok zayıf.',no_text:'Model metin üretemedi.'};
 $('whisperDecision').textContent=text?(ev.uncertain?'Belirsiz ses; komut kabul edilmedi.':command?'Komut eşleşti: '+labels[command]+' (yalnızca test).':'Komut yok; işlem yapılmaz.'):(reason[ev.reason]||'Tanınmadı.');
 $('whisperStats').textContent=(ev.decoded===false?'Model atlandı':'')+(Number.isFinite(ev.latencyMs)?'Model süresi '+(ev.latencyMs/1000).toFixed(2)+' sn':'')+(Number.isFinite(ev.activeMs)?' · Ses belirtisi '+ev.activeMs+' ms':'')+(Number.isFinite(ev.marginDb)?' · Ortam farkı '+ev.marginDb.toFixed(1)+' dB':'');
}
async function startWhisperLab(){
 if(whisperLab||state.page!=='calls'||!isForeground())return;
 if(!whisperPlugin?.start||!speech){whisperStatus('Whisper test motoru bulunamadı.');return}
 stopKeywordLab();stopMicDiagnostic();const lease=WassGoMic.claim('diagnostic');if(!lease){whisperStatus('Mikrofon başka bir oturumda.');return}
 const e={id:++whisperSerial,lease,ready:false,mode:'idle',scope:'call',busy:false,changing:false,listener:null,timer:null,sampleTimer:null};whisperLab=e;
 const active=()=>whisperLab===e&&WassGoMic.owns(lease)&&isForeground()&&state.page==='calls';
 syncWhisperLab();whisperStatus('Model hazırlanıyor… Bir saniye sessiz dur.');
 try{
  await speechStopPending;await novaStopPending;if(!active())return;
  let permission=await speech.checkPermissions();if(!active())return;if(permission.speechRecognition!=='granted')permission=await speech.requestPermissions();
  if(!active())return;if(permission.speechRecognition!=='granted')throw Error('Mikrofon izni gerekli.');
  const h=await whisperPlugin.addListener('whisperEvent',ev=>{
   if(!active()||ev.session!==e.id)return;
   if(ev.type==='ready'){e.ready=true;whisperStatus('Hazır. Doğal sesinle dene.');syncWhisperLab();}
   else if(ev.type==='level'&&Number.isFinite(ev.level)&&Number.isFinite(ev.noise)){$('whisperMeter').value=ev.level;$('whisperDb').textContent='Ses '+ev.level.toFixed(1)+' dBFS · Ortam '+ev.noise.toFixed(1)+' dBFS';}
   else if(ev.type==='recording'&&e.mode==='once')whisperStatus('Şimdi söyle · 2,4 saniye');
   else if(ev.type==='processing'&&e.mode!=='idle'){e.busy=true;whisperStatus(e.mode==='continuous'?'Çözümlüyor · mikrofon açık':'Çözümlüyor…');syncWhisperLab();}
   else if((ev.type==='onceResult'&&e.mode==='once')||(ev.type==='result'&&e.mode==='continuous')){
    clearTimeout(e.sampleTimer);e.busy=false;if(ev.type==='onceResult')e.mode='idle';showWhisperResult(ev,e.scope);whisperStatus(e.mode==='continuous'?'Dinleniyor.':'Test tamamlandı.');syncWhisperLab();
   }else if(ev.type==='overload'&&e.mode==='continuous'){whisperStatus('Model meşgul; bir örnek atlandı. Sonucu bekle.');}
   else if(ev.type==='decodeError'){clearTimeout(e.sampleTimer);e.busy=false;if(e.mode==='once')e.mode='idle';whisperStatus('Model sonuç üretemedi.');syncWhisperLab();}
   else if(ev.type==='failure'||ev.type==='finished')stopWhisperLab(ev.type==='failure'?'Mikrofon bağlantısı kesildi.':'On dakikalık test tamamlandı.');
  });
  if(!active()){await h.remove();return}e.listener=h;
  e.timer=setTimeout(()=>{if(active()&&!e.ready)stopWhisperLab('Model hazırlanamadı veya zaman aşımı oldu.')},90000);
  await whisperPlugin.start({session:e.id});if(!active()){await whisperPlugin.stop({session:e.id});return}
  clearTimeout(e.timer);if(!e.ready)whisperStatus('Bir saniye sessiz dur. Ortam ölçülüyor.');
  e.timer=setTimeout(()=>{if(active())stopWhisperLab('On dakikalık test tamamlandı.')},605000);
 }catch(err){if(active())stopWhisperLab(err?.message||'Whisper testi başlatılamadı.')}
}
async function whisperMode(mode){
 const e=whisperLab;if(!e?.ready||e.changing||!isForeground()||!WassGoMic.owns(e.lease))return;
 if(!['once','continuous','idle'].includes(mode))return;
 if(mode==='idle'?e.mode!=='continuous':(e.mode!=='idle'||e.busy))return;
 e.changing=true;e.mode=mode;e.busy=false;e.scope=$('whisperScope').value;syncWhisperLab();
 try{
  for(const id of ['whisperText','whisperStats','whisperDecision'])$(id).textContent='—';
  whisperStatus(mode==='once'?'Hazırlanıyor; şimdi söyle yazısını bekle.':mode==='continuous'?'Kesintisiz dinliyor.':'Dinleme duraklatıldı.');
  await whisperPlugin.mode({session:e.id,mode});
  if(whisperLab===e&&e.mode==='once')e.sampleTimer=setTimeout(()=>{if(whisperLab===e&&e.mode==='once')stopWhisperLab('Model zamanında cevap veremedi.')},45000);
 }catch{if(whisperLab===e)stopWhisperLab('Ses testi kesildi.')}
 finally{if(whisperLab===e){e.changing=false;syncWhisperLab()}}
}
function bindWhisperLab(){
 action('whisperStart',startWhisperLab);action('whisperStop',()=>stopWhisperLab());action('whisperOnce',()=>whisperMode('once'));action('whisperContinuous',()=>whisperMode('continuous'));action('whisperPause',()=>whisperMode('idle'));syncWhisperLab();
}

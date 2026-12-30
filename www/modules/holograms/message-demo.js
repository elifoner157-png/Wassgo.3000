'use strict';
var v26Exit=null;
function v26OpenMessageTest(){if(v26Exit)return;if(callDemo)cancelCallDemo(false);stopVoice();clearCenteredProfiles();
 const driver=createCommandCapture();
 const host=document.createElement('div');host.id='v26-message-host';document.body.append(host);
 const root=host.attachShadow({mode:'open'});
 root.innerHTML="<style>\n*{box-sizing:border-box}body{margin:0;background:#041015;color:#d8f7fa;font:15px system-ui,sans-serif}main{max-width:590px;margin:auto;padding:12px 12px 24px}header{display:flex;align-items:center;justify-content:space-between;padding:9px 3px 15px}h1{margin:0;font-size:29px;letter-spacing:-1.3px;color:#fff}h1 span{color:#f8da55}small{color:#86b9bf} .tag{border:1px solid #32545d;padding:6px 9px;border-radius:20px;font-size:11px;color:#c7e1e4}.stage{position:relative;overflow:hidden;isolation:isolate;border-radius:23px;border:1px solid #1e4b55;background:radial-gradient(ellipse at 52% 58%,#07313a 0,#061c23 48%,#041117 85%);height:clamp(420px,110vw,610px)}.stage:before,.stage:after{content:\"\";position:absolute;left:-30%;width:160%;height:42%;background-image:linear-gradient(90deg,#1d65752e 1px,transparent 1px),linear-gradient(#1d65752e 1px,transparent 1px);background-size:43px 31px;pointer-events:none;z-index:-1}.stage:before{top:-12%;transform:perspective(180px) rotateX(-39deg);mask-image:linear-gradient(#000,transparent)}.stage:after{bottom:-14%;transform:perspective(200px) rotateX(41deg);mask-image:linear-gradient(transparent,#000)}.stage-label{position:absolute;top:13px;left:16px;font-size:11px;letter-spacing:1.1px;color:#73c1ca;z-index:3}.nova{position:absolute;right:-2%;bottom:2%;width:43%;aspect-ratio:1;background-image:url('data:image/webp;base64,ATLAS');background-size:400% 300%;background-position:0 0;background-repeat:no-repeat;z-index:1}.floor{position:absolute;right:6%;bottom:2%;width:34%;height:8%;border-radius:50%;background:radial-gradient(ellipse,#14cacf31,transparent 70%);z-index:0}.profiles{position:absolute;inset:0;z-index:-1}.contact{position:absolute;display:grid;justify-items:center;gap:4px;font-size:10px;color:#87b7bd;opacity:.5;transform:translate(-50%,-50%)}.contact b,.avatar{display:grid;place-items:center;width:37px;height:37px;border-radius:50%;border:1px solid #367987;background:radial-gradient(circle at 35% 24%,#316270,#0c2630);color:#bce9ec;font-weight:600;font-size:15px}.waves{position:absolute;inset:0;width:100%;height:100%;opacity:.42;pointer-events:none;z-index:-1}canvas{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}.notice{position:absolute;z-index:3;left:50%;top:24%;transform:translate(-50%,-50%);text-align:center;pointer-events:none;opacity:0;transition:opacity .45s}.notice.show{opacity:1}.notice .avatar{margin:0 auto 7px;width:53px;height:53px;border-color:#87faff;box-shadow:0 0 18px #58e7ed66;font-size:21px}.notice strong{font-size:19px;color:#e7fdff}.notice small{display:block;margin-top:5px}.glass{position:absolute;z-index:4;left:50%;top:46%;width:65%;max-width:350px;transform:translate(-50%,-50%) scale(.1,.75);opacity:0;pointer-events:none;border:1px solid #80f5ff;background:linear-gradient(135deg,#154a57f0,#082630f5 60%,#12414ae8);box-shadow:0 0 28px #31dbea47,inset 0 0 20px #39d8e32b;border-radius:18px;padding:17px;transition:transform .85s cubic-bezier(.2,.8,.2,1),opacity .6s;color:#f0fcff}.glass.show{opacity:1;transform:translate(-50%,-50%) scale(1);pointer-events:auto}.glass.hide{transition:opacity .55s,transform .75s;transform:translate(-50%,-50%) scale(.85);opacity:0}.sender{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:650;border-bottom:1px solid #4ab5bf57;padding-bottom:11px}.sender .avatar{flex:none}.message{white-space:pre-wrap;font-size:18px;line-height:1.45;margin:13px 0;overflow-wrap:anywhere}.time{text-align:right;color:#85bac1;font-size:12px}.caption{position:absolute;bottom:12px;left:16px;max-width:54%;z-index:3;font-size:12px;color:#b2e9ee;line-height:1.4}.status{padding:12px 2px;color:#b7dade;min-height:44px}.controls{display:grid;gap:9px}.row{display:flex;gap:8px;align-items:stretch}.row>*{min-width:0;flex:1}button,select,input,textarea{font:inherit;border-radius:12px;border:1px solid #27515d;background:#0b242e;color:#e2f8fa;padding:12px 10px}button{cursor:pointer;touch-action:manipulation;font-weight:600;min-height:44px}button:disabled{opacity:.36;cursor:default}button.primary{background:#3cc7cf;color:#03191f;border-color:#54e3e7}button.gold{background:#3a3020;color:#ffdf80;border-color:#69572e}input,textarea{width:100%;outline-color:#63dce5}textarea{resize:vertical;min-height:84px}.sub{font-size:12px;color:#8ab4bc;line-height:1.55}.reply,.confirm,.memory{border:1px solid #244652;padding:12px;border-radius:15px;background:#081b23}.reply label{display:block;margin-bottom:8px}.reply .row,.confirm .row{margin-top:8px}.confirm p{overflow-wrap:anywhere;white-space:pre-wrap}.memory ul{margin:8px 0;padding-left:20px}.memory li{margin:5px 0;overflow-wrap:anywhere}[hidden]{display:none!important}button:focus-visible{outline:2px solid #84f7ff;outline-offset:2px}@media(prefers-reduced-motion:reduce){*{transition-duration:.1s!important}}\n\n:host{position:fixed;inset:0;z-index:70;pointer-events:none;color:#defbff;font:15px system-ui,sans-serif}\n#stage{position:fixed;inset:0;width:100vw;height:100dvh;overflow:hidden;isolation:isolate;background:transparent;border:0;border-radius:0;pointer-events:none}\n#stage:before,#stage:after{display:none}canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\n.notice{top:31%}.glass{top:47%;width:66%;max-width:380px}.caption{display:none}\n.controls{position:fixed;left:10px;right:auto;width:min(58vw,320px);bottom:calc(12px + env(safe-area-inset-bottom));max-width:500px;margin:0;padding:8px;background:#071d25e8;border:1px solid #28606b;border-radius:16px;pointer-events:auto;box-shadow:0 5px 30px #0008}\n.status{font-size:12px;line-height:1.4;padding:0 2px;min-height:0;max-height:44px;overflow:auto}\n.controls .row{flex-wrap:wrap;gap:5px}.controls .row>*{flex:1 1 42%}.controls button{font-size:11px;padding:6px 3px;min-height:30px}.controls select,.controls input{font-size:11px;padding:6px}\n#cmdform{display:none}.memory{font-size:11px;padding:6px 8px}.memory button{min-height:28px}.reply textarea{min-height:55px;font-size:13px}.sub{display:none}\n#stage[data-state=\"idle\"] .notice,#stage[data-state=\"idle\"] .glass{display:none}\n#stage[data-state=\"idle\"]~.controls{max-width:350px}\n.controls[hidden],#stage[hidden]{display:none!important}\n@media(max-height:600px){.controls{bottom:calc(66px + env(safe-area-inset-bottom));gap:4px}.glass{top:34%}}\n.controls{display:none!important}\n.notice.show{pointer-events:auto;cursor:pointer}\n#stage[data-state=\"envelope\"]{pointer-events:auto}\n#stage[data-state=\"envelope\"] canvas{pointer-events:auto;cursor:pointer}\n.glass{background:linear-gradient(145deg,#0b3c48ee,#08242ce8 65%,#103b47ee);box-shadow:0 0 6px #a3faff9c,0 0 19px #3be5ef85,0 0 36px #16bdce38,inset 0 0 7px #75f1fa55,inset 0 0 23px #24d5e634;border:1.5px solid #a5fbff}\n.glass .reply,.glass .confirm{margin-top:10px;padding:9px;border:0;background:#071b2280}\n.glass .row button{font-size:12px;min-height:38px;padding:7px}\n.glass .reply textarea{min-height:60px}\n#dictate{display:none!important}\n</style><section class=\"stage\" id=\"stage\" aria-label=\"Nova hologram sahnesi\"><canvas id=\"fx\"></canvas><div class=\"notice\" id=\"notice\"><div class=\"avatar\" id=\"initial1\"></div><strong id=\"name1\"></strong><small>Yeni mesaj</small></div><div class=\"glass\" id=\"glass\" aria-hidden=\"true\"><div class=\"sender\"><div class=\"avatar\" id=\"initial2\"></div><span id=\"name2\"></span></div><p class=\"message\" id=\"bodymsg\"></p><div class=\"time\" id=\"time\"></div><div id=\"voiceHint\" role=\"status\" aria-live=\"polite\" style=\"font-size:11px;color:#9fdce1;margin-top:8px\" hidden></div></div><div class=\"caption\" id=\"caption\"></div></section><div class=\"controls\" hidden id=\"controls\"><div style=\"display:flex;justify-content:space-between;align-items:center;gap:8px\"><strong style=\"font-size:12px;color:#bff5fb\">NOVA · MESAJ TESTİ</strong><button id=\"exit\" aria-label=\"Mesaj testinden çık\">Çık</button></div><div class=\"status\" role=\"status\" aria-live=\"polite\" id=\"status\">Bir örnek mesaj seçerek başla.</div><div class=\"row\"><select id=\"sample\" aria-label=\"Örnek mesaj\"><option value=\"0\">Zeynep</option><option value=\"1\">Deniz</option><option value=\"2\">Aile Grubu</option></select><button class=\"primary\" id=\"receive\">Örnek mesaj getir</button></div>\n<div class=\"row\"><button data-cmd=\"aç\">Aç</button><button data-cmd=\"oku\">Oku</button><button data-cmd=\"yanıtla\">Yanıtla</button><button data-cmd=\"kapat\">Kapat</button></div><div class=\"row\"><button id=\"mic\">🎙 Sesli komut</button><button data-cmd=\"hafızana kaydet\">Hafızana kaydet</button></div>\n<form class=\"row\" id=\"cmdform\"><input id=\"cmd\" aria-label=\"Yazılı komut\" placeholder=\"veya komut yaz\"><button style=\"flex:0 0 auto\">Uygula</button></form>\n<div class=\"reply\" id=\"reply\" hidden><label for=\"draft\">Yanıtın</label><textarea id=\"draft\" placeholder=\"Yanıtını söyle veya yaz\"></textarea><div class=\"row\"><button id=\"dictate\">🎙 Sesle yaz</button><button id=\"review\" class=\"primary\">Onay iste</button></div></div>\n<div class=\"confirm\" id=\"confirm\" hidden><strong>Örnek yanıtı onaylıyor musun?</strong><p id=\"preview\"></p><div class=\"row\"><button id=\"send\" class=\"primary\">Onayla</button><button id=\"cancel\">Vazgeç</button></div></div>\n<details class=\"memory\"><summary>Test hafızası (<span id=\"count\">0</span>)</summary><ul id=\"stored\"></ul><button id=\"clear\">Test hafızasını sil</button></details>\n<div class=\"sub\">Bu bağımsız ortam gerçek mesaj göndermez, V25'e bağlanmaz. Mikrofon ve sesli okuma tarayıcı desteğine bağlıdır; komutları düğmeyle de deneyebilirsin. Hafıza yalnızca bu oturumdadır.</div></div>";
 (function(root,bridge){ 'use strict';
const $=id=>root.getElementById(id),stage=$('stage'),can=$('fx'),cx=can.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const samples=[{name:'Zeynep',from:"Zeynep'ten",msg:'Merhaba, nasılsın?',time:'02:32'},{name:'Deniz',from:"Deniz'den",msg:'Bugün kahve içmeye ne dersin?',time:'14:15'},{name:'Aile Grubu',from:'Aile grubundan',msg:'Akşam hep birlikte buluşalım mı?',time:'18:05'}];
const profileNames=['Deniz','Melis','Ayşe','Mert','Aile Grubu','Kerem','Burak','Ahmet','İş Ekibi','Elif','Can','Selin'],locations=[[28,15],[73,18],[12,29],[89,29],[13,43],[89,45],[12,64],[89,66],[28,76],[52,78],[13,89],[40,91]];
if($('profiles'))profileNames.forEach((n,i)=>{const d=document.createElement('div');d.className='contact';d.style.left=locations[i][0]+'%';d.style.top=locations[i][1]+'%';const b=document.createElement('b');b.textContent=n[0];d.append(b,document.createTextNode(n));$('profiles').append(d)});
let state='idle',msg=null,start=0,raf=0,timers=[],memory=[],voiceGeneration=0,voiceFallback=null,W=0,H=0,dpr=1,draftSnapshot='',entry=null,speakingNow=false,audioFailed=false;
const activeStates=['envelope','open','reply','confirm','sent'];
$('glass').append($('reply'),$('confirm'));
function hint(t){const h=$('voiceHint');h.textContent=t;h.hidden=!t}
function updateAudio(forceOff=false){
 const e=entry;if(!e)return Promise.resolve();const rev=++e.rev;e.armed=false;
 e.queue=e.queue.catch(()=>{}).then(async()=>{
  if(entry!==e||!e.ready||rev!==e.rev)return;
  await bridge.armed({session:e.id,armed:false});
  if(entry!==e||rev!==e.rev||forceOff||speakingNow||!isForeground()||!activeStates.includes(state))return;
  const mode=state==='reply'?'dictate':'message';
  if(e.mode!==mode){await bridge.mode({session:e.id,mode});e.mode=mode}
  if(entry!==e||rev!==e.rev)return;
  await bridge.armed({session:e.id,armed:true});if(entry===e&&rev===e.rev)e.armed=true;
 }).catch(()=>{if(entry===e){audioFailed=true;hint('Ses algılanamadı. Nova için mikrofon iznini kontrol et.')}});
 return e.queue;
}
async function ensureAudio(){
 if(entry||!bridge.native||!isForeground()||state==='idle'||state==='closing')return;
 const lease=bridge.claim();if(!lease)return;const e={lease,id:bridge.next(),rev:0,queue:Promise.resolve(),ready:false,armed:false,mode:'message',listeners:[]};entry=e;
 try{
  if(!await bridge.permission()||entry!==e)throw Error('permission');
  const result=await bridge.result(ev=>{
   if(entry!==e||!e.armed||!bridge.owns(e.lease)||!isForeground()||speakingNow||ev.session!==e.id||ev.mode!==e.mode)return;
   const t=(ev.text||'').trim();if(!t||t.includes('[unk]'))return;
   if(state==='reply'&&e.mode==='dictate'){$('draft').value=t;review()}else if(reliableCommandResult(ev,bridge.engine)&&WassGoCommandKit.messageIntent(t))command(t);
   else hint('Komut doğrulanamadı. Daha açık ve kısa biçimde tekrar söyle.');
  });if(entry!==e){await result.remove();return}e.listeners.push(result);
  const error=await bridge.error(ev=>{if(entry===e&&ev.session===e.id){audioFailed=true;hint('Ses tanıma durdu. Zarf simgesinden tekrar başlatabilirsin.');stopRec()}});
  if(entry!==e){await error.remove();return}e.listeners.push(error);
  await bridge.start({session:e.id,mode:'message',armed:false},e.lease);
  if(entry!==e){await bridge.stopSession({session:e.id});return}
  e.ready=true;audioFailed=false;hint('');updateAudio();
 }catch(err){if(entry===e){audioFailed=true;stopRec();hint('Ses tanıma kullanılamadı. Mikrofon iznini kontrol et.')} }
}
function stopRec(){const e=entry;entry=null;if(!e)return;e.armed=false;e.rev++;bridge.release(e.lease);bridge.stopSession({session:e.id}).catch(()=>{});e.listeners.forEach(l=>l.remove())}

const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}, mix=(a,b,t)=>a+(b-a)*t,clamp=x=>Math.max(0,Math.min(1,x));
function say(t){if(bridge.native){const vg=++voiceGeneration;speakingNow=true;updateAudio(true).then(async()=>{if(vg!==voiceGeneration)return;let ok=false;try{ok=await bridge.say(t)}catch{}if(vg!==voiceGeneration)return;speakingNow=false;if(!ok&&!bridge.isQuiet())voiceFallback?.();updateAudio()});return true;}if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window))return false;try{const u=new SpeechSynthesisUtterance(t);u.lang='tr-TR';u.rate=.94;speechSynthesis.cancel();speechSynthesis.speak(u);return true}catch{return false}}
function stopVoice(){voiceGeneration++;speakingNow=false;voiceFallback=null;updateAudio(true);if(bridge.native)bridge.stop();try{window.speechSynthesis?.cancel()}catch{}}
function info(t){$('status').textContent=t}function speak(t){info(t);voiceFallback=()=>info(t+' (Sesli okuma kullanılamadı.)');if(!say(t))voiceFallback()}
function cancelTimers(){timers.forEach(task=>clearTimeout(task.id));timers=[]}
function armTimer(task){task.until=performance.now()+task.remaining;task.id=setTimeout(()=>{task.id=0;timers=timers.filter(t=>t!==task);task.fn()},task.remaining)}
function later(fn,t){const task={fn,remaining:reduced?Math.min(100,t):t,id:0,until:0};timers.push(task);if(isForeground())armTimer(task)}
let pausedAt=null;
function pauseScene(){if(pausedAt!==null)return;pausedAt=performance.now();for(const task of timers){if(task.id){clearTimeout(task.id);task.id=0;task.remaining=Math.max(0,task.until-pausedAt)}}}
function resumeScene(){if(pausedAt===null)return;start+=performance.now()-pausedAt;pausedAt=null;for(const task of timers)if(!task.id)armTimer(task)}
function set(s){state=s;stage.dataset.state=s;start=performance.now();$('caption').textContent=({idle:'Nova hazır',forming:'Enerji birleşiyor',envelope:'Yeni holografik mesaj',opening:'Enerji elleri oluşuyor',open:'Mesaj açık',reply:'Yanıt hazırlanıyor',confirm:'Gönderme onayı bekleniyor',sent:'Test yanıtı kaydedildi',closing:'Hologram çözülüyor'})[s];sync();updateAudio();if(!raf)raf=requestAnimationFrame(frame)}
function sync(){const active=['open','reply','confirm','sent'].includes(state);$('receive').disabled=state!=='idle';$('sample').disabled=state!=='idle';root.querySelectorAll('[data-cmd]').forEach(b=>{const c=b.dataset.cmd;b.disabled=c==='aç'?state!=='envelope':c==='kapat'?['idle','closing'].includes(state):c==='yanıtla'? !['open','sent'].includes(state):!active});$('reply').hidden=state!=='reply';$('confirm').hidden=state!=='confirm';$('review').disabled=!$('draft').value.trim();}
function showNotice(on){$('notice').classList.toggle('show',on)}function showGlass(on){const g=$('glass');g.classList.toggle('show',on);g.classList.toggle('hide',!on);g.setAttribute('aria-hidden',String(!on))}
function receive(){if(state!=='idle')return;msg=samples[+$('sample').value];for(const i of ['1','2']){$('name'+i).textContent=msg.name;$('initial'+i).textContent=msg.name[0];const avatar=[...document.querySelectorAll('#sampleChats .star-bubble')].find(el=>el.dataset.sampleName===msg.name)?.querySelector('.avatar');const bg=avatar&&getComputedStyle(avatar).backgroundImage;if(bg&&bg!=='none'){$('initial'+i).style.backgroundImage=bg;$('initial'+i).style.backgroundSize='cover';$('initial'+i).style.backgroundPosition='center';$('initial'+i).style.color='transparent'}else{$('initial'+i).style.backgroundImage='';$('initial'+i).style.color=''}}$('bodymsg').textContent=msg.msg;$('time').textContent=msg.time;$('draft').value='';draftSnapshot='';showGlass(false);showNotice(false);set('forming');ensureAudio();info('Nova, holografik zarfı oluşturuyor.');later(()=>{showNotice(true);set('envelope');speak('Elif, '+msg.from+' mesajın var.')},1400)}
function open(){if(state!=='envelope')return;stopVoice();showNotice(false);set('opening');info('Zarf parçacıklara ayrılıyor; altın ve turkuaz eller oluşuyor.');later(()=>showGlass(true),1750);later(()=>{set('open');info('Mesaj açık. Oku, yanıtla, hafızana kaydet veya kapat diyebilirsin.')},3000)}
function close(){if(['idle','closing'].includes(state))return;cancelTimers();stopRec();stopVoice();showNotice(false);showGlass(false);set('closing');info('Hologram parçacıklara ayrılıyor.');later(()=>{set('idle');msg=null;exit()},1250)}
function reply(){if(!['open','sent'].includes(state))return;$('draft').value='';set('reply');speak('Seni dinliyorum. Yanıtını söyle.')}
function review(){if(state!=='reply'||!$('draft').value.trim())return;draftSnapshot=$('draft').value.trim();$('preview').textContent=draftSnapshot;set('confirm');speak('Yanıtın hazır. Test olarak göndermemi onaylıyor musun?')}
function send(){if(state!=='confirm'||!draftSnapshot)return;set('sent');speak('Test yanıtı kaydedildi. Gerçek mesaj gönderilmedi.');$('bodymsg').textContent=msg.msg+'\n\nTest yanıtı: '+draftSnapshot;draftSnapshot=''}
function cancel(){if(state!=='confirm')return;stopVoice();set('reply');info('Onay iptal edildi. Yanıtını düzenleyebilirsin.')}
function saveMemory(){if(!msg||!['open','reply','confirm','sent'].includes(state))return;if(!memory.includes(msg))memory.push(msg);renderMemory();speak('Mesajı bu oturumdaki test hafızama kaydettim.')}
function renderMemory(){$('count').textContent=memory.length;$('stored').replaceChildren(...memory.map(m=>{const li=document.createElement('li');li.textContent=m.name+': '+m.msg;return li}))}
function executeMessageCommand(raw){switch(WassGoCommandKit.messageIntent(raw)){
 case 'open':if(state==='envelope')open();else info('Önce yeni mesaj gelmeli.');break;
 case 'read':if(msg&&['open','reply','confirm','sent'].includes(state))speak(msg.name+' şöyle yazmış: '+msg.msg);else info('Önce mesajı aç.');break;
 case 'reply':reply();break;
 case 'close':close();break;
 case 'memory':saveMemory();break;
 case 'confirm':if(state==='confirm')send();else if(state==='reply')review();else info('Önce yanıt hazırla.');break;
 case 'cancel':cancel();break;
 default:info('Komut anlaşılmadı: '+raw);
 }}
function command(raw,source='voice'){return WassGoCommands.dispatch('message-demo',raw,source)}
const unregisterCommand=WassGoCommands.register('message-demo',executeMessageCommand,()=>host.isConnected&&!!v26Exit);

$('receive').onclick=receive;root.querySelectorAll('[data-cmd]').forEach(b=>b.onclick=()=>command(b.dataset.cmd,'touch'));$('notice').onclick=open;$('fx').onclick=()=>{if(state==='envelope')open()};$('review').onclick=review;$('draft').oninput=sync;$('send').onclick=send;$('cancel').onclick=cancel;$('clear').onclick=()=>{memory=[];renderMemory();info('Test hafızası temizlendi.')};$('cmdform').onsubmit=e=>{e.preventDefault();command($('cmd').value,'keyboard');$('cmd').value=''};
let seed=3000;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};const pts=[];
// Original anatomical hand surface sampled in 3D: xyz and surface normals.
const handBytes=atob(WASSGO_HAND_POINTS_BASE64),handCount=handBytes.length/6;
const hand=new Float32Array(handCount*7);
for(let i=0;i<handCount;i++){const j=i*6,k=i*7;hand[k]=(handBytes.charCodeAt(j)-128)/2;hand[k+1]=(handBytes.charCodeAt(j+1)-128)/1.5;hand[k+2]=(handBytes.charCodeAt(j+2)-128)/3;hand[k+3]=(handBytes.charCodeAt(j+3)-128)/125;hand[k+4]=(handBytes.charCodeAt(j+4)-128)/125;hand[k+5]=(handBytes.charCodeAt(j+5)-128)/125;hand[k+6]=rand()}
const env=[];const edges=[[-1,-.58,1,-.58],[1,-.58,1,.58],[1,.58,-1,.58],[-1,.58,-1,-.58],[-1,-.58,0,.08],[1,-.58,0,.08],[-1,.58,-.28,-.09],[1,.58,.28,-.09]];
edges.forEach(e=>{for(let i=0;i<72;i++){let t=rand();env.push([mix(e[0],e[2],t),mix(e[1],e[3],t),.07+(rand()-.5)*.04,rand(),true])}});for(let i=0;i<450;i++)env.push([rand()*2-1,rand()*1.16-.58,(rand()-.5)*.15,rand(),false]);
const dust=Array.from({length:180},()=>[rand(),rand(),rand(),rand()]);function resize(){let r=stage.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,1.5);can.width=Math.round(W*dpr);can.height=Math.round(H*dpr);cx.setTransform(dpr,0,0,dpr,0,0);if(!raf)raf=requestAnimationFrame(frame)}const ro=new ResizeObserver(resize);ro.observe(stage);
function eyes(){const cat=document.getElementById('miniCat');if(!cat)return [[W*.87,H*.68],[W*.91,H*.68]];const r=cat.getBoundingClientRect();if(cat._wgCallEyes?.length)return cat._wgCallEyes.map(([x,y])=>[r.left+x*r.width/Math.max(1,cat.clientWidth),r.top+y*r.height/Math.max(1,cat.clientHeight)]);return [[r.left+r.width*.61,r.top+r.height*.22],[r.left+r.width*.72,r.top+r.height*.22]]}
const cyan='95,240,255',gold='255,217,134';function glow(x,y,r,color,a){if(a<=0||r<=0)return;const g=cx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+color+','+a+')');g.addColorStop(1,'rgba('+color+',0)');cx.fillStyle=g;cx.fillRect(x-r,y-r,r*2,r*2)}
function point(x,y,r,color,a){if(a<=0)return;cx.fillStyle='rgba('+color+','+Math.min(1,a)+')';cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.fill()}
function beams(tx,ty,alpha,t){if(alpha<=0)return;for(const [ex,ey] of eyes()){let dx=tx-ex,dy=ty-ey,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;const g=cx.createLinearGradient(ex,ey,tx,ty);g.addColorStop(0,'rgba(113,252,255,'+.55*alpha+')');g.addColorStop(.5,'rgba(51,222,244,'+.12*alpha+')');g.addColorStop(1,'rgba(61,227,245,0)');cx.fillStyle=g;cx.beginPath();cx.moveTo(ex,ey);cx.lineTo(tx+nx*W*.12,ty+ny*W*.12);cx.lineTo(tx-nx*W*.12,ty-ny*W*.12);cx.closePath();cx.fill();cx.strokeStyle='rgba(127,250,255,'+.28*alpha+')';cx.lineWidth=.8;cx.beginPath();cx.moveTo(ex,ey);cx.lineTo(tx,ty);cx.stroke();glow(ex,ey,12,cyan,.5*alpha);for(let j=0;j<22;j++){let p=(j/22+t*.00035)%1;point(mix(ex,tx,p)+nx*Math.sin(j*2.7)*p*13,mix(ey,ty,p)+ny*Math.sin(j*2.7)*p*13,.6,cyan,.45*alpha)}}}
function envelope(x,y,s,t,formation,alpha,scatter){let ang=.10*Math.sin(t*.0012)-.30,ca=Math.cos(ang),sa=Math.sin(ang);function project(px,py,pz){let xx=px*ca+pz*sa,zz=-px*sa+pz*ca,yy=py*.984+zz*.13,depth=1/(1+zz*.13);return [x+xx*s*depth,y+yy*s*depth]}let e=eyes()[0];if(formation>.55&&scatter<.1){let p=[project(-1,-.58,.05),project(1,-.58,.05),project(1,.58,.05),project(-1,.58,.05)];cx.beginPath();p.forEach((v,i)=>i?cx.lineTo(...v):cx.moveTo(...v));cx.closePath();cx.fillStyle='rgba(24,183,203,'+.15*alpha*formation+')';cx.fill();cx.shadowColor='#50ecff';cx.shadowBlur=14;cx.strokeStyle='rgba(145,254,255,'+.78*alpha*formation+')';cx.lineWidth=1.4;cx.stroke();cx.shadowBlur=0}
for(let i=0;i<env.length;i++){let p=env[i],xy=project(p[0],p[1],p[2]),f=ease(clamp(formation*1.6-p[3]*.6));let xx=mix(e[0],xy[0],f),yy=mix(e[1],xy[1],f);xx+=Math.cos(i*2.39)*scatter*s*p[3];yy+=Math.sin(i*2.39)*scatter*s*p[3];point(xx,yy,p[4]?1.05:.55,cyan,alpha*(p[4]?.84:.43)*Math.max(.12,f))}}
// Project the genuinely 3D skin surface: directional lighting + grazing-angle glow,
 // no flat outline, fill, or silhouette. Wrist tapers into individual energy motes.
const handProjected=new Float32Array(handCount*4), handDensity=(navigator.hardwareConcurrency||4)<=4?4800:6500;
const handPalette={gold:['#b57329','#e3a747','#f5c779','#ffdc91','#ffe5b0','#fff2d5','#fff9ea','#ffffff'],cyan:['#087a92','#0fb3c7','#31d3e4','#67f1ff','#93f8ff','#c2fbff','#e4feff','#ffffff']};
function drawHand(rect,t,formation,alpha,kind,mirror,roll,yaw,pitch,scatter=0){
 if(alpha<=0||formation<=0||rect.w<10||rect.h<10)return;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
 let mnX=Infinity,mxX=-Infinity,mnY=Infinity,mxY=-Infinity;
 // Fix bounds to the intact surface, with a small reserve for wrist dissolution.
 for(let i=0;i<handCount;i++){const k=i*7,j=i*4,xx=hand[k]*mirror,yy=hand[k+1],zz=hand[k+2];let x=xx*cy+zz*sy,z=-xx*sy+zz*cy,y=yy*cp-z*sp;z=yy*sp+z*cp;
   let px=x*cr-y*sr,py=x*sr+y*cr,depth=1/(1-z*.0028);
   px*=depth;py*=depth;
   let nz=(-hand[k+3]*mirror*sy+hand[k+5]*cy)*cp+hand[k+4]*sp;
   handProjected[j]=px;handProjected[j+1]=py;handProjected[j+2]=z;handProjected[j+3]=nz;
   if(yy<53){mnX=Math.min(mnX,px);mxX=Math.max(mxX,px);mnY=Math.min(mnY,py);mxY=Math.max(mxY,py)}
 }
 const size=.85*Math.min(rect.w/Math.max(1,mxX-mnX),rect.h/Math.max(1,mxY-mnY));
 const ox=rect.x+rect.w*.5-(mnX+mxX)*.5*size,oy=kind==='gold'?rect.y+rect.h-8-mxY*size:rect.y+8-mnY*size;
 const paths=Array.from({length:8},()=>new Path2D()),halos=new Path2D(),cores=new Path2D();
 const count=Math.min(handDensity,handCount),pal=handPalette[kind],fscale=Math.max(.48,Math.min(1.15,size));
 for(let i=0;i<count;i++){const k=i*7,j=i*4,yy=hand[k+1],r=hand[k+6],nz=handProjected[j+3],z=handProjected[j+2];
   const wrist=ease(clamp((yy-20)/43)),fade=1-wrist*.997;
   if(r>fade)continue;
   const f=ease(clamp(formation*1.55-r*.55)),fadeIn=clamp(f*2.0);
   if(fadeIn<.06)continue;
   const direction=i*2.399963,disperse=((1-f)*58+scatter*100)*(.2+r*.8);
   const tail=wrist*wrist*(13+20*r);
   let px=ox+handProjected[j]*size+Math.cos(direction)*(disperse+tail),py=oy+handProjected[j+1]*size+Math.sin(direction)*(disperse+tail);
   // Smooth Fresnel rim, front/back attenuation and directional highlight on the skin.
   const rim=Math.pow(clamp(1-Math.abs(nz)),1.2),near=clamp(.5+z*.019),front=nz>0?1:.68;
   const shade=clamp((.32+.39*rim+.26*near+.18*r)*front*fadeIn*(1-wrist*.40));
   const bin=Math.min(7,Math.floor(shade*8));const radius=(.21+.33*r+.10*rim)*fscale*(1-.42*wrist);
   paths[bin].moveTo(px+radius,py);paths[bin].arc(px,py,radius,0,6.283);
   if((i%11===0&&shade>.36)||shade>.84){const rr=radius*2.3;halos.moveTo(px+rr,py);halos.arc(px,py,rr,0,6.283)}
   if(i%19===0&&shade>.44){cores.moveTo(px+.25*fscale,py);cores.arc(px,py,.25*fscale,0,6.283)}
 }
 cx.save();cx.globalCompositeOperation='lighter';
 cx.globalAlpha=alpha*.20;cx.fillStyle=pal[3];cx.shadowColor=pal[3];cx.shadowBlur=3.5;cx.fill(halos);cx.shadowBlur=0;
 for(let i=0;i<8;i++){cx.globalAlpha=alpha*(.35+i*.087);cx.fillStyle=pal[i];cx.fill(paths[i])}
 cx.globalAlpha=alpha*.89;cx.fillStyle=pal[7];cx.fill(cores);
 cx.restore();
}
function handRects(){
 // Real card bounds at full size (not the scale-in animation). Reserve the entire cat.
 const g=$('glass'),gw=g.offsetWidth||Math.min(W*.66,380),gh=g.offsetHeight||H*.2;
 const top=H*.47-gh*.5,bottom=H*.47+gh*.5;
 const pet=document.getElementById('miniCat')?.getBoundingClientRect();
 const catTop=pet?.top??H*.76, margin=Math.max(6,W*.017);
 const leftH=Math.min(H*.19,W*.43),leftBottom=top-Math.max(3,margin*.52);
 const rightTop=bottom+margin,rightBottom=Math.min(catTop-margin,rightTop+H*.16);
 return [{x:W*.085,y:Math.max(H*.15,leftBottom-leftH),w:W*.43,h:Math.max(25,Math.min(leftH,leftBottom-H*.15))},
 {x:W*.52,y:rightTop,w:W*.435,h:Math.max(15,rightBottom-rightTop)}];
}
function approachRect(a,b,t){return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),w:mix(a.w,b.w,t),h:mix(a.h,b.h,t)}}
function hands(t,formation,alpha,pull,scatter=0){
 const [L,R]=handRects(),drift=reduced?0:Math.sin(t*.00125)*1.3;
 const a=approachRect({x:W*.13,y:H*.245,w:W*.36,h:H*.25},L,pull);
 const b=approachRect({x:W*.49,y:H*.445,w:W*.38,h:H*.24},R,pull);
 a.y+=drift;b.y-=drift;
 const sway=reduced?0:Math.sin(t*.00093)*.028;
 drawHand(a,t,formation,alpha,'gold',1,mix(2.35,.88,pull),mix(.28,1.05,pull)+sway,mix(.12,.12,pull),scatter);
 drawHand(b,t,formation,alpha,'cyan',-1,mix(-.5,-1.92,pull),mix(-.35,.90,pull)-sway,mix(.08,.04,pull),scatter);
}
function clouds(x,y,t,alpha,spread,color=cyan){for(let i=0;i<dust.length;i++){let p=dust[i],a=p[0]*6.283;point(x+Math.cos(a)*spread*p[1]+Math.sin(t*.0006+i)*3,y+Math.sin(a)*spread*p[1]*.8,(.4+p[2]*.9),color,alpha*(.2+p[3]*.6))}}
let last=0;function frame(now){raf=0;if(!isForeground())return;if(!W||!H)return;const moving=state!=='idle';if(moving&&now-last<31){raf=requestAnimationFrame(frame);return}last=now;cx.clearRect(0,0,W,H);const elapsed=now-start,t=reduced?0:now,mx=W*.5,my=H*.47,size=W*.214;
if(state==='forming'||state==='envelope'){let f=state==='envelope'?1:ease(elapsed/1400);beams(mx,my,.8*f,t);glow(mx,my,size*1.65,cyan,.10*f);envelope(mx,my,size,t,f,1,0);clouds(mx,my,t,.36*f,size*1.5)}
if(state==='opening'){let p=reduced?1:clamp(elapsed/3000),d=ease(p/.26),f=ease((p-.12)/.36),pull=ease((p-.43)/.30);beams(mx,my,.75,t);if(d<1)envelope(mx,my,size,t,1,1-d,d*1.8);clouds(mx,my,t,.43*(1-p*.6),size*(1.5+p));if(p>.12)hands(t,f,.96,pull)}
if(['open','reply','confirm','sent'].includes(state)){beams(mx,my,.54,t);clouds(mx,my,t,.20,size*1.95);hands(t,1,.96,1)}
if(state==='closing'){let p=ease(elapsed/1250);beams(mx,my,.6*(1-p),t);clouds(mx,my,t,(1-p)*.8,size*(1.1+p*2.3));hands(t,1,1-p,1,p);for(let i=0;i<dust.length;i++){let q=dust[i],xx=mx+(q[0]-.5)*W*.65,yy=my+(q[1]-.5)*H*.3;point(xx+Math.cos(i)*p*100,yy+Math.sin(i)*p*100,.75,cyan,1-p)}}
if(moving)raf=requestAnimationFrame(frame)}
window.WassGoMessageDemoLifecycle={pause(){pauseScene();stopRec();stopVoice();if(raf)cancelAnimationFrame(raf);raf=0},resume(){resumeScene();if(state!=='idle'&&state!=='closing')ensureAudio();if(!raf)raf=requestAnimationFrame(frame)}};sync();resize();

 $('controls').hidden=true; const exit=()=>{unregisterCommand();cancelTimers();stopRec();stopVoice();ro.disconnect();window.WassGoMessageDemoLifecycle=null;state='idle';if(raf)cancelAnimationFrame(raf);raf=0;host.remove();v26Exit=null;document.body.classList.remove('v26-messaging');};
 $('exit').onclick=exit;v26Exit=exit;document.body.classList.add('v26-messaging');
 receive();
 })(root,{
 native:!!(driver.available && speech),
 engine:driver.engine,
 isQuiet:()=>!!data.quiet,
 say:async t=>{if(data.quiet)return false;return await speakReply(t,voiceEpoch)},
 stop:()=>stopVoice(),
 next:()=>++callSpeechId,
 permission:async()=>{let p=await speech.checkPermissions();if(p.speechRecognition!=='granted')p=await speech.requestPermissions();return p.speechRecognition==='granted'},
 result:fn=>driver.addListener('result',fn),
 error:fn=>driver.addListener('voiceError',fn),
 claim:()=>WassGoMic.claim("message-demo"),
 owns:lease=>WassGoMic.owns(lease),
 release:lease=>WassGoMic.release(lease),
 start:(args,lease)=>driver.start(args,lease),
 mode:args=>driver.setMode(args),
 armed:args=>driver.setArmed(args),
 stopSession:args=>driver.stop(args)
});
}

const v26Button=document.createElement('button');v26Button.id='v26MessageTest';v26Button.type='button';v26Button.textContent='✉';v26Button.title='Nova örnek mesaj testi';v26Button.setAttribute('aria-label','Nova örnek mesaj testi');v26Button.hidden=true;document.body.append(v26Button);v26Button.onclick=()=>v26Exit?v26Exit():v26OpenMessageTest();
function v26Sync(){v26Button.hidden=!(state.page==='chat'&&state.user&&!callDemo);if(v26Exit&&(!state.user||state.page!=='chat'||callDemo))v26Exit();}
new MutationObserver(v26Sync).observe(document.body,{attributes:true,attributeFilter:['data-page','class']});v26Sync();

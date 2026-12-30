'use strict';
// Independent experiment: never dispatches commands, stores audio, or alters
// the selected command provider. Training exists only during this session.
const keywordLabPlugin=cap?.Plugins?.NovaKeywordLab;
let keywordLab=null,keywordLabSerial=0;
const keywordLabels={ac:'Aç',kapat:'Kapat',oku:'Oku',other:'Diğer ses'};
function keywordLabMarkup(){
 return '<section id="keywordLabSection"><h2>Nova · Kişisel ses testi</h2><p class="muted">Sessiz, çevrimdışı deney. Önce “Aç” ve farklı sözleri üçer kez öğret; sonra sesini test et. Hiçbir arama veya mesaj işlemi yapılmaz. Örnekler yalnızca bu oturumda bellekte kalır.</p><div class="row"><button id="keywordStart" class="gold">Ses testini başlat</button><button id="keywordStop" disabled>Bitir ve sil</button></div><p id="keywordStatus" role="status">Test hazır.</p><label>Ham mikrofon seviyesi</label><meter id="keywordLevel" min="-96" max="0" value="-96" style="width:100%"></meter><p id="keywordDb" class="muted">—</p><div id="keywordTraining" hidden><p>Her örnek arasında yaklaşık 1 saniye sus. Kullanmaya çalıştığın kısık sesle veya fısıltıyla konuş.</p><div class="row"><button id="keywordAc">Aç öğret (0/3)</button><button id="keywordOther">Diğer ses öğret (0/3)</button></div><div class="row"><button id="keywordKapat">Kapat öğret (0/3)</button><button id="keywordOku">Oku öğret (0/3)</button></div><button id="keywordTest" class="gold wide" disabled>Tanımayı dene</button><p id="keywordResult" role="status">—</p><p id="keywordStats" class="muted">—</p></div></section>';
}
function keywordStatus(t){if($('keywordStatus'))$('keywordStatus').textContent=t}
function syncKeywordLab(){
 const e=keywordLab;
 if($('keywordStart'))$('keywordStart').disabled=!!e;
 if($('keywordStop'))$('keywordStop').disabled=!e;
 if($('keywordTraining'))$('keywordTraining').hidden=!e?.calibrated;
 for(const [label,id] of Object.entries({ac:'keywordAc',kapat:'keywordKapat',oku:'keywordOku',other:'keywordOther'})){
  const b=$(id);if(!b)continue;
  b.textContent=keywordLabels[label]+' öğret ('+(e?.counts[label]||0)+'/3)';
  b.disabled=!e?.calibrated||!!e?.changing||e?.target==='test'||(e?.target&&e.target!=='idle'&&e.target!==label)||(e?.counts[label]||0)>=3;
 }
 if($('keywordTest'))$('keywordTest').disabled=!e?.ready||!!e?.changing||e?.target!=='idle';
}
function stopKeywordLab(message='Test bitti. Ses örnekleri silindi.'){
 const e=keywordLab;if(!e)return;keywordLab=null;
 clearTimeout(e.timer);WassGoMic.release(e.lease);
 novaStopPending=novaStopPending.catch(()=>{}).then(()=>keywordLabPlugin?.stop({session:e.id})).catch(()=>{});
 if(e.listener)Promise.resolve(e.listener.remove()).catch(()=>{});
 syncKeywordLab();keywordStatus(message);
 if($('keywordResult'))$('keywordResult').textContent='—';
 if($('keywordStats'))$('keywordStats').textContent='—';
}
async function startKeywordLab(){
 if(keywordLab||state.page!=='calls'||!isForeground())return;
 if(!keywordLabPlugin?.start||!speech){keywordStatus('Bu cihazda kişisel ses testi bulunamadı.');return}
 stopMicDiagnostic();const lease=WassGoMic.claim('diagnostic');if(!lease){keywordStatus('Mikrofon başka bir oturumda.');return}
 const e={id:++keywordLabSerial,lease,counts:{ac:0,kapat:0,oku:0,other:0},target:'idle',calibrated:false,ready:false,changing:false,listener:null,timer:null};keywordLab=e;
 const active=()=>keywordLab===e&&WassGoMic.owns(lease)&&isForeground()&&state.page==='calls';
 syncKeywordLab();keywordStatus('Mikrofon hazırlanıyor…');
 try{
  await speechStopPending;await novaStopPending;if(!active())return;
  let permission=await speech.checkPermissions();if(!active())return;
  if(permission.speechRecognition!=='granted')permission=await speech.requestPermissions();
  if(!active())return;if(permission.speechRecognition!=='granted')throw Error('Mikrofon izni gerekli.');
  const h=await keywordLabPlugin.addListener('labEvent',ev=>{
   if(!active()||ev.session!==e.id)return;
   if(ev.type==='ready'){e.calibrated=true;keywordStatus('Hazır. Önce Aç öğret, sonra Diğer ses öğret.');syncKeywordLab();}
   else if(ev.type==='level'&&Number.isFinite(ev.level)&&Number.isFinite(ev.noise)){
    $('keywordLevel').value=ev.level;$('keywordDb').textContent='Ses '+ev.level.toFixed(1)+' dBFS · Ortam '+ev.noise.toFixed(1)+' dBFS';
   }else if(ev.type==='enrolled'&&Object.hasOwn(e.counts,ev.label)){
    e.counts[ev.label]=Math.max(0,Math.min(3,Number(ev.count)||0));e.ready=ev.ready===true;
    if(e.counts[ev.label]===3){e.target='idle';keywordStatus(keywordLabels[ev.label]+' öğretildi. '+(e.ready?'Tanımayı deneyebilirsin.':'Diğer sesleri de öğret.'))}
    else keywordStatus(keywordLabels[ev.label]+' · '+e.counts[ev.label]+'/3. Bir saniye sus ve tekrar söyle.');
    syncKeywordLab();
   }else if(ev.type==='prediction'&&e.target==='test'){
    $('keywordResult').textContent=Object.hasOwn(keywordLabels,ev.label)&&ev.label!=='other'?'Algılandı: '+keywordLabels[ev.label]:'Tanınmadı / bilinmeyen ses';
    $('keywordStats').textContent=Number.isFinite(ev.distance)&&ev.distance>=0?'Akustik uzaklık: '+ev.distance.toFixed(2)+' · kabul sınırı '+Number(ev.limit).toFixed(2)+' (güven yüzdesi değildir)':'Yetersiz ses örneği.';
   }else if(ev.type==='failure'||ev.type==='finished')stopKeywordLab(ev.type==='failure'?'Mikrofon bağlantısı kesildi.':'Dört dakikalık test tamamlandı. Örnekler silindi.');
  });
  if(!active()){await h.remove();return}e.listener=h;
  await keywordLabPlugin.start({session:e.id});if(!active()){await keywordLabPlugin.stop({session:e.id});return}
  keywordStatus('İlk 1 saniye sessiz dur. Ortam ölçülüyor.');
  e.timer=setTimeout(()=>{if(active())stopKeywordLab('Dört dakikalık test tamamlandı. Örnekler silindi.')},245000);
 }catch(err){if(active())stopKeywordLab(err?.message||'Test başlatılamadı.')}
}
async function keywordTarget(target){
 const e=keywordLab;if(!e?.calibrated||e.changing||e.target!=='idle'||!WassGoMic.owns(e.lease)||!isForeground())return;
 if(target==='test'&&!e.ready)return;
 if(target!=='test'&&(!Object.hasOwn(e.counts,target)||e.counts[target]>=3))return;
 e.changing=true;syncKeywordLab();
 try{
  await keywordLabPlugin.setTarget({session:e.id,target});if(keywordLab!==e)return;e.target=target;
  keywordStatus(target==='test'?'Sürekli dinleniyor. Öğrettiğin komutu ve başka sözleri dene.':target==='other'?'Üç farklı söz söyle: tamam, anladım, merhaba. Aralarında bir saniye sus.':keywordLabels[target]+' kelimesini tercih ettiğin sesle üç kez söyle. Aralarında bir saniye sus.');
 }catch(err){if(keywordLab===e)stopKeywordLab('Ses testi kesildi.')}
 finally{if(keywordLab===e){e.changing=false;syncKeywordLab()}}
}
function bindKeywordLab(){
 action('keywordStart',startKeywordLab);action('keywordStop',()=>stopKeywordLab());
 for(const [label,id] of Object.entries({ac:'keywordAc',kapat:'keywordKapat',oku:'keywordOku',other:'keywordOther'}))action(id,()=>keywordTarget(label));
 action('keywordTest',()=>keywordTarget('test'));syncKeywordLab();
}

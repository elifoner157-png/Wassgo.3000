'use strict';
// Independent experiment: never dispatches commands, stores audio, or alters
// the selected command provider. Training exists only during this session.
const keywordLabPlugin=cap?.Plugins?.NovaKeywordLab;
let keywordLab=null,keywordLabSerial=0;
const keywordLabels={ac:'Aç',kapat:'Kapat',oku:'Oku',other:'Diğer ses'};
function keywordLabMarkup(){
 return '<section id="keywordLabSection"><h2>Nova · Kişisel ses testi</h2><p class="muted">Sessiz, çevrimdışı deney. Her dokunuş 2,4 saniyelik bir örnek alır. “Aç” ve farklı sözleri üçer örnekle öğret; sonra test et. Hiçbir arama veya mesaj işlemi yapılmaz. Örnekler yalnızca bu oturumda bellekte kalır.</p><div class="row"><button id="keywordStart" class="gold">Ses testini başlat</button><button id="keywordStop" disabled>Bitir ve sil</button></div><p id="keywordStatus" role="status">Test hazır.</p><label>Ham mikrofon seviyesi</label><meter id="keywordLevel" min="-96" max="0" value="-96" style="width:100%"></meter><p id="keywordDb" class="muted">—</p><div id="keywordTraining" hidden><p>Her örnek için düğmeye bir kez bas. “Şimdi söyle” yazınca tek kelimeyi söyle; sonucu bekle. Kısık sesle veya fısıltıyla da deneyebilirsin.</p><div class="row"><button id="keywordAc">Aç öğret (0/3)</button><button id="keywordOther">Diğer ses öğret (0/3)</button></div><div class="row"><button id="keywordKapat">Kapat öğret (0/3)</button><button id="keywordOku">Oku öğret (0/3)</button></div><p id="keywordSampleInfo" role="status">Henüz örnek yok.</p><progress id="keywordProgress" max="120" value="0" style="width:100%" hidden></progress><button id="keywordSingle" class="wide" disabled>Tek örnekle tanımayı dene</button><button id="keywordTest" class="gold wide" disabled>Kesintisiz tanımayı dene</button><button id="keywordPause" class="wide" hidden>Dinlemeyi durdur (örnekleri koru)</button><p id="keywordQuality" class="muted"></p><p id="keywordResult" role="status">—</p><p id="keywordReason" class="muted"></p><p id="keywordScores" class="muted"></p><p id="keywordStats" class="muted">—</p></div></section>';
}
function keywordSampleInfo(ev,ok){
 const reasons={silence:'Ses çok zayıf veya boş örnek.',noise:'Konuşma ile ortam sesi ayırt edilemedi.',short:'Söz çok kısa veya tek bir gürültü algılandı.',clipped:'Sinyal bozulacak kadar yüksek.',model:'Örnek özellikleri yeterli değil.',incomplete:'Örnek tamamlanmadı.'};
 const levels=Number.isFinite(ev.peakDb)&&Number.isFinite(ev.noiseDb)?' · Tepe '+ev.peakDb.toFixed(1)+' dBFS · Ortam '+ev.noiseDb.toFixed(1)+' dBFS':'';
 $('keywordSampleInfo').textContent=(ok?'Örnek kabul edildi.':(reasons[ev.reason]||'Örnek kullanılamadı.'))+levels;
}
function keywordDecision(ev){
 const reasons={untrained:'Önce komut öğretilmeli.',short:'Ses örneği sınıflandırma için çok kısa.',no_candidate:'Öğretilen bir komutla karşılaştırılamadı.',weak_support:'İki öğretim örneğiyle yeterince eşleşmedi.',negative_closer:'Diğer ses örneği daha yakın.',negative_overlap:'Komut ile diğer ses arasında yeterli ayrım yok.',command_overlap:'İki farklı komut birbirine çok yakın.',sample_invalid:'Örnek kalitesi yetersiz.'};
 const candidate=keywordLabels[ev.candidate];
 $('keywordReason').textContent=ev.label?'İki öğretim örneğiyle eşleşti, diğer seslerden ayrıldı.':(candidate?'En yakın komut: '+candidate+'. ':'')+(reasons[ev.decisionReason]||'Eşleşme doğrulanamadı.');
 const cells=[];
 for(const label of ['ac','kapat','oku','other']){const v=ev.scores?.[label];if(Number.isFinite(v)&&v>=0)cells.push(keywordLabels[label]+': '+v.toFixed(2));}
 $('keywordScores').textContent=cells.length?'Karşılaştırma (düşük daha yakın): '+cells.join(' · '):'';
 const support=Number.isFinite(ev.secondExample)&&ev.secondExample>=0?' · İkinci örnek '+ev.secondExample.toFixed(2):'';
 $('keywordStats').textContent=Number.isFinite(ev.distance)&&ev.distance>=0?'Komut uzaklığı '+ev.distance.toFixed(2)+' · kabul sınırı '+Number(ev.limit).toFixed(2)+support+' (güven yüzdesi değildir)':'Yetersiz ses örneği.';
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
  b.disabled=!e?.calibrated||!!e?.changing||e?.target!=='idle'||(e?.counts[label]||0)>=3;
 }
 if($('keywordPause')){$('keywordPause').hidden=e?.target!=='test';$('keywordPause').disabled=!!e?.changing;}
 for(const id of ['keywordTest','keywordSingle'])if($(id))$(id).disabled=!e?.ready||!!e?.changing||e?.target!=='idle';
}
function stopKeywordLab(message='Test bitti. Ses örnekleri silindi.'){
 const e=keywordLab;if(!e)return;keywordLab=null;
 clearTimeout(e.timer);clearTimeout(e.sampleTimer);WassGoMic.release(e.lease);
 novaStopPending=novaStopPending.catch(()=>{}).then(()=>keywordLabPlugin?.stop({session:e.id})).catch(()=>{});
 if(e.listener)Promise.resolve(e.listener.remove()).catch(()=>{});
 syncKeywordLab();keywordStatus(message);
 if($('keywordProgress'))$('keywordProgress').hidden=true;
 if($('keywordSampleInfo'))$('keywordSampleInfo').textContent='Henüz örnek yok.';
 if($('keywordResult'))$('keywordResult').textContent='—';
 if($('keywordStats'))$('keywordStats').textContent='—';
 for(const id of ['keywordReason','keywordScores','keywordQuality'])if($(id))$(id).textContent='';
}
async function startKeywordLab(){
 if(keywordLab||state.page!=='calls'||!isForeground())return;
 if(!keywordLabPlugin?.start||!speech){keywordStatus('Bu cihazda kişisel ses testi bulunamadı.');return}
 stopMicDiagnostic();const lease=WassGoMic.claim('diagnostic');if(!lease){keywordStatus('Mikrofon başka bir oturumda.');return}
 const e={id:++keywordLabSerial,lease,counts:{ac:0,kapat:0,oku:0,other:0},target:'idle',calibrated:false,ready:false,changing:false,listener:null,timer:null,sampleTimer:null};keywordLab=e;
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
   }else if(ev.type==='recording'&&e.target===ev.label){
    $('keywordProgress').hidden=false;$('keywordProgress').value=0;
    keywordStatus('Şimdi söyle · 2,4 saniye');
    $('keywordSampleInfo').textContent=ev.label==='other'?'“'+(['Tamam','Anladım','Merhaba'][e.counts.other]||'Merhaba')+'” de.':ev.label==='test_once'?'Öğrettiğin bir komutu söyle.':'“'+keywordLabels[ev.label]+'” de.';
   }else if(ev.type==='progress'&&e.target===ev.label){
    $('keywordProgress').value=Math.min(120,Math.max(0,Number(ev.progress)||0));
   }else if(ev.type==='enrolled'&&Object.hasOwn(e.counts,ev.label)&&e.target===ev.label){
    clearTimeout(e.sampleTimer);e.counts[ev.label]=Math.max(0,Math.min(3,Number(ev.count)||0));e.ready=ev.ready===true;e.target='idle';
    $('keywordProgress').hidden=true;
    keywordSampleInfo(ev,ev.accepted===true);
    if(ev.trainingSeparation){const results=Object.entries(ev.trainingSeparation).filter(([k,v])=>Object.hasOwn(keywordLabels,k)&&Number.isInteger(v)).map(([k,v])=>keywordLabels[k]+': '+v+'/3');$('keywordQuality').textContent=results.length?'Öğretim ayrımı: '+results.join(' · ')+' (gerçek test başarısı değildir).':'';}
    if(ev.accepted!==true)keywordStatus('Örnek alınamadı. Aynı düğmeye yeniden basabilirsin.');
    else if(e.counts[ev.label]===3)keywordStatus(keywordLabels[ev.label]+' öğretildi. '+(e.ready?'Tanımayı deneyebilirsin.':'Diğer sesleri de öğret.'));
    else keywordStatus(keywordLabels[ev.label]+' · '+e.counts[ev.label]+'/3. Bir sonraki örnek için aynı düğmeye bas.');
    syncKeywordLab();
   }else if((ev.type==='prediction'&&e.target==='test')||(ev.type==='singlePrediction'&&e.target==='test_once')){
    if(ev.type==='singlePrediction'){clearTimeout(e.sampleTimer);e.target='idle';$('keywordProgress').hidden=true;keywordSampleInfo(ev,!ev.reason);keywordStatus('Tek örnek testi tamamlandı.');syncKeywordLab();}
    $('keywordResult').textContent=Object.hasOwn(keywordLabels,ev.label)&&ev.label!=='other'?'Algılandı: '+keywordLabels[ev.label]:'Tanınmadı / bilinmeyen ses';
    keywordDecision(ev);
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
 if(['test','test_once'].includes(target)&&!e.ready)return;
 if(!['test','test_once'].includes(target)&&(!Object.hasOwn(e.counts,target)||e.counts[target]>=3))return;
 e.changing=true;e.target=target;syncKeywordLab();
 try{
  keywordStatus(target==='test'?'Sürekli dinleniyor. Öğrettiğin komutu ve başka sözleri dene.':'Örnek hazırlanıyor…');
  if(target==='other')$('keywordSampleInfo').textContent='Bu örnekte “'+(['Tamam','Anladım','Merhaba'][e.counts.other]||'Merhaba')+'” de.';
  await keywordLabPlugin.setTarget({session:e.id,target});
  if(keywordLab===e&&e.target===target&&target!=='test'){e.sampleTimer=setTimeout(()=>{if(keywordLab===e&&e.target===target)stopKeywordLab('Örnek tamamlanmadı: mikrofon verisi zamanında gelmedi. Testi yeniden başlat.')},8000)}
 }catch(err){if(keywordLab===e)stopKeywordLab('Ses testi kesildi.')}
 finally{if(keywordLab===e){e.changing=false;syncKeywordLab()}}
}
async function pauseKeywordTest(){
 const e=keywordLab;if(!e||e.changing||e.target!=='test')return;e.changing=true;syncKeywordLab();
 try{await keywordLabPlugin.setTarget({session:e.id,target:'idle'});if(keywordLab===e){e.target='idle';keywordStatus('Test durdu. Öğretilen örnekler korunuyor.')}}catch{if(keywordLab===e)stopKeywordLab('Ses testi kesildi.')}finally{if(keywordLab===e){e.changing=false;syncKeywordLab()}}
}
function bindKeywordLab(){
 action('keywordStart',startKeywordLab);action('keywordStop',()=>stopKeywordLab());
 for(const [label,id] of Object.entries({ac:'keywordAc',kapat:'keywordKapat',oku:'keywordOku',other:'keywordOther'}))action(id,()=>keywordTarget(label));
 action('keywordPause',pauseKeywordTest);action('keywordSingle',()=>keywordTarget('test_once'));action('keywordTest',()=>keywordTarget('test'));syncKeywordLab();
}

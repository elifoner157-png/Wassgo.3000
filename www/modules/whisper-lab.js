'use strict';
// Independent offline transcription test. No command dispatch or persistence.
const whisperPlugin=cap?.Plugins?.NovaWhisperLab;
let whisperLab=null,whisperSerial=0;
function whisperLabMarkup(){
 return '<section id="whisperSection"><h2>Nova · Yapay zekâ ses testi</h2><p class="muted">Whisper Base Türkçe · çevrimdışı deney. Öğretme gerekmez. Söylediğin metni gösterir, arama veya mesaj işlemi yapmaz.</p><div class="row"><button id="whisperStart" class="gold">Modeli ve mikrofonu başlat</button><button id="whisperStop" disabled>Bitir</button></div><p id="whisperStatus" role="status">Test hazır.</p><label for="whisperGain">Ses işleme</label><select id="whisperGain"><option value="boost">Kısık ses desteği</option><option value="raw">Ham ses (karşılaştırma)</option></select><label for="whisperMeter">Mikrofon seviyesi</label><meter id="whisperMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="whisperDb" class="muted">—</p><button id="whisperOnce" class="gold wide" disabled>Tek örnekle dene</button><button id="whisperWhole" class="wide" disabled>Tam örnekle dene (kısık ses)</button><button id="whisperCompare" class="wide" disabled>Aynı sesle gürültü azaltmayı karşılaştır</button><p id="whisperCompareResult" class="muted">—</p><button id="whisperContinuous" class="wide" disabled>Kesintisiz dene</button><button id="whisperPause" class="wide" hidden>Dinlemeyi duraklat</button><p><strong>Modelin tahmini:</strong> <span id="whisperText">—</span></p><p id="whisperDecision" role="status">—</p><p id="whisperStats" class="muted">—</p><div class="separator"></div><h3>Çevrimiçi karşılaştırma (şimdilik kapalı)</h3><p class="muted">Bu ücretsiz denemede bulut bağlantısı kapalı. Ses örnekleri cihazdan gönderilmez.</p><label for="whisperScope">Komut bağlamı</label><select id="whisperScope"><option value="call">Gelen arama</option><option value="message">Gelen mesaj</option></select><button id="whisperCloud" class="wide" disabled>Bulut testi kapalı</button><p><strong>Bulut sonucu:</strong> <span id="whisperCloudText">—</span></p><p id="whisperCloudIntent" role="status">—</p></section>';
}
function whisperStatus(t){if($('whisperStatus'))$('whisperStatus').textContent=t}
function syncWhisperLab(){
 const e=whisperLab;
 if($('whisperStart'))$('whisperStart').disabled=!!e;
 if($('whisperStop'))$('whisperStop').disabled=!e;
 for(const id of ['whisperGain','whisperOnce','whisperWhole','whisperCompare','whisperContinuous','whisperScope'])if($(id))$(id).disabled=!e?.ready||e.mode!=='idle'||e.busy||e.changing;
 if($('whisperCloud'))$('whisperCloud').disabled=true;
 if($('whisperPause')){$('whisperPause').hidden=e?.mode!=='continuous';$('whisperPause').disabled=!!e?.changing}
}
function stopWhisperLab(message='Test durdu. Ses ve metin temizlendi.'){
 const e=whisperLab;if(!e)return;whisperLab=null;e.cloudAbort?.abort();clearTimeout(e.timer);clearTimeout(e.sampleTimer);WassGoMic.release(e.lease);
 novaStopPending=novaStopPending.catch(()=>{}).then(()=>whisperPlugin?.stop({session:e.id})).catch(()=>{});
 if(e.listener)Promise.resolve(e.listener.remove()).catch(()=>{});
 syncWhisperLab();whisperStatus(message);
 for(const id of ['whisperCompareResult','whisperText','whisperStats','whisperDecision','whisperDb','whisperCloudText','whisperCloudIntent'])if($(id))$(id).textContent='—';
}
async function finishCloudComparison(e,ev){
 const active=()=>whisperLab===e&&e.mode==='cloudOnce'&&WassGoMic.owns(e.lease)&&isForeground()&&state.page==='calls'&&state.user?.uid===e.cloudUid;
 const wav=ev.wav;delete ev.wav;
 if(!active())return;
 const controller=new AbortController();e.cloudAbort=controller;
 const timer=setTimeout(()=>controller.abort(),30000);
 try{
  if(!wav){$('whisperCloudText').textContent='Ses örneği uygun değil.';return}
  $('whisperCloudText').textContent='Çevrimiçi motor bekleniyor…';
  const {token}=await auth.getIdToken();
  if(!active()||controller.signal.aborted)return;
  const text=await NovaHybrid.compare({wav,token,signal:controller.signal});
  if(!active())return;
  $('whisperCloudText').textContent=text||'Tanınmadı';
  const intent=NovaHybrid.preview(text,e.cloudScope);
  const labels={accept:'Aramayı kabul et',reject:'Aramayı reddet',open:'Mesajı aç',read:'Mesajı oku',close:'Mesajı kapat'};
  $('whisperCloudIntent').textContent=intent?'Niyet: '+labels[intent]+' (yalnızca test)':'Komut yok / belirsiz anlam.';
 }catch(err){if(active())$('whisperCloudText').textContent=controller.signal.aborted?'Bulut testi zaman aşımına uğradı.':(err?.message||'Bulut testi başarısız.')}
 finally{
  clearTimeout(timer);if(active()){e.cloudAbort=null;e.mode='idle';e.busy=false;syncWhisperLab();whisperStatus('Karşılaştırma tamamlandı.')}
 }
}
function showWhisperResult(ev){
 $('whisperCompareResult').textContent=typeof ev.baselineText==='string'?('Önceki işleme: '+(ev.baselineText||'Tanınmadı')+' · Yeni işleme: '+(ev.text||'Tanınmadı')+' · Ortama göre üst seviye farkı: '+(Number.isFinite(ev.snrDb)?ev.snrDb.toFixed(1)+' dB':'—')+' · Eski/yeni model süreleri: '+(ev.baselineLatencyMs/1000).toFixed(2)+'/'+(ev.latencyMs/1000).toFixed(2)+' sn'):'—';
 const text=typeof ev.text==='string'?ev.text.trim():'';
 $('whisperText').textContent=text||'Tanınmadı';
 const command=WassGoCommandKit.callDecision(text)||WassGoCommandKit.messageIntent(text);
 const reason={silence:'Boş veya çok zayıf örnek.',noise:'Ses ortamdan ayrılamadı.',short:'Örnek çok kısa.',clipped:'Ses bozulacak kadar yüksek.',weak:'Ses sinyali çok zayıf.',no_text:'Model metin üretemedi.',incomplete:'Örnek tamamlanmadı.'};
 $('whisperDecision').textContent=text?(ev.uncertain?'Zayıf/karışık örnek: sonuç yalnızca metin deneyi, güvenli komut değil.':command?'Komut eşleşti (yalnızca test).':'Modelin tahmini bir komutla eşleşmedi.'):(reason[ev.reason]||'Tanınmadı.');
 $('whisperStats').textContent=(Number.isFinite(ev.latencyMs)?'Model süresi '+(ev.latencyMs/1000).toFixed(2)+' sn':'')+(Number.isFinite(ev.gain)?' · Ses kazancı '+ev.gain.toFixed(1)+'×':'')+(Number.isFinite(ev.inputDb)?' · Giriş '+ev.inputDb.toFixed(1)+' dBFS':'');
}
async function startWhisperLab(){
 if(whisperLab||state.page!=='calls'||!isForeground())return;
 if(!whisperPlugin?.start||!speech){whisperStatus('Whisper test motoru bulunamadı.');return}
 stopKeywordLab();stopMicDiagnostic();const lease=WassGoMic.claim('diagnostic');if(!lease){whisperStatus('Mikrofon başka bir oturumda.');return}
 const e={id:++whisperSerial,lease,ready:false,mode:'idle',busy:false,changing:false,listener:null,timer:null,sampleTimer:null};whisperLab=e;
 const active=()=>whisperLab===e&&WassGoMic.owns(lease)&&isForeground()&&state.page==='calls';
 syncWhisperLab();whisperStatus('Whisper modeli hazırlanıyor… İlk açılış uzun sürebilir.');
 try{
  await speechStopPending;await novaStopPending;if(!active())return;
  let permission=await speech.checkPermissions();if(!active())return;if(permission.speechRecognition!=='granted')permission=await speech.requestPermissions();
  if(!active())return;if(permission.speechRecognition!=='granted')throw Error('Mikrofon izni gerekli.');
  const h=await whisperPlugin.addListener('whisperEvent',ev=>{
   if(!active()||ev.session!==e.id)return;
   if(ev.type==='ready'){e.ready=true;whisperStatus('Hazır. Tek örnekle dene düğmesine bas.');syncWhisperLab();}
   else if(ev.type==='level'&&Number.isFinite(ev.level)&&Number.isFinite(ev.noise)){$('whisperMeter').value=ev.level;$('whisperDb').textContent='Ses '+ev.level.toFixed(1)+' dBFS · Ortam '+ev.noise.toFixed(1)+' dBFS';}
   else if(ev.type==='recording'&&['once','wholeOnce','compareOnce','cloudOnce'].includes(e.mode))whisperStatus('Şimdi söyle · 2,4 saniye');
   else if(ev.type==='processing'&&e.mode!=='idle'){e.busy=true;whisperStatus(e.mode==='compareOnce'?'Aynı örnek iki kez çözümleniyor…':'Yapay zekâ sesi çözümlüyor…');syncWhisperLab();}
   else if((ev.type==='onceResult'&&['once','wholeOnce','compareOnce','cloudOnce'].includes(e.mode))||(ev.type==='result'&&e.mode==='continuous')){
    clearTimeout(e.sampleTimer);if(e.mode==='cloudOnce'){showWhisperResult(ev);e.busy=true;syncWhisperLab();void finishCloudComparison(e,ev);return}e.busy=false;if(ev.type==='onceResult')e.mode='idle';showWhisperResult(ev);whisperStatus(e.mode==='continuous'?'Dinleniyor.':'Test tamamlandı.');syncWhisperLab();
   }else if(ev.type==='decodeError'){clearTimeout(e.sampleTimer);e.busy=false;if(['once','wholeOnce','compareOnce','cloudOnce'].includes(e.mode))e.mode='idle';whisperStatus('Model sonuç üretemedi.');syncWhisperLab();}
   else if(ev.type==='failure'||ev.type==='finished')stopWhisperLab(ev.type==='failure'?'Mikrofon bağlantısı kesildi.':'Dört dakikalık test tamamlandı.');
  });
  if(!active()){await h.remove();return}e.listener=h;
  e.timer=setTimeout(()=>{if(active()&&!e.ready)stopWhisperLab('Model hazırlanamadı veya zaman aşımı oldu.')},90000);
  await whisperPlugin.start({session:e.id});if(!active()){await whisperPlugin.stop({session:e.id});return}
  clearTimeout(e.timer);if(!e.ready)whisperStatus('Bir saniye sessiz dur. Ortam ölçülüyor.');
  e.timer=setTimeout(()=>{if(active())stopWhisperLab('Dört dakikalık test tamamlandı.')},245000);
 }catch(err){if(active())stopWhisperLab(err?.message||'Whisper testi başlatılamadı.')}
}
async function whisperMode(mode){
 const e=whisperLab;if(!e?.ready||e.changing||!isForeground()||!WassGoMic.owns(e.lease))return;
 if(mode==='idle'?e.mode!=='continuous':(e.mode!=='idle'||e.busy))return;
 if(mode==='cloudOnce')return; // Offline-only trial. V31.8 keeps the cloud activation implementation.
 e.changing=true;e.mode=mode;e.busy=false;syncWhisperLab();
 try{
  whisperStatus(['once','wholeOnce','compareOnce','cloudOnce'].includes(mode)?'Örnek hazırlanıyor…':mode==='continuous'?'Kesintisiz dinliyor.':'Dinleme duraklatıldı.');
  await whisperPlugin.mode({session:e.id,mode,boost:$('whisperGain').value!=='raw'});
  if(whisperLab===e&&['once','wholeOnce','compareOnce','cloudOnce'].includes(e.mode))e.sampleTimer=setTimeout(()=>{if(whisperLab===e&&['once','wholeOnce','compareOnce','cloudOnce'].includes(e.mode))stopWhisperLab('Model zamanında cevap veremedi.')},45000);
 }catch{if(whisperLab===e)stopWhisperLab('Ses testi kesildi.')}
 finally{if(whisperLab===e){e.changing=false;syncWhisperLab()}}
}
function bindWhisperLab(){
 action('whisperStart',startWhisperLab);action('whisperStop',()=>stopWhisperLab());action('whisperOnce',()=>whisperMode('once'));action('whisperWhole',()=>whisperMode('wholeOnce'));action('whisperCompare',()=>whisperMode('compareOnce'));action('whisperCloud',()=>whisperMode('cloudOnce'));action('whisperContinuous',()=>whisperMode('continuous'));action('whisperPause',()=>whisperMode('idle'));syncWhisperLab();
}

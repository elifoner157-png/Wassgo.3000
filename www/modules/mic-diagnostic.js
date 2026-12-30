'use strict';
// Explicit diagnostic sessions never dispatch commands or persist transcripts.
let micDiagnostic=null;
function micDiagnosticMarkup(){
 return '<section><h2>Mikrofon testi</h2><p class="muted">Aynı komutu her iki motorla söyle. Test hiçbir arama veya mesaj işlemi yapmaz. Uygulama sesi veya metni kaydetmez.</p><label for="commandEngine">Arama ve mesaj komut motoru</label><select id="commandEngine"><option value="local">Yerel Türkçe (çevrimdışı)</option><option value="system">Android sistem motoru (normal ses için dene)</option></select><p class="muted">Android motoru internet kullanabilir ve dinleme sesi çıkarabilir. Seçim sonraki örnek arama ve mesaj oturumlarına uygulanır.</p><label for="micEngine">Tanıma motoru (test)</label><select id="micEngine"><option value="local">Yerel Türkçe motor</option><option value="system">Android sistem motoru (Asistan)</option></select><p id="micEngineNote" class="muted"></p><label for="micSource">Arama / mesaj mikrofon kaynağı</label><select id="micSource"><option value="mic">Telefon mikrofonu (hassas)</option><option value="recognition">Ses tanıma mikrofon girişi</option></select><label for="micProfile">Yerel mikrofon hassasiyeti</label><select id="micProfile"><option value="normal">Normal ses</option><option value="quiet">Kısık ses</option><option value="whisper">Fısıltı (deneysel)</option></select><div class="row"><button id="micTestStart" class="gold">Testi başlat</button><button id="micTestStop" disabled>Bitir</button></div><button id="micCalibrate" class="wide">Mikrofonu kalibre et</button><p id="micCalInfo" class="muted"></p><p id="micTestStatus" role="status">Test hazır</p><p><strong>Son tanınan söz:</strong> <span id="micTranscript">—</span></p><p id="micConfidence" class="muted">—</p><p><strong>Yerel:</strong> <span id="micLocalResult">—</span></p><p><strong>Android:</strong> <span id="micSystemResult">—</span></p><div id="micLevels"><label for="micRawMeter">Ham mikrofon seviyesi</label><meter id="micRawMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="micRawText">—</p><label for="micBoostMeter">İşlenmiş ses seviyesi</label><meter id="micBoostMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="micBoostText">—</p></div></section>';
}
function micTestStatus(text){if($('micTestStatus'))$('micTestStatus').textContent=text}
function micProfileLabel(id){return ({normal:'Normal ses',quiet:'Kısık ses',whisper:'Fısıltı'})[id]||'Kısık ses'}
function micSourceSelected(){return $('micSource')?.value==='recognition'?'recognition':'mic'}
function refreshCalibrationInfo(){
 const info=$('micCalInfo');if(!info)return;
 const c=data.voiceCalibrations?.[micSourceSelected()];
 info.textContent=Number.isFinite(c?.ambientDb)&&Number.isFinite(c?.speechDb)
  ? 'Kalibrasyon: ortam '+c.ambientDb.toFixed(1)+' dBFS, ses '+c.speechDb.toFixed(1)+' dBFS. Öneri: '+micProfileLabel(c.recommendedProfile)+'.'
  : 'Kalibrasyon: 3 saniye sessiz dur, ardından 5 saniye seçtiğin ses düzeyinde konuş.';
}
function syncMicTestUI(){
 const system=$('micEngine')?.value==='system',busy=!!micDiagnostic;
 if($('micTestStart'))$('micTestStart').disabled=busy;
 if($('micTestStop'))$('micTestStop').disabled=!busy;
 if($('micEngine'))$('micEngine').disabled=busy;
 if($('commandEngine'))$('commandEngine').disabled=busy;
 if($('micSource'))$('micSource').disabled=busy||system;
 if($('micProfile'))$('micProfile').disabled=busy||system;
 if($('micCalibrate'))$('micCalibrate').disabled=busy||system;
 if($('micLevels'))$('micLevels').hidden=system;
 if($('micEngineNote'))$('micEngineNote').textContent=system?'Android servisinin mikrofon seviyesi/hassasiyeti bu uygulama tarafından ayarlanamaz. Servis internet kullanabilir veya dinleme sesi çıkarabilir.':'Yerel motor telefonda çalışır; mikrofon profili yalnızca yerel tanıma motoruna uygulanır.';
}
function stopMicDiagnostic(message='Test durdu.'){
 const entry=micDiagnostic;if(!entry)return;micDiagnostic=null;
 clearTimeout(entry.timer);clearTimeout(entry.phaseTimer);WassGoMic.release(entry.lease);
 if(entry.engine==='local')queueNovaStop(entry.id);
 else if(entry.systemActive){entry.systemActive=false;speechStopPending=speechStopPending.catch(()=>{}).then(()=>deadline(speech.stop(),2500,'Ses tanıma durdurulamadı.')).catch(()=>{})}
 for(const h of entry.listeners)Promise.resolve(h.remove()).catch(()=>{});
 syncMicTestUI();micTestStatus(message);
}
function bindMicDiagnostic(){
 const select=$('micSource');if(!select)return;
 $('commandEngine').value=commandEngine();
 $('commandEngine').onchange=()=>{data.voiceCommandEngine=$('commandEngine').value==='system'?'system':'local';save();micTestStatus('Arama ve mesaj motoru kaydedildi.')};
 select.value=data.voiceInputSource==='recognition'?'recognition':'mic';
 $('micProfile').value=['normal','quiet','whisper'].includes(data.voiceInputProfile)?data.voiceInputProfile:'quiet';
 select.onchange=()=>{data.voiceInputSource=micSourceSelected();save();refreshCalibrationInfo();micTestStatus('Kaynak yerel arama ve mesaj testlerinde de kullanılacak.')};
 $('micProfile').onchange=()=>{data.voiceInputProfile=$('micProfile').value;save();micTestStatus('Hassasiyet yerel arama ve mesaj komutlarına uygulanacak.')};
 $('micEngine').onchange=()=>{syncMicTestUI();micTestStatus('Test hazır')};
 action('micTestStart',()=>startMicDiagnostic());action('micTestStop',()=>stopMicDiagnostic());
 action('micCalibrate',()=>startMicDiagnostic({calibrate:true}));refreshCalibrationInfo();syncMicTestUI();
}
function calculateMicCalibration(ambient,speechSamples){
 const valid=x=>x.filter(v=>Number.isFinite(v)&&v>=-96&&v<=0).sort((a,b)=>a-b);
 const a=valid(ambient),b=valid(speechSamples);
 if(a.length<6||b.length<6)return null;
 const noise=a[Math.floor(a.length/2)],voice=b[Math.floor((b.length-1)*.9)];
 if(noise> -25||voice-noise<6)return null;
 return {ambientDb:Math.max(-90,noise),speechDb:voice,recommendedProfile:voice< -46?'whisper':voice< -32?'quiet':'normal'};
}
async function startMicDiagnostic({calibrate=false}={}){
 if(micDiagnostic||state.page!=='calls'||!isForeground())return;
 const engine=$('micEngine')?.value==='system'?'system':'local';
 if(!speech||(engine==='local'&&!novaSpeech?.start)){micTestStatus('Seçilen mikrofon motoru bulunamadı.');return}
 if(calibrate&&engine!=='local')return;
 const lease=WassGoMic.claim('diagnostic');if(!lease){micTestStatus('Mikrofon başka bir işlemde.');return}
 const entry={engine,lease,id:++callSpeechId,listeners:[],timer:null,phaseTimer:null,rawMax:-96,boostMax:-96,phase:'pending',ambient:[],speechSamples:[]};micDiagnostic=entry;
 const active=()=>micDiagnostic===entry&&WassGoMic.owns(lease)&&isForeground()&&state.page==='calls';
 const same=e=>active()&&e?.session===entry.id;
 const fmt=n=>n.toFixed(1)+' dBFS';
 syncMicTestUI();micTestStatus('Mikrofon hazırlanıyor…');
 $('micTranscript').textContent='—';$('micConfidence').textContent='—';
 for(const id of ['micRawMeter','micBoostMeter'])$(id).value=-96;
 $('micRawText').textContent='—';$('micBoostText').textContent='—';
 try{
  let p=await speech.checkPermissions();if(!active())return;
  if(p.speechRecognition!=='granted')p=await speech.requestPermissions();
  if(!active())return;
  if(p.speechRecognition!=='granted')throw Error('Mikrofon izni verilmedi.');
  if(engine==='system'){
   await novaStopPending;await speechStopPending;if(!active())return;
   const available=await speech.available();if(!active())return;
   if(!available?.available)throw Error('Android ses tanıma servisi hazır değil.');
   entry.systemActive=true;micTestStatus('Android dinliyor. Şimdi aynı komutu söyle.');
   entry.timer=setTimeout(()=>{if(active())stopMicDiagnostic('Android testi zaman aşımına uğradı.')},20000);
   const result=await speech.start({language:'tr-TR',maxResults:3,popup:false,partialResults:false});
   if(!active())return;entry.systemActive=false;
   const text=String(result?.matches?.[0]||'').trim().slice(0,300);
   $('micTranscript').textContent=text||'Tanınmadı';$('micSystemResult').textContent=text||'Tanınmadı';
   $('micConfidence').textContent='Android servisi güven skoru ve ham mikrofon seviyesini bu testte vermiyor.';
   stopMicDiagnostic(text?'Android testi tamamlandı.':'Android ses algılayamadı.');return;
  }
  const register=async(name,fn)=>{const h=await novaSpeech.addListener(name,fn);if(!active()){await h.remove();return false}entry.listeners.push(h);return true};
  if(!await register('voiceLevel',e=>{
   if(!same(e)||!Number.isFinite(e.inputDb)||!Number.isFinite(e.outputDb))return;
   entry.rawMax=Math.max(entry.rawMax,e.inputDb);entry.boostMax=Math.max(entry.boostMax,e.outputDb);
   $('micRawMeter').value=e.inputDb;$('micBoostMeter').value=e.outputDb;
   $('micRawText').textContent=fmt(e.inputDb)+' · En yüksek '+fmt(entry.rawMax);
   $('micBoostText').textContent=fmt(e.outputDb)+' · En yüksek '+fmt(entry.boostMax);
   if(entry.phase==='ambient')entry.ambient.push(e.inputDb);
   else if(entry.phase==='speech')entry.speechSamples.push(e.inputDb);
  }))return;
  if(!await register('result',e=>{
   if(!same(e)||e.mode!=='diagnostic')return;
   const t=String(e.text||'').slice(0,300);
   $('micTranscript').textContent=t;$('micLocalResult').textContent=t||'Tanınmadı';
   $('micConfidence').textContent=Number.isFinite(e.confidence)&&e.confidence>=0?'Model güven skoru: '+Math.round(e.confidence*100)+'/100 (kesin doğruluk değildir)': 'Güven skoru alınamadı';
  }))return;
  if(!await register('voiceError',e=>{if(same(e))stopMicDiagnostic('Mikrofon bağlantısı kesildi.');}))return;
  const result=await startNovaCapture({session:entry.id,mode:'diagnostic',armed:true},lease);
  if(!active()){await queueNovaStop(entry.id);return}
  const source=result?.source==='recognition'?'recognition':'mic';
  if(calibrate){
   entry.phase='ambient';micTestStatus('1/2 · 3 saniye sessiz dur. Ortam seviyesi ölçülüyor.');
   entry.phaseTimer=setTimeout(()=>{if(active()){entry.phase='speech';micTestStatus('2/2 · Şimdi 5 saniye boyunca seçtiğin sesle “Aramayı aç” de.')}},3000);
   entry.timer=setTimeout(()=>{
    if(!active())return;
    const c=calculateMicCalibration(entry.ambient,entry.speechSamples);
    if(!c){stopMicDiagnostic('Ortam ve konuşma yeterince ayrı ölçülemedi. Daha sessiz ortamda tekrar dene.');return}
    const old=data.voiceCalibrations||{};
    data.voiceCalibrations={mic:old.mic,recognition:old.recognition,[source]:c};save();refreshCalibrationInfo();
    stopMicDiagnostic('Kalibrasyon kaydedildi. Önerilen profil: '+micProfileLabel(c.recommendedProfile)+'. '+(source!==micSourceSelected()?'Diğer mikrofon kaynağı kullanıldı; onu seçerek tekrar dene.':'İstersen profili seç.'));
   },8000);
  }else{
   $('micLocalResult').textContent='Tanınmadı';
   micTestStatus('Yerel motor dinliyor · '+(source==='recognition'?'Ses tanıma mikrofon girişi':'Telefon mikrofonu')+' · 60 saniye');
   entry.timer=setTimeout(()=>{if(active())stopMicDiagnostic('60 saniyelik test tamamlandı.')},60000);
  }
 }catch(e){if(active()){if(engine==='system')$('micSystemResult').textContent='Tanınmadı';stopMicDiagnostic(e?.message||'Mikrofon testi başlatılamadı.')}}
}

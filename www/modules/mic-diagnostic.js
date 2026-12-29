'use strict';
// A short, explicitly started local microphone test. No audio or transcript
// is saved. The diagnostic listener never enters any command route.
let micDiagnostic=null;
function micDiagnosticMarkup(){
 return '<section><h2>Mikrofon testi</h2><p class="muted">Normal ve kısık sesle aynı komutu söyle. Test sırasında arama veya mesaj işlemi yapılmaz; ses ve metin kaydedilmez.</p><label for="micSource">Arama / mesaj mikrofon kaynağı</label><select id="micSource"><option value="mic">Telefon mikrofonu (hassas)</option><option value="recognition">Android ses tanıma girişi</option></select><div class="row"><button id="micTestStart" class="gold">Testi başlat</button><button id="micTestStop" disabled>Bitir</button></div><p id="micTestStatus" role="status">Test hazır</p><label for="micRawMeter">Ham mikrofon seviyesi</label><meter id="micRawMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="micRawText">—</p><label for="micBoostMeter">İşlenmiş ses seviyesi</label><meter id="micBoostMeter" min="-96" max="0" value="-96" style="width:100%"></meter><p id="micBoostText">—</p><p><strong>Son tanınan söz:</strong> <span id="micTranscript">—</span></p><p id="micConfidence" class="muted">—</p></section>';
}
function micTestStatus(text){if($('micTestStatus'))$('micTestStatus').textContent=text}
function syncMicTestUI(){
 if($('micTestStart'))$('micTestStart').disabled=!!micDiagnostic;
 if($('micTestStop'))$('micTestStop').disabled=!micDiagnostic;
 if($('micSource'))$('micSource').disabled=!!micDiagnostic;
}
function stopMicDiagnostic(message='Test durdu.'){
 const entry=micDiagnostic;if(!entry)return;micDiagnostic=null;
 clearTimeout(entry.timer);WassGoMic.release(entry.lease);
 queueNovaStop(entry.id);
 for(const h of entry.listeners)Promise.resolve(h.remove()).catch(()=>{});
 syncMicTestUI();micTestStatus(message);
}
function bindMicDiagnostic(){
 const select=$('micSource');if(!select)return;
 select.value=data.voiceInputSource==='recognition'?'recognition':'mic';
 select.onchange=()=>{data.voiceInputSource=select.value==='recognition'?'recognition':'mic';save();micTestStatus('Seçilen kaynak arama ve mesaj testlerinde de kullanılacak.')};
 action('micTestStart',startMicDiagnostic);action('micTestStop',()=>stopMicDiagnostic());syncMicTestUI();
}
async function startMicDiagnostic(){
 if(micDiagnostic||state.page!=='calls'||!isForeground())return;
 if(!novaSpeech?.start||!speech){micTestStatus('Yerel mikrofon motoru bulunamadı.');return}
 const lease=WassGoMic.claim('diagnostic');if(!lease){micTestStatus('Mikrofon başka bir işlemde.');return}
 const entry={lease,id:++callSpeechId,listeners:[],timer:null,rawMax:-96,boostMax:-96};micDiagnostic=entry;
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
  const register=async(name,fn)=>{const h=await novaSpeech.addListener(name,fn);if(!active()){await h.remove();return false}entry.listeners.push(h);return true};
  if(!await register('voiceLevel',e=>{
   if(!same(e)||!Number.isFinite(e.inputDb)||!Number.isFinite(e.outputDb))return;
   entry.rawMax=Math.max(entry.rawMax,e.inputDb);entry.boostMax=Math.max(entry.boostMax,e.outputDb);
   $('micRawMeter').value=e.inputDb;$('micBoostMeter').value=e.outputDb;
   $('micRawText').textContent=fmt(e.inputDb)+' · En yüksek '+fmt(entry.rawMax);
   $('micBoostText').textContent=fmt(e.outputDb)+' · En yüksek '+fmt(entry.boostMax);
  }))return;
  if(!await register('result',e=>{
   if(!same(e)||e.mode!=='diagnostic')return;
   $('micTranscript').textContent=String(e.text||'').slice(0,300);
   $('micConfidence').textContent=Number.isFinite(e.confidence)&&e.confidence>=0?'Model güven skoru: '+Math.round(e.confidence*100)+'/100 (kesin doğruluk değildir)': 'Güven skoru alınamadı';
  }))return;
  if(!await register('voiceError',e=>{if(same(e))stopMicDiagnostic('Mikrofon bağlantısı kesildi.');}))return;
  const result=await startNovaCapture({session:entry.id,mode:'diagnostic',armed:true},lease);
  if(!active()){await queueNovaStop(entry.id);return}
  micTestStatus('Dinleniyor · '+(result?.source==='recognition'?'Android ses tanıma girişi':'Telefon mikrofonu')+' · 60 saniye');
  entry.timer=setTimeout(()=>{if(active())stopMicDiagnostic('60 saniyelik test tamamlandı.')},60000);
 }catch(e){if(active())stopMicDiagnostic(e?.message||'Mikrofon testi başlatılamadı.')}
}

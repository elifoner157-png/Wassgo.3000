'use strict';
function voiceStatus(t){if($('voiceStatus'))$('voiceStatus').textContent=t}
function syncVoiceUI(){if($('listen')){$('listen').disabled=data.quiet;$('listen').classList.toggle('listening',voiceSession);$('listen').setAttribute?.('aria-label',voiceSession?'Sesli sohbeti bitir':'Sesli sohbeti başlat')}if($('stopVoice'))$('stopVoice').disabled=!voiceSession;document.querySelector('.holo')?.classList.toggle('speaking',mouthSpeaking);$('wave')?.classList.toggle('active',mouthSpeaking||voiceSession)}
function deadline(p,ms,label){let timer;return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms)})]).finally(()=>{if(typeof clearTimeout==='function')clearTimeout(timer)})}
// Busy speech sessions and actual playback are distinct. Each attempt has a unique ID.
let playbackId=null,playbackSerial=0,outputSerial=0;
function beginPlayback(token){
 const id='wg-'+token+'-'+(++playbackSerial);playbackId=id;mouthSpeaking=false;syncVoiceUI();return id;
}
function startPlayback(id,token){
 if(id!==playbackId||token!==voiceEpoch||!speaking||!isForeground())return;
 mouthSpeaking=true;syncVoiceUI();voiceStatus('Konuşuyor…');
}
function endPlayback(id){
 if(id!==playbackId)return;
 playbackId=null;mouthSpeaking=false;syncVoiceUI();
}
function stopVoice(message='Konuşma sona erdi.'){voiceEpoch++;outputSerial++;playbackId=null;mouthSpeaking=false;voiceSession=false;WassGoMic.release(assistantMicLease);assistantMicLease=null;const wasMic=micActive;micActive=false;speaking=false;window.speechSynthesis?.cancel?.();if(tts?.stop)ttsStopPending=ttsStopPending.catch(()=>{}).then(()=>deadline(tts.stop(),2500,'Ses durdurma gecikti.')).catch(()=>{});if(wasMic&&speech)speechStopPending=speechStopPending.catch(()=>{}).then(()=>deadline(speech.stop(),2500,'Mikrofon durdurma gecikti.')).catch(()=>{});syncVoiceUI();voiceStatus(data.quiet?'Sessiz mod açık':message)}
async function nativeSpeak(reply,token,output){
 if(!tts?.speak)throw Error('Android ses motoru bulunamadı.');
 await ttsStopPending;if(token!==voiceEpoch||output!==outputSerial)throw Error('İptal edildi.');
 let tags=['tr-TR','tr'];
 if(tts.getSupportedLanguages){try{const r=await deadline(tts.getSupportedLanguages(),2500,'Ses motoru henüz hazır değil.');const languages=r?.languages;if(Array.isArray(languages)&&languages.length){const turkish=languages.filter(x=>/^tr(?:[-_]|$)/i.test(x));if(!turkish.length)throw Error('Türkçe ses paketi bulunamadı.');tags=[...new Set(['tr-TR',...turkish,'tr'])]}}catch(e){if(String(e?.message).includes('Türkçe ses paketi'))throw e}}
 let error;
 for(const lang of tags){
  if(token!==voiceEpoch||output!==outputSerial||!isForeground())throw Error('İptal edildi.');
  const id=beginPlayback(token);let handle;
  try{
   // The Android extension emits a matching ID from UtteranceProgressListener.onStart.
   // Never infer playback from the time spent preparing the engine.
   if(tts.addListener)try{handle=await deadline(tts.addListener('wassGoPlaybackStart',e=>{if(e?.id===id)startPlayback(id,token)}),2500,'Ses başlangıcı bildirimi hazır değil.')}catch{}
   if(token!==voiceEpoch||output!==outputSerial||!isForeground()||id!==playbackId)throw Error('İptal edildi.');
   await deadline(tts.speak({text:reply,lang,rate:.95,pitch:1.05,volume:1,queueStrategy:0,wassGoSpeechId:id}),Math.max(15000,reply.length*135),'Ses motoru yanıt vermedi.');
   return;
  }catch(e){error=e;endPlayback(id);if(String(e?.message).includes('yanıt vermedi')){if(token!==voiceEpoch||output!==outputSerial)throw e;try{await deadline(tts.stop(),1500,'Durdurulamadı.')}catch{}break}}
  finally{endPlayback(id);if(handle)try{await handle.remove()}catch{}}
 }
 throw error||Error('Türkçe ses motoru kullanılamıyor.');
}
async function webSpeak(reply,token){
 const synth=window.speechSynthesis,U=window.SpeechSynthesisUtterance;
 if(!synth||!U)throw Error('Yedek ses motoru bulunamadı.');
 const voices=synth.getVoices?.()||[], voice=voices.find(v=>/^tr(?:[-_]|$)/i.test(v.lang)&&v.localService)||voices.find(v=>/^tr(?:[-_]|$)/i.test(v.lang));
 if(voices.length&&!voice)throw Error('Türkçe ses paketi bulunamadı.');
 if(token!==voiceEpoch||!isForeground())throw Error('İptal edildi.');
 const id=beginPlayback(token);
 try{await deadline(new Promise((resolve,reject)=>{const u=new U(reply);u.lang='tr-TR';if(voice)u.voice=voice;u.rate=.95;u.pitch=1.05;u.volume=1;u.onstart=()=>startPlayback(id,token);u.onend=()=>{endPlayback(id);resolve()};u.onerror=e=>{endPlayback(id);reject(Error(String(e.error||'Yedek ses hatası')))};synth.speak(u)}),Math.max(15000,reply.length*135),'Yedek ses motoru yanıt vermedi.');}
 finally{endPlayback(id)}
}
async function speakReply(reply,token){
 if(token!==voiceEpoch||!isForeground())return false;
 const output=++outputSerial;
 speaking=true;mouthSpeaking=false;playbackId=null;syncVoiceUI();voiceStatus('Ses hazırlanıyor…');voiceFault='';
 const active=()=>token===voiceEpoch&&output===outputSerial&&isForeground();
 try{try{await nativeSpeak(reply,token,output)}catch(e){if(!active())return false;try{await webSpeak(reply,token)}catch{throw e}}if(!active())return false;voiceFault='';voiceStatus('Konuşmaya hazır');return true}
 catch(e){if(active()){voiceFault=/Türkçe ses paketi/.test(String(e?.message))?'Türkçe ses paketi eksik. Türkçe ses ayarını aç.':'Ses çıkışı çalışmadı. Medya sesini ve Türkçe ses motorunu kontrol et.';voiceStatus(voiceFault);console.warn('WassGo voice:',e?.message||e)}return false}
 finally{if(token===voiceEpoch&&output===outputSerial){speaking=false;mouthSpeaking=false;playbackId=null;syncVoiceUI()}}
}
// One initial home greeting, including a home restored after process recreation.
 // The native opening overlay can last up to 4.2s; do not talk behind it.
let homeGreeting=null,homeGreetingTimer=null;
function cancelHomeGreeting(){
 if(homeGreetingTimer!==null)clearTimeout(homeGreetingTimer);
 homeGreetingTimer=null;homeGreeting=null;
}
function queueHomeGreeting(uid){
 cancelHomeGreeting();
 if(!uid||state.page!=='chat'||!data.greetOnOpen||data.quiet||greeted)return;
 homeGreeting={uid,notBefore:Math.max(performance.now()+850,4300)};
 flushHomeGreeting();
}
function flushHomeGreeting(){
 if(!homeGreeting)return;
 if(state.user?.uid!==homeGreeting.uid||state.page!=='chat'||!data.greetOnOpen||data.quiet||greeted){cancelHomeGreeting();return}
 if(!isForeground()||homeGreetingTimer!==null)return;
 homeGreetingTimer=setTimeout(()=>{
  homeGreetingTimer=null;
  if(!homeGreeting)return;
  if(state.user?.uid!==homeGreeting.uid||state.page!=='chat'||!data.greetOnOpen||data.quiet||greeted){cancelHomeGreeting();return}
  // If startup was interrupted before the greeting, wait for its first visible moment.
  if(!isForeground())return;
  cancelHomeGreeting(); // consume before speaking; warm resumes never replay it.
  void greetCat();
 },Math.max(0,homeGreeting.notBefore-performance.now()));
}
async function greetCat(force=false){
 if(v26Exit||callDemo||!isForeground()||data.quiet||!data.greetOnOpen&&!force||voiceSession||speaking||greetPending||!force&&greeted&&Date.now()-lastGreeting<60000)return;
 greetPending=true;const token=voiceEpoch;
 try{const ok=await speakReply('Merhaba! Ben buradayım. Bugün nasılsın?',token);if(ok){greeted=true;lastGreeting=Date.now()}}finally{greetPending=false}
}
async function testVoice(){
 stopVoice();data.quiet=false;save();render('assistant');
 const token=voiceEpoch;const reply='Merhaba! Sesimi duyuyor musun? Ben buradayım.';if($('lastReply'))$('lastReply').textContent=reply;
 const ok=await speakReply(reply,token);if(ok)voiceStatus('Ses testi tamamlandı. Duyamadıysan medya sesini yükselt.');
}
async function installVoice(){
 stopVoice();if(tts?.openInstall){try{await tts.openInstall();voiceStatus('Türkçe ses paketini kurup geri dön ve Sesini dene düğmesine bas.');return}catch{}}
 voiceStatus('Telefon ayarlarından Metin okuma / Metinden sese bölümünü aç; Türkçe ses motorunu seç ve medya sesini kontrol et.');
}

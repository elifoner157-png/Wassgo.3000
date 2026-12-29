'use strict';
const cap=window.Capacitor;
const auth=cap?.Plugins?.FirebaseAuthentication;
const db=cap?.Plugins?.FirebaseFirestore;
const speech=cap?.Plugins?.SpeechRecognition;const tts=cap?.Plugins?.TextToSpeech;let speechStopPending=Promise.resolve(),novaStopPending=Promise.resolve(),assistantMicLease=null;
function queueNovaStop(session){novaStopPending=novaStopPending.catch(()=>{}).then(()=>novaSpeech?.stop({session})).catch(()=>{});return novaStopPending}
async function startNovaCapture(args,lease){await speechStopPending;await novaStopPending;if(!WassGoMic.owns(lease)||!isForeground())throw Error("Dinleme oturumu kapandı.");return novaSpeech.start({...args,source:(args.source||data.voiceInputSource)==='recognition'?'recognition':'mic'})}
let voiceEpoch=0,voiceSession=false,micActive=false,speaking=false,mouthSpeaking=false,greeted=false;let voiceFault='',ttsStopPending=Promise.resolve(),greetPending=false,lastGreeting=0;

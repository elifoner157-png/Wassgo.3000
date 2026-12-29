'use strict';
const cap=window.Capacitor;
const auth=cap?.Plugins?.FirebaseAuthentication;
const db=cap?.Plugins?.FirebaseFirestore;
const speech=cap?.Plugins?.SpeechRecognition;const tts=cap?.Plugins?.TextToSpeech;let speechStopPending=Promise.resolve();let voiceEpoch=0,voiceSession=false,micActive=false,speaking=false,greeted=false;let voiceFault='',ttsStopPending=Promise.resolve(),greetPending=false,lastGreeting=0;

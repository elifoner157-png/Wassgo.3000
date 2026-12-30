'use strict';
// UI checkpoints are separate from the existing wg:<uid> data; no authentication
// tokens, OTPs, raw audio, message history or active call secrets are persisted.
const VIEW_PAGES = new Set(['chat','inbox','thread','profile','assistant','calls','status']);
const viewKey = uid => 'wg:view:v1:'+uid;
let appForeground=true, lifecyclePaused=false, resumeVoice=null, appLifecycleHandle=null;
let backgroundAt=0, animationPausedMs=0,lastCheckpoint=null,checkpointTimer=null;
function animationNow(){return Date.now()-animationPausedMs-(backgroundAt?Date.now()-backgroundAt:0)}
function isForeground(){return appForeground&&!document.hidden&&!lifecyclePaused}
function captureView(){
 if(!state.ready||!state.user?.uid||!VIEW_PAGES.has(state.page))return;
 const uid=state.user.uid;
 const saved={version:1,uid,page:state.page};
 if(state.page==='thread'&&state.active&&state.peer){
  saved.chat=state.active;saved.peer=state.peer;
  saved.draft=String($('msg')?.value||'').slice(0,2000);
  saved.scroll=$('messages')?.scrollTop||0;
 }
 if(state.page==='chat'&&centeredProfile?.source?.dataset?.sampleName&&!callDemo) saved.selected=centeredProfile.source.dataset.sampleName;
 if(state.page==='assistant') saved.voiceWasActive=!!(voiceSession||resumeVoice);
 try{const key=viewKey(uid),value=JSON.stringify(saved);if(lastCheckpoint?.key!==key||lastCheckpoint.value!==value){localStorage.setItem(key,value);lastCheckpoint={key,value}}}catch{}
}
function restoreView(uid){
 let saved;
 try{saved=JSON.parse(localStorage.getItem(viewKey(uid))||'null')}catch{}
 if(!saved||saved.version!==1||saved.uid!==uid||!VIEW_PAGES.has(saved.page))return false;
 if(saved.page==='thread'){
  const peer=saved.peer, valid=typeof peer==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(peer)&&peer!==uid;
  if(!valid||saved.chat!==[uid,peer].sort().join(':'))return false;
  openChat(saved.chat,peer,{draft:typeof saved.draft==='string'?saved.draft.slice(0,2000):'',scroll:Number.isFinite(saved.scroll)?Math.max(0,saved.scroll):null});
 }else{
  render(saved.page);
  if(saved.page==='chat'&&typeof saved.selected==='string'){
   const source=[...document.querySelectorAll('#sampleChats .star-bubble')].find(e=>e.dataset.sampleName===saved.selected);
   if(source)centerHomeProfile(source,saved.selected);
  }
  // After an OS process kill the user must explicitly restart capture.
  if(saved.page==='assistant'&&saved.voiceWasActive)voiceStatus('Önceki görüşmen hatırlandı. Devam etmek için dinlemeyi başlat.');
 }
 captureView();return true;
}
function forgetView(uid){if(lastCheckpoint?.key===viewKey(uid))lastCheckpoint=null;if(uid)try{localStorage.removeItem(viewKey(uid))}catch{}}
function syncLifecycle(){
 const nextPaused=!appForeground||document.hidden;
 if(nextPaused===lifecyclePaused)return;
 lifecyclePaused=nextPaused;
 if(nextPaused){
  backgroundAt=Date.now();
  resumeVoice=voiceSession&&state.page==='assistant'&&state.user?{uid:state.user.uid}:null;
  captureView();
  if(callDemo)stopCallSpeech(callDemo);
  if(typeof stopWhisperLab==='function')stopWhisperLab();
  if(typeof stopKeywordLab==='function')stopKeywordLab();
  stopMicDiagnostic();
  stopVoice('Görüşme beklemede.');
  window.WassGoMessageDemoLifecycle?.pause();
  return;
 }
 if(backgroundAt){animationPausedMs+=Date.now()-backgroundAt;backgroundAt=0}
 const previous=resumeVoice;resumeVoice=null;
 if(callDemo){if(!callDemo.recognizing&&!speaking)listenForCall(callDemo)}
 else if(previous&&state.user?.uid===previous.uid&&state.page==='assistant'&&!data.quiet){
  listen({resume:true}).catch(error);
 }
 window.WassGoMessageDemoLifecycle?.resume();
 // Only a not-yet-delivered cold-start greeting may run; never replay on warm resume.
 flushHomeGreeting();
 captureView();
}
function installLifecycle(){
 document.addEventListener('visibilitychange',syncLifecycle);
 document.addEventListener('input',e=>{if(e.target?.id==='msg')captureView()});
 document.addEventListener('focusin',e=>{if(e.target?.matches?.('input,select,textarea'))document.body.classList.add('keyboard')});
 document.addEventListener('focusout',()=>setTimeout(()=>{if(!document.activeElement?.matches?.('input,select,textarea'))document.body.classList.remove('keyboard')},150));
 window.addEventListener('pagehide',captureView);
 // Element scroll does not bubble; capture handles the current message pane.
 document.addEventListener('scroll',e=>{if(e.target?.id==='messages'){clearTimeout(checkpointTimer);checkpointTimer=setTimeout(captureView,180)}},true);
 new MutationObserver(()=>captureView()).observe(document.body,{attributes:true,attributeFilter:['data-page']});
 const app=cap?.Plugins?.App;
 if(app?.addListener){
  Promise.resolve(app.addListener('appStateChange',({isActive})=>{appForeground=!!isActive;syncLifecycle()})).then(h=>{appLifecycleHandle=h}).catch(()=>{});
 }
 syncLifecycle();
 setInterval(animatePet,42);
}

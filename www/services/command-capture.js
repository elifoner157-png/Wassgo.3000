'use strict';
// Command sessions share the same microphone arbiter as diagnostics and the assistant.
// The Android provider is opt-in; it may use a remote service and may play tones.
// Each start is one final-result window, never a background or simultaneous capture.
function commandEngine(){return data.voiceCommandEngine==='system'?'system':'local'}
function reliableCommandResult(event,engine){
 return engine==='system'?event?.engine==='system'&&event.final===true&&typeof event.text==='string'&&!!event.text.trim()&&!event.text.includes('[unk]'):WassGoCommandKit.reliableVoice(event);
}
function createCommandCapture(engine=commandEngine()){
 if(engine!=='system')return {
  engine:'local',available:!!novaSpeech?.start,
  addListener:(name,fn)=>novaSpeech.addListener(name,fn),
  start:(args,lease)=>startNovaCapture(args,lease),
  setMode:args=>novaSpeech.setMode(args),setArmed:args=>novaSpeech.setArmed(args),
  stop:({session})=>queueNovaStop(session)
 };
 return createAndroidCommandCapture({
  speech,owns:lease=>WassGoMic.owns(lease)&&isForeground(),
  waitStops:async()=>{await speechStopPending;await novaStopPending},
  stopNative:()=>{speechStopPending=speechStopPending.catch(()=>{}).then(()=>deadline(speech.stop(),2500,'Mikrofon durdurulamadı.')).catch(()=>{});return speechStopPending},
  bounded:(p,ms)=>deadline(p,ms,'Android dinleme zaman aşımı')
 });
}
function createAndroidCommandCapture({speech,owns,waitStops,stopNative,bounded}){
 const listeners=new Map();
 let session=null,lease=null,mode='call',armed=false,rev=0,pending=null,timer=null,expires=0,failures=0;
 function emit(name,event){for(const fn of [...(listeners.get(name)||[])])fn(event)}
 function active(r){return session!==null&&armed&&rev===r&&owns(lease)}
 function cancelWindow(){
  clearTimeout(timer);timer=null;
  const old=pending;pending=null;
  return old?stopNative():Promise.resolve();
 }
 function fail(r,message){
  if(!active(r))return;
  const id=session;armed=false;rev++;void cancelWindow();emit('voiceError',{session:id,message});
 }
 function schedule(r,ms){if(active(r)){clearTimeout(timer);timer=setTimeout(()=>{timer=null;void run(r)},ms)}}
 async function run(r){
  if(!active(r)||pending)return;
  if(Date.now()>=expires){fail(r,'Dinleme süresi doldu.');return}
  const attempt={};pending=attempt;let failed=false,timedOut=false,result;
  try{
   await waitStops();if(!active(r)||pending!==attempt)return;
   result=await bounded(speech.start({language:'tr-TR',maxResults:1,popup:false,partialResults:false}),20000);
  }catch(e){failed=true;timedOut=String(e?.message||e).includes('zaman aşımı')}
  finally{if(pending===attempt)pending=null}
  if(!active(r))return;
  if(timedOut){await stopNative();if(!active(r))return}
  const text=typeof result?.matches?.[0]==='string'?result.matches[0].trim().slice(0,2000):'';
  if(failed){failures++;if(failures>=8){fail(r,'Android ses tanıma yanıt vermedi.');return}}
  else failures=0;
  // Only the top FINAL result, never a partial result or alternative guess.
  if(text)emit('result',{session,mode,text,engine:'system',final:true});
  else emit('noMatch',{session,mode});
  schedule(r,failed?Math.min(1200,250*failures):200);
 }
 return {
  engine:'system',available:!!(speech?.start&&speech?.available&&speech?.stop),
  async addListener(name,fn){const set=listeners.get(name)||new Set();listeners.set(name,set);set.add(fn);return {remove:async()=>set.delete(fn)}},
  async start(args,token){
   if(session!==null)throw Error('Android oturumu zaten açık.');
   session=args.session;lease=token;mode=args.mode||'call';const r=++rev;
   await waitStops();if(session!==args.session||rev!==r||!owns(lease))throw Error('Dinleme iptal edildi.');
   const available=await speech.available();
   if(session!==args.session||rev!==r||!owns(lease))throw Error('Dinleme iptal edildi.');
   if(!available?.available)throw Error('Android ses motoru bulunamadı. Ayarlardan yerel motoru seçebilirsin.');
   if(args.armed)await this.setArmed({session:args.session,armed:true});
  },
  async setMode(args){if(args.session===session)mode=args.mode},
  async setArmed(args){
   if(args.session!==session)return;
   if(!args.armed){armed=false;rev++;return cancelWindow()}
   if(armed)return;
   armed=true;failures=0;expires=Date.now()+120000;const r=++rev;
   void run(r);
  },
  async stop(args){
   if(args.session!==session)return;
   armed=false;rev++;session=null;lease=null;return cancelWindow();
  }
 };
}

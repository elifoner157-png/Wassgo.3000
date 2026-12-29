const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../www/modules/voice.js'),'utf8');
const wait=()=>new Promise(r=>setImmediate(r));
function setup({native=true}={}){
 const listeners=new Set(),speakCalls=[],statuses=[];
 let foreground=true;
 const tts=native?{
  getSupportedLanguages:async()=>({languages:['tr-TR']}),
  addListener:async(name,fn)=>{assert.equal(name,'wassGoPlaybackStart');listeners.add(fn);return {remove:async()=>listeners.delete(fn)}},
  speak:o=>new Promise((resolve,reject)=>speakCalls.push({o,resolve,reject})),
  stop:async()=>{}
 }:null;
 let webUtterance;
 const window={speechSynthesis:{cancel(){},getVoices:()=>[],speak:u=>{webUtterance=u}},SpeechSynthesisUtterance:class{}};
 const ctx=vm.createContext({voiceEpoch:0,speaking:false,mouthSpeaking:false,voiceSession:false,micActive:false,voiceFault:'',ttsStopPending:Promise.resolve(),speechStopPending:Promise.resolve(),assistantMicLease:null,speech:null,WassGoMic:{release(){}},tts,window,
  data:{quiet:false},isForeground:()=>foreground,document:{querySelector:()=>null},$:id=>id==='voiceStatus'?{set textContent(v){statuses.push(v)}}:null,setTimeout,clearTimeout,console});
 vm.runInContext(source,ctx);
 const run=s=>vm.runInContext(s,ctx);
 return {ctx,run,speakCalls,statuses,emit:id=>listeners.forEach(fn=>fn({id})),web:()=>webUtterance,foreground:x=>{foreground=x}};
}
test('Native request preparation has no lip motion, matching playback event starts it, ending stops it',async()=>{
 const a=setup(),p=a.run("speakReply('selam',voiceEpoch)");await wait();
 assert.equal(a.speakCalls.length,1);assert.equal(a.ctx.speaking,true);assert.equal(a.ctx.mouthSpeaking,false);
 assert.equal(a.statuses.at(-1),'Ses hazırlanıyor…');
 const req=a.speakCalls[0];a.emit('old');assert.equal(a.ctx.mouthSpeaking,false);
 a.emit(req.o.wassGoSpeechId);assert.equal(a.ctx.mouthSpeaking,true);
 req.resolve();assert.equal(await p,true);assert.equal(a.ctx.mouthSpeaking,false);
 a.emit(req.o.wassGoSpeechId);assert.equal(a.ctx.mouthSpeaking,false);
});
test('Stop/cancel invalidates an old event even when a new request is preparing',async()=>{
 const a=setup(),p=a.run("speakReply('eski',voiceEpoch)");await wait();const old=a.speakCalls[0];a.emit(old.o.wassGoSpeechId);
 a.run('stopVoice()');assert.equal(a.ctx.mouthSpeaking,false);old.resolve();assert.equal(await p,false);
 const p2=a.run("speakReply('yeni',voiceEpoch)");await wait();const fresh=a.speakCalls[1];
 a.emit(old.o.wassGoSpeechId);assert.equal(a.ctx.mouthSpeaking,false);
 a.emit(fresh.o.wassGoSpeechId);assert.equal(a.ctx.mouthSpeaking,true);fresh.resolve();assert.equal(await p2,true);
});
test('Web fallback waits for actual utterance start; error and end do not leave mouth open',async()=>{
 const a=setup({native:false}),p=a.run("speakReply('selam',voiceEpoch)");await wait();const u=a.web();
 assert.ok(u);assert.equal(a.ctx.mouthSpeaking,false);u.onstart();assert.equal(a.ctx.mouthSpeaking,true);
 u.onend();assert.equal(await p,true);assert.equal(a.ctx.mouthSpeaking,false);
});

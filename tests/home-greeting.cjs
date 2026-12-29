const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function setup({page='chat',quiet=false,enabled=true,foreground=true,restored=true}={}){
 let time=0,id=0,spoken=0;const timers=new Map();
 const ctx=vm.createContext({
  state:{ready:false,user:null,page:'chat'},data:{quiet,greetOnOpen:enabled},greeted:false,callDemo:null,v26Exit:null,
  performance:{now:()=>time},isForeground:()=>foreground,
  setTimeout:(fn,delay)=>{timers.set(++id,{fn,at:time+delay});return id},clearTimeout:i=>timers.delete(i),
  resumeVoice:null,stopVoice:()=>{},forgetView:()=>{},loadData:()=>{},novaSpeech:null,
  restoreView:()=>{if(restored)ctx.state.page=page;return restored},render:p=>{ctx.state.page=p}
 });
 vm.runInContext(read('www/modules/voice.js'),ctx);
 vm.runInContext(read('www/modules/auth.js'),ctx);
 ctx.stopVoice=()=>{};ctx.greetCat=()=>{spoken++;ctx.greeted=true};
 const run=s=>vm.runInContext(s,ctx);
 const tick=ms=>{time+=ms;for(const [i,t] of [...timers])if(t.at<=time){timers.delete(i);t.fn()}};
 return {ctx,run,tick,spoken:()=>spoken,foreground:x=>{foreground=x},login:()=>run("switchUser({uid:'localtest01'})")};
}
test('Restored home gets one cold-start greeting after opening overlay; warm return never repeats',async()=>{
 const a=setup();await a.login();a.tick(4299);assert.equal(a.spoken(),0);a.tick(1);assert.equal(a.spoken(),1);
 a.run('flushHomeGreeting();flushHomeGreeting()');a.tick(5000);assert.equal(a.spoken(),1);
});
test('Fresh home gets same greeting; startup interrupted while hidden waits until visible',async()=>{
 const a=setup({restored:false});await a.login();a.foreground(false);a.tick(5000);assert.equal(a.spoken(),0);
 a.foreground(true);a.run('flushHomeGreeting()');a.tick(0);assert.equal(a.spoken(),1);
});
test('Quiet mode, disabled greeting, other restored pages, or changed accounts suppress startup greeting',async()=>{
 for(const o of [{quiet:true},{enabled:false},{page:'thread'},{page:'assistant'}]){
  const a=setup(o);await a.login();a.tick(5000);assert.equal(a.spoken(),0);
 }
 const a=setup();await a.login();a.ctx.state.user={uid:'other'};a.tick(5000);assert.equal(a.spoken(),0);
 const b=setup();await b.login();b.run('cancelHomeGreeting()');b.tick(5000);assert.equal(b.spoken(),0);
});

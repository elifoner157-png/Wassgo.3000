const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function setup(){
 const jobs=[],results=[],errors=[];let allowed=true,stops=0,seq=0;const timers=new Map();
 const ctx=vm.createContext({data:{voiceCommandEngine:'local'},Date,setTimeout:(f)=>{timers.set(++seq,f);return seq},clearTimeout:id=>timers.delete(id),isForeground:()=>true});
 vm.runInContext(read('www/core/commands.js')+'\n'+read('www/services/command-capture.js'),ctx);
 const make=vm.runInContext('createAndroidCommandCapture',ctx);
 const driver=make({speech:{available:async()=>({available:true}),stop:async()=>{},start:opts=>new Promise((resolve,reject)=>jobs.push({opts,resolve,reject}))},owns:()=>allowed,waitStops:async()=>{},stopNative:async()=>{stops++},bounded:p=>p});
 const tick=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
 const next=async()=>{const item=[...timers.entries()][0];if(item){timers.delete(item[0]);item[1]()}await tick()};
 return {driver,jobs,results,errors,tick,next,stops:()=>stops,allow:v=>allowed=v,run:s=>vm.runInContext(s,ctx)};
}
test('No Android capture before announcement completes; final result only, then rearm',async()=>{
 const x=setup();await x.driver.addListener('result',e=>x.results.push(e));
 await x.driver.start({session:1,armed:false},{});assert.equal(x.jobs.length,0);
 await x.driver.setArmed({session:1,armed:true});await x.tick();assert.equal(x.jobs.length,1);
 assert.equal(x.jobs[0].opts.partialResults,false);assert.equal(x.jobs[0].opts.maxResults,1);
 x.jobs[0].resolve({matches:['mesajı oku','aç']});await x.tick();
 assert.equal(x.results.length,1);assert.equal(x.results[0].text,'mesajı oku');assert.equal(x.results[0].final,true);
 await x.next();assert.equal(x.jobs.length,2);
 x.jobs[1].resolve({matches:['aç']});await x.tick();assert.equal(x.results[1].text,'aç');
 await x.driver.stop({session:1});await x.next();assert.equal(x.jobs.length,2);
});
test('Disarm cancels old result; new mode captures after TTS, stale results do not leak',async()=>{
 const x=setup();await x.driver.addListener('result',e=>x.results.push(e));
 await x.driver.start({session:2,mode:'message',armed:true},{});await x.tick();
 await x.driver.setArmed({session:2,armed:false});assert.equal(x.stops(),1);
 await x.driver.setMode({session:2,mode:'dictate'});await x.driver.setArmed({session:2,armed:true});await x.tick();
 x.jobs[0].resolve({matches:['gönder']});await x.tick();assert.equal(x.results.length,0);
 x.jobs[1].resolve({matches:['merhaba']});await x.tick();assert.equal(x.results[0].mode,'dictate');
 x.allow(false);await x.next();assert.equal(x.jobs.length,2);await x.driver.stop({session:2});
});
test('No-match retries, bounded repeated errors and no dispatch on loss of lease',async()=>{
 const x=setup();await x.driver.addListener('result',e=>x.results.push(e));await x.driver.addListener('voiceError',e=>x.errors.push(e));
 await x.driver.start({session:3,armed:true},{});await x.tick();
 x.jobs[0].resolve({matches:[]});await x.tick();await x.next();assert.equal(x.jobs.length,2);
 for(let i=1;i<=8;i++){x.jobs[i].reject(Error('No match'));await x.tick();await x.next()}
 assert.equal(x.errors.length,1);assert.equal(x.results.length,0);assert.equal(x.jobs.length,9);
 await x.driver.stop({session:3});
});
test('Exact scoped commands and local confidence remain strict',()=>{
 const x=setup();
 for(const t of ['tamam','anladım','mesajı oku','mesajı aç','aç bakalım','iç'])assert.equal(x.run('WassGoCommandKit.callDecision('+JSON.stringify(t)+')'),'');
 assert.equal(x.run("WassGoCommandKit.callDecision('Aç!')"),'accept');assert.equal(x.run("WassGoCommandKit.messageIntent('Oku')"),'read');
 assert.equal(x.run("reliableCommandResult({text:'aç',confidence:.6},'local')"),false);
 assert.equal(x.run("reliableCommandResult({text:'aç',engine:'system',final:false},'system')"),false);
 assert.equal(x.run("reliableCommandResult({text:'aç',engine:'system',final:true},'system')"),true);
});

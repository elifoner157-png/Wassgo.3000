const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('External classic script order and syntax',()=>{
 const html=read('www/index.html');
 assert.ok(html.length<5000);
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
 assert.equal(scripts[0],'hologram.js');assert.equal(scripts.at(-1),'core/bootstrap.js');
 assert.ok(scripts.indexOf('core/lifecycle.js')<scripts.indexOf('core/bootstrap.js'));
 assert.equal(new Set(scripts).size,scripts.length);
 const css=[...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)];
 assert.equal(css.length,9);for(const [,p] of css)assert.ok(read('www/'+p).length);
 for(const p of scripts)new vm.Script(read('www/'+p),{filename:p});
 // Compiling concatenated classic scripts also detects duplicate global lexical declarations.
 new vm.Script(scripts.map(p=>read('www/'+p)).join('\n;\n'));
});
test('Native identity and launch guard',()=>{
 assert.equal(JSON.parse(read('capacitor.config.json')).appId,'com.wassgo.mobile');
 assert.ok(read('branding/apply.py').includes('savedInstanceState == null'));
 assert.ok(read('branding/WassGoLaunch.java').includes('shownInProcess'));
 assert.match(read('branding/apply.py'),/g<1>44/);
 assert.equal(JSON.parse(read('google-services.json')).project_info.project_id,'wassgo-3000');
});
function setup(){
 const stored=new Map(),log=[],elements={msg:{value:'draft'},messages:{scrollTop:42}};
 const state={ready:true,user:{uid:'localtest01'},page:'thread',active:'localtest01:localtest02',peer:'localtest02'};
 const context=vm.createContext({state,document:{hidden:false,querySelectorAll:()=>[]},window:{},localStorage:{setItem:(k,v)=>stored.set(k,v),getItem:k=>stored.get(k)||null,removeItem:k=>stored.delete(k)},$:id=>elements[id],centeredProfile:null,callDemo:null,voiceSession:false,data:{quiet:false},speaking:false,
  stopMicDiagnostic:()=>{},flushHomeGreeting:()=>{},stopVoice:()=>{context.voiceSession=false;log.push('stop')},listen:o=>{log.push(['listen',o.resume]);context.voiceSession=true;return Promise.resolve()},error:()=>{},voiceStatus:()=>{},render:p=>{state.page=p;log.push(['render',p])},openChat:(id,peer,o)=>{state.page='thread';state.active=id;state.peer=peer;elements.msg.value=o.draft;log.push(['chat',id,peer,o.draft])}});
 vm.runInContext(read('www/core/lifecycle.js'),context);return {context,state,stored,log,elements,run:s=>vm.runInContext(s,context)};
}
test('Account-scoped checkpoint and process recreation with draft',()=>{
 const x=setup();x.run('captureView()');assert.ok(x.stored.has('wg:view:v1:localtest01'));
 x.elements.msg.value='';x.state.page='chat';assert.equal(x.run("restoreView('localtest01')"),true);
 assert.equal(x.state.page,'thread');assert.equal(x.elements.msg.value,'draft');
 assert.equal(x.run("restoreView('anotheruser')"),false);
 x.stored.set('wg:view:v1:localtest01',JSON.stringify({version:1,uid:'localtest01',page:'thread',chat:'invalid',peer:'localtest02'}));
 assert.equal(x.run("restoreView('localtest01')"),false);
});
test('Duplicate lifecycle pause/resume does not render or restart voice twice',()=>{
 const x=setup();x.state.page='assistant';x.context.voiceSession=true;
 x.run('appForeground=false;syncLifecycle();syncLifecycle()');
 assert.deepEqual(x.log,['stop']);
 x.run('appForeground=true;syncLifecycle();syncLifecycle()');
 assert.deepEqual(x.log,['stop',['listen',true]]);
 assert.equal(x.state.page,'assistant');
});
test('No automatic audio on process restoration or quiet mode',()=>{
 const x=setup();x.state.page='assistant';x.context.voiceSession=true;x.run('captureView()');x.context.voiceSession=false;
 x.run("restoreView('localtest01')");assert.ok(!x.log.some(a=>Array.isArray(a)&&a[0]==='listen'));
 x.context.voiceSession=true;x.run('appForeground=false;syncLifecycle()');x.context.data.quiet=true;
 x.run('appForeground=true;syncLifecycle()');assert.ok(!x.log.some(a=>Array.isArray(a)&&a[0]==='listen'));
});

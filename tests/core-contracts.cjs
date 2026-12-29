const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function load(files,globals={}){
 const ctx=vm.createContext({isForeground:()=>true,...globals});
 for(const file of files)vm.runInContext(read(file),ctx,{filename:file});
 return {ctx,run:src=>vm.runInContext(src,ctx)};
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('Commands are scoped, ignore stale/unknown sources and inactive screens',()=>{
 const x=load(['www/core/commands.js']);
 const kit=x.run('WassGoCommandKit');let foreground=true,enabled=true,output=[];
 const router=kit.createRouter({foreground:()=>foreground});
 const off=router.register('call-demo',x=>output.push(x),()=>enabled);
 assert.equal(router.dispatch('message-demo','aç','voice').handled,false);
 assert.equal(router.dispatch('call-demo','aç','unknown').handled,false);
 assert.equal(router.dispatch('call-demo','  ','voice').handled,false);
 assert.equal(router.dispatch('call-demo','aç','voice').handled,true);
 foreground=false;assert.equal(router.dispatch('call-demo','aç').handled,false);
 foreground=true;enabled=false;assert.equal(router.dispatch('call-demo','aç').handled,false);
 enabled=true;off();assert.equal(router.dispatch('call-demo','aç').handled,false);
 assert.deepEqual(output,['aç']);
});
test('Old cleanup cannot detach replacement; message and call intents stay separate',()=>{
 const x=load(['www/core/commands.js']);const k=x.run('WassGoCommandKit');
 const r=k.createRouter();let off=r.register('demo',()=>1);r.register('demo',()=>2);off();
 assert.equal(r.dispatch('demo','aç').value,2);
 assert.equal(k.callDecision('Nova aramayı aç'),'accept');
 assert.equal(k.callDecision('Nova reddet'),'reject');
 assert.equal(k.callDecision('mesajı oku'),'');
 assert.equal(k.messageIntent('Nova mesajı aç!'),'open');
 assert.equal(k.messageIntent('evet gönder'),'confirm');
 assert.equal(k.messageIntent('aramayı aç'),'');
});
test('Ordinary talk, cross-scope phrases and uncertain voice results cannot become call actions',()=>{
 const k=load(['www/core/commands.js']).run('WassGoCommandKit');
 for(const text of ['mesajı oku','mesajı aç','tamam','anladım','tamam anladım','mesajı kapat','sana sonra cevapla dedim','aramayı açma dedim','hayır','istemiyorum'])assert.equal(k.callDecision(text),'',text);
 assert.equal(k.callDecision('Nova aramayı aç!'),'accept');
 assert.equal(k.callDecision('aramayı reddet'),'reject');
 assert.equal(k.callDecision('ARAMAYI KAPAT'),'reject');
 assert.equal(k.callDecision('aç'),'accept');
 assert.equal(k.messageIntent('aramayı aç'),'');
 assert.equal(k.reliableVoice({text:'aç',confidence:.92}),false);
 assert.equal(k.reliableVoice({text:'aç',confidence:.95}),true);
 assert.equal(k.reliableVoice({text:'aramayı aç',confidence:.79}),false);
 assert.equal(k.reliableVoice({text:'aramayı aç',confidence:.85}),true);
 assert.equal(k.reliableVoice({text:'aramayı aç'}),false);
 assert.equal(k.reliableVoice({text:'[unk] aç',confidence:1}),false);
});
test('Microphone is exclusive, foreground-only and stale release cannot revoke newer lease',()=>{
 const x=load(['www/core/microphone.js']);const k=x.run('WassGoMicrophoneKit');let fg=true;
 const a=k.createArbiter({foreground:()=>fg});
 const first=a.claim('assistant');assert.ok(first);assert.equal(a.claim('call-demo'),null);
 assert.equal(a.release(first),true);
 const second=a.claim('message-demo');assert.ok(second);assert.equal(a.release(first),false);assert.equal(a.owns(second),true);
 a.release(second);fg=false;assert.equal(a.claim('assistant'),null);fg=true;assert.equal(a.claim('unknown'),null);
});
const uid='localtest01',peer='localtest02',id=uid+':'+peer;
test('Chat contract rejects forged paths/members/senders and invalid text, preserves V30 schema',()=>{
 const x=load(['www/services/chat-contract.js']);const c=x.run('WassGoChatContract');
 assert.deepEqual(plain(c.pair(uid,peer)),{id,members:[uid,peer]});
 assert.equal(c.fromId(uid,'foo/'+id),null);assert.equal(c.fromId('localtest03',id),null);
 assert.equal(c.conversation(uid,id,[uid,peer,'localtest03']),null);
 assert.equal(c.message(uid,id,{senderId:'localtest03',text:'forged'}),null);
 assert.throws(()=>c.textPayload(uid,id,' '.repeat(2001)));
 assert.deepEqual(plain(c.textPayload(uid,id,' selam ',100)),{reference:'chats/'+id+'/messages',data:{senderId:uid,text:'selam',createdAt:100}});
});
function adapterSetup(){
 const callbacks=[],removes=[],writes=[];let user=uid;
 let bridge={addCollectionSnapshotListener:async(o,fn)=>{callbacks.push(fn);return {callbackId:'id'+callbacks.length}},removeSnapshotListener:async o=>{removes.push(o.callbackId)},addDocument:async o=>{writes.push(o)},setDocument:async o=>{writes.push(o)},getCollection:async()=>({snapshots:[{data:{senderId:peer,text:'hi'}}]})};
 const x=load(['www/services/chat-contract.js','www/services/firestore.js'],{db:null});
 const adapter=x.run('createFirestoreAdapter')(bridge,()=>user);
 return {adapter,callbacks,removes,writes,bridge,user:u=>{user=u}};
}
const options={reference:'chats/'+id+'/messages',queryConstraints:[]};
test('Same-screen replacement and old account events cannot paint new screen',async()=>{
 const a=adapterSetup();let events=[];
 await a.adapter.subscribe(options,v=>events.push(v),e=>{throw e});
 await a.adapter.subscribe(options,v=>events.push(v),e=>{throw e});
 a.callbacks[0]({snapshots:[1]});a.callbacks[1]({snapshots:[2]});
 assert.deepEqual(events,[[2]]);
 a.user('localtest03');a.callbacks[1]({snapshots:[3]});assert.deepEqual(events,[[2]]);
 await a.adapter.stop();assert.deepEqual(a.removes,['id1','id2']);
 assert.throws(()=>a.adapter.sendText(id,'x'));
});
test('Delayed subscription is removed and cannot leak events after teardown',async()=>{
 const a=adapterSetup();let cb,finish,events=0;
 a.bridge.addCollectionSnapshotListener=(o,f)=>{cb=f;return new Promise(resolve=>finish=resolve)};
 const pending=a.adapter.subscribe(options,()=>events++,()=>{});
 await a.adapter.stop();cb({snapshots:[1]});finish({callbackId:'late'});await pending;
 assert.equal(events,0);assert.deepEqual(a.removes,['late']);
});
test('Valid send/create uses existing database paths; invalid account query never reaches bridge',async()=>{
 const a=adapterSetup();
 await assert.rejects(a.adapter.subscribe({reference:'chats',queryConstraints:[]},()=>{},()=>{}));
 await a.adapter.createChat(peer);await a.adapter.sendText(id,'mesaj');
 assert.equal(a.writes[0].reference,'chats/'+id);
 assert.equal(a.writes[1].reference,'chats/'+id+'/messages');assert.equal(a.writes[1].data.senderId,uid);
 assert.equal((await a.adapter.lastMessage(id)).text,'hi');
 assert.equal(a.callbacks.length,0);
});

'use strict';
function docId(s){return s?.id||s?.reference?.id||String(s?.path||s?.reference?.path||'').split('/').pop()}
function snapshots(event){return Array.isArray(event?.snapshots)?event.snapshots:[]}
// Subscription adapter is injected with a bridge and account getter. Old events,
// even those delivered during delayed registration or removal, are discarded.
function createFirestoreAdapter(bridge,getUid){
 let generation=0,listener=null;
 const remove=id=>id?Promise.resolve().then(()=>bridge.removeSnapshotListener({callbackId:id})).catch(()=>{}):Promise.resolve();
 const stop=()=>{generation++;const id=listener;listener=null;return remove(id)};
 function requireChat(uid,id){const p=WassGoChatContract.fromId(uid,id);if(!p)throw Error('Geçersiz sohbet.');return p}
 function authUid(){const uid=getUid();if(!WassGoChatContract.uidOK(uid))throw Error('Oturum açman gerekiyor.');return uid}
 async function subscribe(options,handle,onError){
  stop();const uid=authUid(),stamp=generation,ref=options.reference;
  if(ref==='chats'){
   const q=options.compositeFilter?.queryConstraints;
   if(!Array.isArray(q)||!q.some(x=>x.type==='where'&&x.fieldPath==='members'&&x.opStr==='array-contains'&&x.value===uid))throw Error('Geçersiz sohbet sorgusu.');
  }else{
   const m=/^chats\/([^/]+)\/messages$/.exec(ref||'');if(!m)throw Error('Geçersiz veri yolu.');requireChat(uid,m[1]);
  }
  const current=()=>stamp===generation&&getUid()===uid;
  try{
   const result=await bridge.addCollectionSnapshotListener(options,(event,err)=>{if(!current())return;if(err){onError(err);return}if(event)handle(snapshots(event))});
   const id=typeof result==='string'?result:result?.callbackId;
   if(!current()){await remove(id);return}listener=id;
  }catch(e){if(current())onError(e)}
 }
 async function createChat(peer){
  const uid=authUid(),p=WassGoChatContract.pair(uid,peer);if(!p)throw Error('Geçersiz kişi kodu.');
  const reference='chats/'+p.id;
  try{await bridge.setDocument({reference,data:{members:p.members}})}catch(e){
   const {snapshot}=await bridge.getDocument({reference});
   if(!WassGoChatContract.conversation(uid,p.id,snapshot?.data?.members))throw e;
  }
  if(getUid()!==uid)throw Error('Oturum değişti.');
  return p.id;
 }
 async function lastMessage(id){
  const uid=authUid();requireChat(uid,id);
  if(typeof bridge.getCollection!=='function')return null;
  const result=await bridge.getCollection({reference:'chats/'+id+'/messages',queryConstraints:[{type:'orderBy',fieldPath:'createdAt',directionStr:'desc'},{type:'limit',limit:1}]});
  return getUid()===uid?WassGoChatContract.message(uid,id,result?.snapshots?.[0]?.data):null;
 }
 function sendText(id,text){const uid=authUid();return bridge.addDocument(WassGoChatContract.textPayload(uid,id,text))}
 return Object.freeze({subscribe,stop,createChat,lastMessage,sendText});
}
const WassGoFirestore=db?createFirestoreAdapter(db,()=>state.user?.uid):null;
async function watch(options,handle){
 if(!WassGoFirestore)return;
 const stamp=state.epoch;
 try{await WassGoFirestore.subscribe(options,docs=>{if(stamp===state.epoch)handle(docs)},e=>{if(stamp===state.epoch)error(e)})}catch(e){if(stamp===state.epoch)error(e)}
}

'use strict';
// Shared client-side contract for the existing bilateral Firestore schema.
// This is defense-in-depth only: Firebase backend security rules are authoritative.
const WassGoChatContract=(()=>{
 const uidOK=uid=>typeof uid==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(uid);
 function pair(uid,peer){
  if(!uidOK(uid)||!uidOK(peer)||uid===peer)return null;
  const members=[uid,peer].sort();return {id:members.join(':'),members};
 }
 function fromId(uid,id){
  if(typeof id!=='string')return null;
  const members=id.split(':');if(members.length!==2||!members.includes(uid))return null;
  const peer=members.find(x=>x!==uid),p=pair(uid,peer);
  return p&&p.id===id?{...p,peer}:null;
 }
 function conversation(uid,id,members){
  const p=fromId(uid,id);
  return p&&Array.isArray(members)&&members.length===2&&p.members.every(x=>members.includes(x))?p:null;
 }
 function textPayload(uid,id,text,now=Date.now()){
  if(!fromId(uid,id)||typeof text!=='string'||!text.trim()||text.length>2000||!Number.isFinite(now))throw Error('Geçersiz sohbet veya mesaj.');
  return {reference:'chats/'+id+'/messages',data:{senderId:uid,text:text.trim(),createdAt:now}};
 }
 function message(uid,id,m){
  const p=fromId(uid,id);
  return p&&m&&p.members.includes(m.senderId)&&typeof m.text==='string'&&m.text.length<=2000?m:null;
 }
 return Object.freeze({uidOK,pair,fromId,conversation,textPayload,message});
})();

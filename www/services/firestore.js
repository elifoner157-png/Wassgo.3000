'use strict';
function docId(s){return s?.id||s?.reference?.id||String(s?.path||s?.reference?.path||'').split('/').pop()}
function snapshots(event){return Array.isArray(event?.snapshots)?event.snapshots:[]}
async function watch(options,handle){
 const stamp=state.epoch;
 try{const result=await db.addCollectionSnapshotListener(options,(event,err)=>{if(stamp!==state.epoch)return;if(err){error(err);return}if(event)handle(snapshots(event))});
 const id=typeof result==='string'?result:result?.callbackId;if(stamp!==state.epoch){if(id)await db.removeSnapshotListener({callbackId:id});return}state.listener=id;
 }catch(e){if(stamp===state.epoch)error(e)}
}


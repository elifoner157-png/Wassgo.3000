'use strict';
// Test-only bounded audio. No transcript/audio logging or storage.
const WAV_BYTES=44+38400*2;
function parseAudio(value){
 if(typeof value!=='string'||value.length!==4*Math.ceil(WAV_BYTES/3)||! /^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
 const b=Buffer.from(value,'base64');
 if(b.length!==WAV_BYTES||b.toString('base64')!==value||
 b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||
 b.toString('ascii',8,16)!=='WAVEfmt '||b.readUInt32LE(16)!==16||
 b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==16000||
 b.readUInt32LE(28)!==32000||b.readUInt16LE(32)!==2||b.readUInt16LE(34)!==16||
 b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44)return null;
 return b;
}
function permitted(uid,allowed){return typeof uid==='string'&&uid.length>0&&typeof allowed==='string'&&allowed.split(',').map(s=>s.trim()).filter(Boolean).includes(uid);}
async function transcribe(wav,key,fetcher=fetch){
 const form=new FormData();
 form.set('model','gpt-transcribe');
 form.set('file',new Blob([wav],{type:'audio/wav'}),'sample.wav');
 const response=await fetcher('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body:form,signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('provider');
 const payload=await response.json();
 if(typeof payload.text!=='string')throw Error('format');
 return payload.text.trim().slice(0,500);
}
module.exports={WAV_BYTES,parseAudio,permitted,transcribe};

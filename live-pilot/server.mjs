import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { WebSocket, WebSocketServer } from 'ws';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { config, authorize, acceptAudio, startEvent, LIMIT_MS } from './policy.mjs';

const cfg = config(process.env);
const db = cfg.enabled ? getFirestore(initializeApp()) : null;
const routes = {'/':['index.html','text/html; charset=utf-8'], '/app.js':['app.js','text/javascript'], '/capture.js':['capture.js','text/javascript']};
const server = http.createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Permissions-Policy','microphone=(self), camera=()');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method !== 'GET') {res.writeHead(405);return res.end();}
  if(req.url === '/status') {res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({enabled:cfg.enabled}));}
  const route = routes[req.url];
  if(!route){res.writeHead(404);return res.end();}
  try {const content=await readFile(new URL('./public/'+route[0],import.meta.url));res.setHeader('Content-Type',route[1]);res.end(content);}
  catch {res.writeHead(500);res.end();}
});
const wss = new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{
  if(!cfg.enabled || req.url !== '/pilot' || req.headers.origin !== cfg.origin){
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');socket.destroy();return;
  }
  wss.handleUpgrade(req,socket,head,client=>wss.emit('connection',client));
});
let busy = false;
async function reserve(){
  const ref=db.collection('_novaLivePilot').doc(cfg.pilotId);
  return db.runTransaction(async tx=>{
    if((await tx.get(ref)).exists) return false;
    tx.create(ref,{reservedAt:FieldValue.serverTimestamp(),maxMs:LIMIT_MS});
    return true;
  });
}
wss.on('connection', client=>{
  let phase='auth', upstream=null, deadline=null, acquired=false, started=0, bytes=0;
  const authTimer=setTimeout(()=>finish('Erişim süresi doldu.'),5000);
  const send=(value)=>{if(client.readyState===WebSocket.OPEN) client.send(JSON.stringify(value));};
  function finish(reason){
    if(phase==='closed') return;
    phase='closed';clearTimeout(authTimer);clearTimeout(deadline);
    if(upstream){
      if(upstream.readyState===WebSocket.OPEN){
        upstream.send(JSON.stringify({type:'session.close'}));
        const killer=setTimeout(()=>upstream.terminate(),500);killer.unref();
      }else upstream.terminate();
    }
    if(acquired){busy=false;acquired=false;}
    send({type:'end',reason});
    client.close();
  }
  client.on('error',()=>finish('Bağlantı hatası.'));
  client.on('close',()=>finish('Bağlantı kapandı.'));
  client.on('message',async (data,binary)=>{
    if(phase==='auth'){
      if(binary) return finish('Geçersiz erişim.');
      let auth;try{auth=JSON.parse(data.toString());}catch{return finish('Geçersiz erişim.');}
      if(auth.type!=='auth'||auth.consent!==true||!authorize(cfg.token,auth.token)) return finish('Erişim reddedildi.');
      if(busy) return finish('Başka test açık.');
      busy=true;acquired=true;phase='reserve';
      try {
        const approved=await reserve();
        if(phase==='closed') return;
        if(!approved) return finish('Bu deneme hakkı kullanılmış.');
        clearTimeout(authTimer);
        phase='connecting';started=performance.now();
        deadline=setTimeout(()=>finish('120 saniyelik test bitti.'),LIMIT_MS);
        upstream=new WebSocket('wss://api.openai.com/v1/live/sessions',{
          headers:{Authorization:'Bearer '+cfg.apiKey},handshakeTimeout:10000,maxPayload:1024*1024,perMessageDeflate:false});
        upstream.on('open',()=>{if(phase==='connecting') upstream.send(JSON.stringify(startEvent()));});
        upstream.on('error',()=>finish('Model bağlantısı kurulamadı.'));
        upstream.on('close',()=>finish('Model bağlantısı kapandı.'));
        upstream.on('message',raw=>{
          if(phase==='closed') return;
          let msg;try{msg=JSON.parse(raw.toString());}catch{return finish('Model protokol hatası.');}
          if(msg.type==='session.started'&&phase==='connecting'){phase='ready';send({type:'ready',remainingMs:Math.max(0,LIMIT_MS-(performance.now()-started))});}
          else if(msg.type==='session.closed'||msg.type==='error') finish('Model oturumu sona erdi.');
          else if(msg.type?.startsWith('session.delegation.')) finish('Ek görev engellendi.');
          else if(phase==='ready'&&['session.input_transcript.delta','session.output_transcript.delta','session.output_audio.delta'].includes(msg.type)&&typeof msg.delta==='string'){
            if(client.bufferedAmount>256*1024) return finish('Ağ çok yavaş.');
            send({type:msg.type,delta:msg.delta});
          }
        });
      }catch{finish('Deneme hakkı doğrulanamadı.');}
      return;
    }
    if(!binary){
      let message;try{message=JSON.parse(data.toString());}catch{return finish('Geçersiz veri.');}
      if(message.type==='stop') return finish('Test durduruldu.');
      return finish('İzin verilmeyen istek.');
    }
    if(phase!=='ready'||!acceptAudio(bytes,data.length,performance.now()-started)) return finish('Ses sınırı veya protokol hatası.');
    if(upstream.readyState!==WebSocket.OPEN||upstream.bufferedAmount>256*1024) return finish('Ağ çok yavaş.');
    bytes+=data.length;
    upstream.send(JSON.stringify({type:'session.input_audio.append',audio:data.toString('base64')}));
  });
});
server.listen(Number(process.env.PORT||8080),'0.0.0.0');

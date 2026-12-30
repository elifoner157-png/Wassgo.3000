const $=id=>document.getElementById(id);
let enabled=false, running=false, ready=false, ctx, stream, socket, worklet, next=0, timer, generation=0;
const status=s=>$('status').textContent=s;
function buttons(){
  $('start').disabled=!enabled||running||!$('consent').checked||$('token').value.length<32;
  $('stop').disabled=!running;
}
async function stop(reason){
  generation++;ready=false;running=false;enabled=false;
  clearInterval(timer);timer=null;
  const s=socket;socket=null;
  if(s?.readyState===WebSocket.OPEN)s.send(JSON.stringify({type:'stop'}));
  s?.close();worklet?.disconnect();worklet=null;
  stream?.getTracks().forEach(t=>t.stop());stream=null;
  const a=ctx;ctx=null;if(a&&a.state!=='closed')await a.close().catch(()=>{});
  status(reason);buttons();
}
function play(data){
  if(!ctx||!ready)return;
  const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
  if(raw.length%2)return;
  if(next-ctx.currentTime>2){void stop('Ses gecikmesi fazla.');return;}
  const view=new DataView(raw.buffer), audio=ctx.createBuffer(1,raw.length/2,24000),samples=audio.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(i*2,true)/32768;
  const source=ctx.createBufferSource();source.buffer=audio;source.connect(ctx.destination);
  next=Math.max(next,ctx.currentTime+0.03);source.start(next);next+=audio.duration;
}
async function start(){
  if($('start').disabled)return;
  running=true;buttons();const own=++generation;
  const token=$('token').value;$('token').value='';
  try{
    status('Mikrofon hazırlanıyor…');
    ctx=new AudioContext({sampleRate:24000});await ctx.resume();
    if(ctx.sampleRate!==24000)throw Error('24 kHz ses desteği gerekli.');
    await ctx.audioWorklet.addModule('/capture.js');
    if(generation!==own)return;
    const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
    if(generation!==own){media.getTracks().forEach(t=>t.stop());return;}
    stream=media;
    worklet=new AudioWorkletNode(ctx,'capture');
    ctx.createMediaStreamSource(stream).connect(worklet);
    const mute=ctx.createGain();mute.gain.value=0;worklet.connect(mute).connect(ctx.destination);
    worklet.port.onmessage=e=>{if(ready&&socket?.readyState===WebSocket.OPEN){
      if(socket.bufferedAmount>32*1024){void stop('Ağ çok yavaş.');return;}
      socket.send(e.data);
    }};
    socket=new WebSocket('wss://'+location.host+'/pilot');
    const s=socket;
    s.onopen=()=>{if(generation===own)s.send(JSON.stringify({type:'auth',token,consent:true}));};
    s.onerror=()=>{if(generation===own)void stop('Bağlantı kurulamadı.');};
    s.onclose=()=>{if(generation===own)void stop('Bağlantı sona erdi.');};
    s.onmessage=e=>{
      if(generation!==own)return;
      try{
        const msg=JSON.parse(e.data);
        if(msg.type==='ready'){
          ready=true;next=0;status('Dinleniyor…');$('heard').textContent='';$('reply').textContent='';
          const end=performance.now()+Math.min(120000,msg.remainingMs);
          timer=setInterval(()=>{const n=Math.max(0,Math.ceil((end-performance.now())/1000));$('clock').textContent=n+' saniye kaldı';if(!n)void stop('Test süresi doldu.');},200);
        }else if(msg.type==='end')void stop(msg.reason);
        else if(ready&&msg.type==='session.output_audio.delta')play(msg.delta);
        else if(ready&&msg.type==='session.input_transcript.delta')$('heard').textContent=($('heard').textContent+msg.delta).slice(-12000);
        else if(ready&&msg.type==='session.output_transcript.delta')$('reply').textContent=($('reply').textContent+msg.delta).slice(-12000);
      }catch{void stop('Ses protokolü hatası.');}
    };
    status('Test hakkı doğrulanıyor…');
  }catch{if(generation===own)void stop('Mikrofon, izin veya ses biçimi desteklenmiyor.');}
}
$('start').onclick=start;$('stop').onclick=()=>stop('Test durduruldu.');
$('token').oninput=buttons;$('consent').onchange=buttons;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)void stop('Arka plana geçildi; test durduruldu.');});
window.addEventListener('pagehide',()=>{if(running)void stop('Sayfa kapatıldı.');});
try{enabled=(await (await fetch('/status',{cache:'no-store'})).json()).enabled;status(enabled?'Test bağlantısı hazır.':'Ücretli bağlantı kapalı.');}catch{status('Sunucu erişilemiyor.');}
buttons();

'use strict';
const E=WhisperPilot,$=id=>document.getElementById(id),labels={ac:'Aç',kapat:'Kapat',tamam:'Tamam',other:'Diğer ses',silence:'Sessizlik'};
let model=new E.Model(),noise=null,cal=[],mode='idle',sample=[],target=null,delay=0,segmenter=null,stats={},log=[],continuousCount=0,listenFrames=0,active=false,ended=false,totalFrames=0;
const status=t=>$('status').textContent=t;
function reset(){model=new E.Model();noise=null;cal=[];sample=[];segmenter=null;stats={};log=[];continuousCount=listenFrames=totalFrames=0;target=null;delay=0;mode='idle';active=false;$('level').value=-96;$('db').textContent='—';$('result').textContent='—';$('detail').textContent='—';$('score').textContent='Yeni örnek: 0';$('stats').textContent='';$('log').replaceChildren();sync();}
function sync(){
 $('start').disabled=active||mode==='starting';$('end').disabled=!active&&mode!=='starting';$('train').hidden=!noise;$('test').hidden=!model.ready();
 document.querySelectorAll('[data-label]').forEach(b=>{const l=b.dataset.label,max=l==='other'?E.NEG:E.REQUIRED;b.textContent=labels[l]+' ('+model.count(l)+'/'+max+')';b.disabled=mode!=='ready'||model.count(l)>=max});
 document.querySelectorAll('[data-test]').forEach(b=>b.disabled=mode!=='ready');
 $('continuous').disabled=mode!=='ready';$('pause').hidden=mode!=='continuous';
 $('enrollment').textContent=model.ready()?'Öğretim tamamlandı. Yeni örneklerle test et.':'Diğer ses dahil tüm grupları öğret.';
}
function close(reason){ended=true;try{window.NativeMic?.stop();}catch{}reset();status(reason);}
$('start').onclick=()=>{reset();ended=false;mode='starting';sync();status('Mikrofon izni bekleniyor…');if(window.NativeMic)NativeMic.start();else close('Bu test Android APK içinde çalışır.');};
$('end').onclick=()=>close('Test bitti; örnekler silindi.');
window.pilotStarted=source=>{if(ended||mode!=='starting')return;active=true;mode='cal';status('1,6 saniye sessiz dur. Ortam sesi ölçülüyor.');$('db').textContent=source;sync();};
window.pilotFailed=reason=>close(reason);
window.pilotStopped=()=>{if(active||mode==='starting'){ended=true;reset();status('Mikrofon kapandı; örnekler silindi.');}};
function capture(l,kind){if(mode!=='ready')return;target=l;mode=kind;sample=[];delay=8;sync();status('Bir an bekle…');}
document.querySelectorAll('[data-label]').forEach(b=>b.onclick=()=>capture(b.dataset.label,'train'));
document.querySelectorAll('[data-test]').forEach(b=>b.onclick=()=>capture(b.dataset.test,'test'));
$('continuous').onclick=()=>{if(mode!=='ready')return;segmenter=new E.Segmenter(noise);mode='continuous';continuousCount=listenFrames=0;sync();status('Kesintisiz dinleniyor. Önce sessiz kal, sonra sözcükleri söyle.');$('result').textContent='Dinleniyor…';$('detail').textContent='';};
$('pause').onclick=()=>{mode='ready';segmenter=null;sync();status('Dinleme durdu. Öğretilen örnekler korunuyor.');$('result').textContent='Duraklatıldı';};
function show(p,expected){
 const hit=p.label||null;$('result').textContent=hit?labels[hit]:'Komut yok';$('detail').textContent=p.reason+(Number.isFinite(p.distance)?' · Uzaklık '+p.distance.toFixed(2)+' / sınır '+p.limit.toFixed(2):'');
 if(expected){
  const positive=E.LABELS.includes(expected),correct=positive?hit===expected:!hit;
  const v=stats[expected]??={ok:0,total:0,wrong:0};v.total++;v.ok+=Number(correct);v.wrong+=Number(!correct);
  log.unshift(labels[expected]+' → '+(hit?labels[hit]:'Komut yok')+(correct?' ✓':' · Hatalı'));
 }else if(hit){continuousCount++;log.unshift('Kesintisiz → '+labels[hit]);}
 if(log.length>20)log.pop();$('log').replaceChildren(...log.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));
 $('score').textContent='Yeni örnekler: '+Object.values(stats).reduce((a,b)=>a+b.ok,0)+'/'+Object.values(stats).reduce((a,b)=>a+b.total,0)+' doğru';
 $('stats').textContent=Object.entries(stats).map(([l,v])=>labels[l]+': '+v.ok+'/'+v.total).join(' · ');
}
window.pilotFrame=base64=>{
 if(!active||ended)return;
 let bytes;try{bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));}catch{return close('Ses verisi okunamadı.');}
 if(bytes.length!==E.SIZE*2)return close('Ses biçimi hatası.');
 const v=new DataView(bytes.buffer),pcm=Int16Array.from({length:E.SIZE},(_,i)=>v.getInt16(i*2,true)),f=E.spectrum(pcm);
 if(++totalFrames>=15000)return close('10 dakikalık sınır doldu; örnekler silindi.');
 $('level').value=f.db;if(totalFrames%5===0)$('db').textContent=f.db.toFixed(1)+' dBFS'+(noise?' · Bant farkı '+E.evidence(f,noise).toFixed(1)+' dB':'');
 if(mode==='cal'){cal.push(f);if(cal.length===40){noise=E.noiseProfile(cal);cal=[];mode='ready';sync();status('Hazır. Aç, Kapat, Tamam ve diğer sesleri öğret.');}return;}
 if(mode==='train'||mode==='test'){if(delay>0){if(--delay===0)status(target==='silence'?'Şimdi sessiz kal…':'Şimdi söyle: '+labels[target]+(target==='other'?' (komut olmayan söz)':''));return;}sample.push(f);if(sample.length<55)return;
  if(mode==='train'){const ok=model.add(target,sample,noise);status(ok?'Örnek kabul edildi.':'Yeterli ses örüntüsü yok. Tekrar dene.');}else{const p=model.predict(sample,noise);show(p,target);status('Yeni örnek tamamlandı.');}
  sample=[];target=null;mode='ready';sync();return;
 }
 if(mode==='continuous'){listenFrames++;const r=segmenter.push(f);if(r){if(r.frames)show(model.predict(r.frames,noise),null);else show({label:null,reason:r.reason},null);}
 if(listenFrames%25===0)status('Dinleniyor · '+Math.floor(listenFrames/25)+' sn · '+continuousCount+' kabul');}
};
reset();

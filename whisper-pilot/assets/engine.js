/* Offline personalized whisper keyword experiment. No network, no persistence. */
(function(root){
'use strict';
const SIZE=640, RATE=16000, FFT=1024, BANDS=24, LABELS=['ac','kapat','tamam'], REQUIRED=4, NEG=5;
const edges=Array.from({length:BANDS+1},(_,i)=>Math.round((180*Math.pow(7500/180,i/BANDS))*FFT/RATE));
const win=Float64Array.from({length:SIZE},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(SIZE-1)));
function fft(r,im){for(let i=1,j=0;i<FFT;i++){let bit=FFT>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)[r[i],r[j]]=[r[j],r[i]];}for(let n=2;n<=FFT;n*=2){const a=-2*Math.PI/n,cr=Math.cos(a),ci=Math.sin(a);for(let i=0;i<FFT;i+=n){let wr=1,wi=0;for(let j=0;j<n/2;j++){const x=i+j,y=x+n/2,vr=r[y]*wr-im[y]*wi,vi=r[y]*wi+im[y]*wr;r[y]=r[x]-vr;im[y]=im[x]-vi;r[x]+=vr;im[x]+=vi;const w=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=w;}}}}
function spectrum(pcm){
 if(pcm.length!==SIZE)throw Error('frame size');
 const r=new Float64Array(FFT),im=new Float64Array(FFT);let sum=0,clip=0,mean=0;
 for(const x of pcm)mean+=x;mean/=SIZE;
 for(let i=0;i<SIZE;i++){const x=pcm[i]-mean;r[i]=x*win[i];sum+=x*x;if(Math.abs(pcm[i])>=32700)clip++;}
 fft(r,im);const b=new Float64Array(BANDS);
 for(let j=0;j<BANDS;j++){const lo=edges[j],hi=Math.max(lo+1,edges[j+1]);for(let k=lo;k<hi;k++)b[j]+=r[k]*r[k]+im[k]*im[k];b[j]/=hi-lo;}
 return {b,db:Math.max(-96,10*Math.log10(Math.max(1e-10,sum/SIZE/(32768*32768)))),clip:clip/SIZE};
}
function quantile(a,q){const s=Array.from(a).sort((x,y)=>x-y);return s[Math.floor((s.length-1)*q)]}
function noiseProfile(frames){return Float64Array.from({length:BANDS},(_,j)=>Math.max(10,quantile(frames.map(f=>f.b[j]),.6)));}
function evidence(f,noise){const gains=Array.from(f.b,(x,i)=>10*Math.log10(Math.max(1,x/noise[i])));return quantile(gains,.72);}
function isActive(f,noise){const g=Array.from(f.b,(x,i)=>10*Math.log10(Math.max(1,x/noise[i])));return f.clip<.01&&f.db>-89&&g.filter(x=>x>4).length>=3&&quantile(g,.72)>2.8;}
function features(frames,noise){
 if(frames.length<4||frames.some(f=>f.clip>.02))return null;
 const idx=frames.map(f=>isActive(f,noise)),active=idx.reduce((s,x)=>s+Number(x),0);
 if(active<3)return null;
 let begin=idx.indexOf(true),end=idx.lastIndexOf(true)+1;
 if(end-begin<3||end-begin>52)return null;
 begin=Math.max(0,begin-1);end=Math.min(frames.length,end+1);
 const selected=frames.slice(begin,end);
 const peak=Math.max(...selected.map(f=>f.db));
 // Subtract a stationary room estimate gently; preserve high-frequency unvoiced consonants.
 const rows=selected.map(f=>{
   const vals=Array.from(f.b,(x,j)=>Math.max(x*.18,x-noise[j]*.75,10));
   const logs=vals.map(x=>Math.log(x)),mean=logs.reduce((s,x)=>s+x,0)/BANDS;
   return [...logs.map(x=>Math.max(-3,Math.min(3,(x-mean)/4))),Math.max(-1,Math.min(0,(f.db-peak)/24))];
 });
 const out=rows.map((r,i)=>[...r,...r.slice(0,BANDS).map((_,j)=>(rows[Math.min(rows.length-1,i+1)][j]-rows[Math.max(0,i-1)][j])*.5)]);
 return {rows:out,active,peak};
}
function distance(a,b){
 const x=a.rows,y=b.rows,n=x.length,m=y.length;if(n>m*2.2||m>n*2.2)return Infinity;
 let prev=new Float64Array(m+1).fill(Infinity),steps=new Uint16Array(m+1);prev[0]=0;
 for(let i=1;i<=n;i++){const cur=new Float64Array(m+1).fill(Infinity),cs=new Uint16Array(m+1);
  for(let j=Math.max(1,Math.round(i*m/n)-8);j<=Math.min(m,Math.round(i*m/n)+8);j++){
   let shape=0,delta=0;for(let k=0;k<BANDS;k++){shape+=(x[i-1][k]-y[j-1][k])**2;delta+=(x[i-1][BANDS+1+k]-y[j-1][BANDS+1+k])**2;}
   const cost=Math.sqrt(.75*shape/BANDS+.20*delta/BANDS+.05*(x[i-1][BANDS]-y[j-1][BANDS])**2);
   let best=prev[j-1],count=steps[j-1];if(prev[j]+.045<best){best=prev[j]+.045;count=steps[j];}if(cur[j-1]+.045<best){best=cur[j-1]+.045;count=cs[j-1];}
   cur[j]=best+cost;cs[j]=count+1;
  }prev=cur;steps=cs;
 }return steps[m]?prev[m]/steps[m]+.09*Math.abs(Math.log(n/m)):Infinity;
}
class Model{
 constructor(){this.samples=Object.fromEntries([...LABELS,'other'].map(l=>[l,[]]));this.limits={};}
 count(l){return this.samples[l]?.length||0;}
 ready(){return LABELS.every(l=>this.count(l)>=REQUIRED)&&this.count('other')>=NEG;}
 add(l,frames,noise){if(!this.samples[l]||this.count(l)>=(l==='other'?NEG:REQUIRED))return false;
  const f=features(frames,noise);if(!f)return false;this.samples[l].push(f);delete this.limits[l];return true;}
 limit(l){
  if(Object.hasOwn(this.limits,l))return this.limits[l];const a=this.samples[l],dist=[];for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)dist.push(distance(a[i],a[j]));
  return this.limits[l]=Math.min(.57,Math.max(.14,quantile(dist,.60)*1.45+.045));
 }
 predict(frames,noise){
  if(!this.ready())return {label:null,reason:'Öğretim tamamlanmadı'};
  const f=features(frames,noise);if(!f)return {label:null,reason:'Sessizlik / yetersiz ses'};
  const rank=l=>this.samples[l].map(t=>distance(f,t)).sort((a,b)=>a-b);
  const choices=LABELS.map(l=>{const d=rank(l);return {l,score:(d[0]+d[1])/2,second:d[1],limit:this.limit(l)};}).sort((a,b)=>a.score-b.score);
  const top=choices[0],neg=rank('other')[0];
  const result={label:null,candidate:top.l,distance:top.score,limit:top.limit,negative:neg};
  if(!Number.isFinite(top.score)||top.second>top.limit)return {...result,reason:'İki örnekle uyuşmadı'};
  if(neg<top.score*1.14+.035)return {...result,reason:'Diğer sesle karıştı'};
  if(choices[1].score<top.score*1.17+.025)return {...result,reason:'İki komut birbirine yakın'};
  return {...result,label:top.l,reason:'Eşleşti (yalnız test)'};
 }
}
class Segmenter{
 constructor(noise){this.noise=noise;this.reset();}
 reset(){this.pre=[];this.current=null;this.hot=0;this.quiet=0;this.blocked=false;}
 push(f){
  const active=isActive(f,this.noise);
  if(this.blocked){if(active)this.quiet=0;else if(++this.quiet>=7)this.reset();return null}
  if(!this.current){
   this.pre.push(f);if(this.pre.length>7)this.pre.shift();
   this.hot=active?this.hot+1:Math.max(0,this.hot-1);
   if(this.hot>=2){this.current=this.pre.slice();this.pre=[];this.quiet=0;}return null;
  }
  this.current.push(f);this.quiet=active?0:this.quiet+1;
  if(this.current.length>58){this.reset();this.blocked=true;return {frames:null,reason:'Uzun ortam sesi reddedildi'};}
  if(this.quiet>=7){const frames=this.current;this.reset();return {frames};}
  return null;
 }
}
const api={SIZE,RATE,REQUIRED,NEG,LABELS,spectrum,noiseProfile,evidence,isActive,features,distance,Model,Segmenter};
if(typeof module!=='undefined')module.exports=api;else root.WhisperPilot=api;
})(globalThis);

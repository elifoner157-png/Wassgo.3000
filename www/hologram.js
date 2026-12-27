/* WassGo: realistic original holographic cat sprite animation.
 * Frames are original artwork, not a procedural geometric replacement.
 */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const frames=Array.from({length:6},(_,i)=>{
 const img=new Image(); img.src='holograms/cat-'+i+'.webp'; return img;
});
const atlas=new Image();atlas.src='holograms/cat-v7.webp';
const ready=i=>i>=6?atlas.complete&&atlas.naturalWidth>0:frames[i]?.complete&&frames[i].naturalWidth>0;
const valid=(i,fallback)=>ready(i)?i:ready(fallback)?fallback:0;
function select(o){
 const t=o.time||0, walk=clamp(o.walk||0,0,1);
 if(o.talking){
   const envelope=Math.sin(t*10.7)+.45*Math.sin(t*16.3);
   return envelope>.25?valid(8,2):valid(6,0);
 }
 if(o.listening){const a=(t+.3)%5.9;return a>5.58&&a<5.83?valid(7,1):valid(9,6)}
 if(walk>.32){const phase=Math.floor(t*8)%4;return valid(14+phase,5)}
 const cycle=t%29, blink=(t+.3)%5.9;
 if(blink>5.56&&blink<5.84)return valid(7,1);
 if(cycle>20&&cycle<23.1)return valid(13,4);
 if(cycle>16&&cycle<17.6)return valid(11,6);
 if(cycle>11&&cycle<13.9)return valid(10,6);
 if(cycle>7&&cycle<9.2)return valid(12,6);
 if(cycle>3.4&&cycle<5.2)return valid(9,6);
 return valid(6,0);
}
const states=new WeakMap();
function paint(canvas,o={}){
 if(!canvas)return false;
 const width=canvas.clientWidth||canvas.width||300,height=canvas.clientHeight||canvas.height||300;
 if(width<2||height<2)return false;
 const dpr=Math.min(2,root.devicePixelRatio||1);
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
 const ctx=canvas.getContext('2d');if(!ctx)return false;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const t=o.time||0,walk=clamp(o.walk||0,0,1),id=select(o);
 if(!ready(id))return false;
 const old=states.get(canvas)||{id,previous:id,changed:t};
 if(old.id!==id){old.previous=old.id;old.id=id;old.changed=t}
 states.set(canvas,old);
 const walking=id>=14||id===5;
 const breathe=1+Math.sin(t*1.8)*.011;
 const dy=walking?Math.sin(t*25)*height*.008:Math.sin(t*1.8)*height*.003;
 const size=Math.min(width*(walking?.91:.95),height*.98);
 const x=width*(.5+clamp(o.offset||0,-.11,.11)), y=height*.985;
 
 function draw(k,alpha){
    if(!ready(k)||alpha<.01)return;
    const moving=k>=14||k===5;
    const mirror=moving&&o.direction<0?-1:1;
    ctx.save();ctx.globalAlpha=alpha;
    ctx.translate(x,y+dy+(k>=14?size*.14:k===13?size*.13:0));
    ctx.scale(mirror,breathe);
    if(k>=6){const cell=k-6,cw=atlas.naturalWidth/4,ch=atlas.naturalHeight/3;ctx.drawImage(atlas,(cell%4)*cw,Math.floor(cell/4)*ch,cw,ch,-size/2,-size,size,size)}else ctx.drawImage(frames[k],-size/2,-size,size,size);
    ctx.restore();
 }
 // Brief blending is limited to closely matched seated facial frames.
 // Walking uses discrete gait phases; no double image of legs.
 const similar=old.previous>=6&&old.previous<=9&&id>=6&&id<=9;
 const blend=similar?clamp((t-old.changed+.035)/.08,0,1):1;
 if(blend<1)draw(old.previous,1-blend);
 draw(id,blend);
 // The moving scanlines are composited onto existing alpha; no rectangular
 // overlay appears over the background, chat controls, or navigation.
 if(!o.reducedMotion){
   const phase=(t*10)%4;
   ctx.save();
   ctx.globalCompositeOperation='source-atop';
   ctx.fillStyle='rgba(0,229,255,0.22)';
   for(let y=-4+phase;y<height;y+=4)ctx.fillRect(0,y,width,1);
   ctx.restore();
 }
 return true;
}
root.WassGoHologram={paint,select};
})(typeof window!=='undefined'?window:globalThis);

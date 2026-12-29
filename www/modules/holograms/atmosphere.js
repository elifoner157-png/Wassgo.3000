'use strict';
function drawCrystalPanel(){
 const c=$('crystalCircuit');if(!c||!c.clientWidth||!c.clientHeight)return;
 const w=c.clientWidth,h=c.clientHeight,d=Math.min(window.devicePixelRatio||1,2);
 c.width=Math.round(w*d);c.height=Math.round(h*d);
 const g=c.getContext('2d');if(!g)return;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 // Perspective etching at the top and below the constellation.
 function grid(top,bottom,reverse){
  g.beginPath();g.lineWidth=.75;g.strokeStyle='rgba(155,224,239,.18)';
  for(let i=-4;i<=4;i++){
   const inner=w*.5+i*w*.076,outer=w*.5+i*w*.18;
   g.moveTo(reverse?outer:inner,top);g.lineTo(reverse?inner:outer,bottom);
  }
  for(let i=0;i<=7;i++){let t=(i/7)**1.7,y=reverse?bottom-t*(bottom-top):top+t*(bottom-top);g.moveTo(0,y);g.lineTo(w,y)}g.stroke();
 }
 grid(0,h*.26,true);grid(h*.83,h,false);
 // Translucent fiber-optic wave ribbons, each built from fine curves.
 function ribbon(y,amp,phase,spread,weight){
  for(let row=0;row<16;row++){
   g.beginPath();g.lineWidth=row===15?1.1:.58;g.strokeStyle='rgba(100,222,247,'+(row===15?weight:weight*(.13+row*.017))+')';
   if(row===15){g.shadowBlur=4;g.shadowColor='#72dfff77'}
   for(let x=0;x<=w+2;x+=2){
    const t=x/w, v=Math.sin(t*5.65+phase)*amp+Math.sin(t*10.2+phase*.7)*amp*.12, yy=y+v+(row-7.5)*spread*(.38+.62*Math.sin(t*Math.PI));
    x?g.lineTo(x,yy):g.moveTo(x,yy);
   }g.stroke();g.shadowBlur=0;
  }
 }
 ribbon(h*.22,h*.09,.45,2.1,.39);ribbon(h*.49,h*.105,-.15,1.75,.28);ribbon(h*.83,h*.025,2.9,1.7,.45);ribbon(h*.85,h*.029,-.6,1.25,.31);
 // Small circuit patterns are visual only and never intercept touches.
 const paths=[
 [[0,.15],[.07,.19],[.07,.23],[.13,.265]],
 [[1,.14],[.94,.18],[.94,.235],[.86,.265]],
 [[0,.51],[.13,.51],[.17,.48],[.27,.48]],
 [[1,.46],[.92,.46],[.885,.48],[.83,.48]],
 [[0,.74],[.1,.74],[.14,.71],[.14,.665]],
 [[0,.765],[.13,.765],[.19,.79]],
 [[1,.70],[.94,.70],[.9,.72],[.83,.72]]
 ];
 g.lineWidth=.9;
 for(const route of paths){
  g.strokeStyle='rgba(103,211,237,.2)';g.beginPath();route.forEach(([x,y],i)=>{i?g.lineTo(x*w,y*h):g.moveTo(x*w,y*h)});g.stroke();
  const [x,y]=route[route.length-1];g.beginPath();g.fillStyle='rgba(114,228,250,.32)';g.arc(x*w,y*h,2,0,Math.PI*2);g.fill();
 }
 for(let i=0;i<15;i++){let x=((i*83+23)%211)/211*w,y=((i*199+31)%499)/499*h;g.fillStyle='rgba(141,233,255,'+(i%4===0?.45:.13)+')';g.beginPath();g.arc(x,y,i%4===0?1.5:.65,0,Math.PI*2);g.fill()}
}

function drawConstellationSky(g,w,h){
 let seed=7319;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 // A soft, layered nebula with small deterministic star points.
 for(let i=0;i<32;i++){
  let t=rnd(),x=w*(.12+.79*t)+(rnd()-.5)*w*.28,y=h*(.85-.67*t)+(rnd()-.5)*h*.18,r=w*(.09+rnd()*.26);
  let neb=g.createRadialGradient(x,y,0,x,y,r);neb.addColorStop(0,'rgba(22,111,150,'+(.018+rnd()*.045)+')');neb.addColorStop(1,'rgba(0,34,56,0)');g.fillStyle=neb;g.fillRect(x-r,y-r,r*2,r*2);
 }
 for(let i=0;i<174;i++){
  let x=rnd()*w,y=rnd()*h*.87,r=rnd()>.965?1.2:.28+rnd()*.53,a=.12+rnd()*.47;g.fillStyle='rgba(163,223,255,'+a+')';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  if(r>=1.2){g.strokeStyle='rgba(164,221,255,.22)';g.lineWidth=.65;g.beginPath();g.moveTo(x-3,y);g.lineTo(x+3,y);g.moveTo(x,y-3);g.lineTo(x,y+3);g.stroke();}
 }
 const horizon=h*.77;g.strokeStyle='rgba(67,151,181,.14)';g.lineWidth=.7;g.beginPath();for(let i=-12;i<=12;i++){g.moveTo(w*.5+i*3,horizon);g.lineTo(w*.5+i*w*.17,h)}for(let i=1;i<=12;i++){let y=horizon+(h-horizon)*(i/12)**2;g.moveTo(0,y);g.lineTo(w,y)}g.stroke();
}
function drawAtmosphere(){
 const c=$('homeAtmosphere');if(!c||typeof c.getContext!=='function')return;
 const w=window.innerWidth||360, h=window.innerHeight||780, d=Math.min(window.devicePixelRatio||1,2);
 c.width=Math.round(w*d);c.height=Math.round(h*d);const g=c.getContext('2d');if(!g)return;
 g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
 if(document.body.classList.contains('constellation-home')){drawConstellationSky(g,w,h);drawCrystalPanel();return;}

 const horizon=h*.72;
 // Vanishing-point floor grid.
 g.lineWidth=.65;g.strokeStyle='rgba(13,117,152,.10)';g.beginPath();
 for(let i=-10;i<=10;i++){g.moveTo(w*.52+i*9,horizon);g.lineTo(w*.5+i*w*.18,h*.99)}
 for(let i=1;i<10;i++){let y=horizon+(h*.99-horizon)*(i/9)**2;g.moveTo(0,y);g.lineTo(w,y)}g.stroke();
 // Point-cloud wave ribbons with brighter crest; bottom part only.
 for(let ribbon=0;ribbon<3;ribbon++){
   for(let row=0;row<14;row++){
     const y0=h*.76+row*2.2+ribbon*5;
     for(let x=0;x<=w;x+=3.8){let y=y0+Math.sin(x/w*7.8+ribbon*1.7+row*.075)*h*.028+Math.sin(x/w*3.9+row*.045)*h*.013;g.fillStyle='rgba(38,195,234,'+(.018+(1-row/14)*.10)+')';g.fillRect(x,y,1,1)}
   }
   g.beginPath();for(let x=0;x<=w;x+=4){let y=h*.76+ribbon*5+Math.sin(x/w*7.8+ribbon*1.7)*h*.028+Math.sin(x/w*3.9)*h*.013;x?g.lineTo(x,y):g.moveTo(x,y)}g.strokeStyle='rgba(44,210,247,.22)';g.lineWidth=1;g.stroke();
 }
 for(let i=0;i<24;i++){let x=((i*131)%997)/997*w,y=h*.64+((i*89)%311)/311*h*.20;g.fillStyle='rgba(91,222,255,'+(i%5===0?.55:.16)+')';g.beginPath();g.arc(x,y,i%5===0?1.4:.6,0,Math.PI*2);g.fill()}
}
if(typeof window.addEventListener==='function'){window.addEventListener('resize',drawAtmosphere);drawAtmosphere()}


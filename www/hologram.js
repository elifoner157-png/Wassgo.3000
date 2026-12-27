/* WassGo - original articulated 3D wireframe cat. No camera, network or model download. */
(function(root){
'use strict';
const PI=Math.PI, TAU=2*PI, sin=Math.sin, cos=Math.cos, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
const yaw=(p,a)=>[p[0]*cos(a)+p[2]*sin(a),p[1],p[2]*cos(a)-p[0]*sin(a)];
const roll=(p,a)=>[p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a),p[2]];
const pitch=(p,a)=>[p[0],p[1]*cos(a)-p[2]*sin(a),p[1]*sin(a)+p[2]*cos(a)];
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
function paint(canvas,o={}){
 if(!canvas)return false;
 const width=canvas.clientWidth||canvas.width||300,height=canvas.clientHeight||canvas.height||300;
 if(width<2||height<2)return false;
 const dpr=Math.min(2,root.devicePixelRatio||1);
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
 const ctx=canvas.getContext('2d');if(!ctx)return false;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const t=o.time||0, w=clamp(o.walk||0,0,1), talking=!!o.talking, listen=!!o.listening;
 const breath=1+sin(t*2.1)*.012, direction=o.direction||1;
 const bodyYaw=mix(.42+sin(t*.53)*.045,direction*1.23,w);
 const headYaw=mix(-bodyYaw,direction*.32-bodyYaw*.62,w);
 const nod=talking?sin(t*4.1)*.042:listen?-.07:sin(t*.8)*.018;
 const tilt=listen?-.10:sin(t*.48)*.035;
 const headCenter=[0,mix(1.54,1.27,w)+sin(t*11)*.024*w,mix(.27,.61,w)];
 const B=p=>yaw(p,bodyYaw);
 const H=p=>B(add(headCenter,yaw(roll(pitch(p,nod),tilt),headYaw)));
 const scale=Math.min(width/(2.5+.65*w),height/2.44), cy=height*.91;
 const camera=p=>[p[0],p[1]*.987-p[2]*.158,p[1]*.158+p[2]*.987];
 const P=p=>{const q=camera(p), k=1/(1-q[2]*.065);return [width*(.50+clamp(o.offset||0,-.11,.11))+q[0]*scale*k,cy-q[1]*scale*k,q[2]]};
 const groups=[[],[],[],[]]; const marks=[];
 function triangle(a,b,c){
   const A=P(a),B=P(b),C=P(c), facing=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
   const depth=(A[2]+B[2]+C[2])/3;
   groups[facing<0?(depth>.25?3:2):(depth>.25?1:0)].push([A,B,C]);
 }
 function surface(rows,trans){
   const R=rows.map(r=>r.map(trans)), n=R[0].length;
   for(let j=0;j<R.length-1;j++)for(let i=0;i<n;i++){const a=R[j][i],b=R[j][(i+1)%n],c=R[j+1][i],d=R[j+1][(i+1)%n];triangle(a,c,b);triangle(b,c,d)}
 }
 // Ring-based anatomical surfaces, with independent transforms for the joints.
 function oval(c,r,trans=B,nu=16,nv=10,axis=0){
   const rows=[];for(let j=0;j<=nv;j++){const a=PI*j/nv, row=[];for(let i=0;i<nu;i++){const b=TAU*i/nu, local=[r[0]*sin(a)*cos(b),r[1]*cos(a),r[2]*sin(a)*sin(b)];row.push(add(c,axis?pitch(local,axis):local))}rows.push(row)}
   surface(rows,trans);
 }
 function tube(points,radii,trans=B,segments=10){
   const rows=points.map((p,i)=>{const axis=norm(sub(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)])), u=norm(cross(axis,Math.abs(axis[0])>.95?[0,0,1]:[1,0,0])), v=cross(axis,u), rad=radii[i];return Array.from({length:segments},(_,j)=>add(p,add(mul(u,rad*cos(j*TAU/segments)),mul(v,rad*sin(j*TAU/segments)))))});
   surface(rows,trans);
 }
 const lift=sin(t*8.4)*.018*w;
 // Long ribcage, chest, haunch and neck. Seated posture morphs into a four-leg walk.
 oval([0,mix(.64,.82,w)+lift,mix(-.20,-.12,w)],[mix(.31,.245,w)*breath,mix(.49,.32,w),mix(.38,.63,w)],B,20,12,mix(-.30,0,w));
 oval([0,mix(1.02,.91,w)+lift,mix(.10,.36,w)],[.235*breath,mix(.42,.31,w),.27],B,16,10,mix(-.30,-.48,w));
 oval([0,mix(.47,.80,w)+lift,mix(-.34,-.53,w)],[.29,.32,.31],B,16,10);
 oval([0,mix(1.28,1.08,w),mix(.20,.49,w)],[.19,.30,.20],B,14,9,-.35);
 // Independent articulated limbs: diagonally offset stride, planted toes and flexing wrists.
 for(const s of [-1,1]){
   for(const hind of [false,true]){
     const phase=t*9+(s>0?PI:0)+(hind?PI*.72:0);
     const stride=cos(phase)*.23*w, up=Math.max(0,sin(phase))*.16*w;
     let hip=[s*(hind?.255:.157),mix(hind?.54:1.03,.83,w)+lift,mix(hind?-.32:.19,hind?-.55:.38,w)];
     let foot=[s*(hind?.29:.165),.075+up,mix(hind?-.05:.32,hind?-.52:.41,w)+stride];
     const gesture=!talking&&!listen&&w<.05&&s===1&&!hind?smooth((sin(t*.44)-.92)/.08)*.25:0;
     foot[1]+=gesture;foot[2]+=.12*gesture;
     const joint=[mix(hip[0],foot[0],.5),mix(hip[1],foot[1],.48),mix(hip[2],foot[2],.48)+(hind?.11:-.07)*mix(.7,1,w)];
     if(hind)oval([s*.24,mix(.43,.65,w),mix(-.27,-.51,w)],[mix(.18,.125,w),mix(.32,.27,w),.23],B,13,9,-.27);
     tube([hip,add(mul(hip,.66),mul(joint,.34)),joint,add(mul(joint,.45),mul(foot,.55)),foot],[hind?.13:.105,.095,.073,.059,.048],B,10);
     oval(add(foot,[0,-.015,.045]),[.085,.066,.125],B,12,7);
     for(let j=-1;j<=1;j++)oval(add(foot,[j*.039,-.025,.117]),[.023,.036,.045],B,7,5);
   }
 }
 // Tail is a continuous deforming mesh, not a rotating picture.
 const tail=[], rr=[];for(let i=0;i<=22;i++){let u=i/22,a=u*2.85;const sway=sin(t*1.65+u*2.3)*.17*u;
   const sit=[.64*sin(a)+sway,.30-.20*sin(u*PI/2)+.10*sin(u*PI),-.53+.54*(1-cos(a))];
   const stand=[.11+sin(u*2.6+t*1.8)*.32*u,.78+.62*sin(u*1.7),-.69-u*.84];
   tail.push(sit.map((v,j)=>mix(v,stand[j],w)));rr.push(mix(.085,.024,u))}
 tube(tail,rr,B,10);
 // Skull with tapered cheeks and a broad feline muzzle. Ears move independently.
 oval([0,0,0],[.313,.29,.285],H,19,12);
 oval([0,-.09,.15],[.235,.142,.18],H,12,8);
 for(const s of [-1,1]){
   oval([s*.115,-.13,.226],[.119,.078,.105],H,10,6);
   const twitch=Math.max(0,sin(t*1.07+s*2.7)-.94)*4.8, earAngle=s*(.13*sin(t*.68+s)+twitch);
   const base=[s*.208,.173,-.015], E=p=>H(add(base,roll(p,earAngle)));
   // Curved triangular pinna, front and rear wire surfaces.
   const rows=[];for(let j=0;j<=8;j++){let u=j/8, span=.141*Math.pow(1-u,.77)+.006,row=[];for(let i=0;i<12;i++){let a=TAU*i/12;row.push([s*.082*u+span*cos(a),u*.292,.035+.03*u+.057*(1-u)*sin(a)])}rows.push(row)}surface(rows,E);
   marks.push({type:'line',points:[E([-.10,.03,.079]),E([s*.059,.25,.07]),E([.10,.03,.079])],color:'#78e6ff',alpha:.75});
 }
 const mouth=talking?(.015+.055*Math.pow(Math.abs(sin(t*11.7)+.4*sin(t*17.5)),1.25)):0.008;
 oval([0,-.208-mouth*.45,.19],[.178,.07,.17],H,15,8);
 // Render faint rear wires, stronger foreground, and a restrained holographic glow.
 for(let i=0;i<4;i++){
   ctx.beginPath();for(const a of groups[i]){ctx.moveTo(a[0][0],a[0][1]);ctx.lineTo(a[1][0],a[1][1]);ctx.lineTo(a[2][0],a[2][1]);ctx.closePath()}
   if(i===3){ctx.fillStyle='rgba(35,133,165,0.025)';ctx.fill()}
   ctx.lineWidth=Math.max(.36,Math.min(.78,scale*.0042));ctx.strokeStyle=['rgba(45,159,219,.035)','rgba(46,165,232,.065)','rgba(80,205,250,.14)','rgba(126,229,255,.31)'][i];ctx.stroke();
 }
 function line(points,color,alpha=1,size=1){ctx.beginPath();points.map(P).forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=Math.max(.5,scale*.009*size);ctx.stroke();ctx.globalAlpha=1}
 for(const mark of marks)line(mark.points,mark.color,mark.alpha);
 const blinkCycle=(t+.7)%5.7, blink=1-.96*Math.max(0,1-Math.abs(blinkCycle-5.37)/.16);
 // Eyes and facial expressions are anchored to the rotating face.
 for(const s of [-1,1]){
   if(Math.abs(bodyYaw+headYaw)>.55 && s!==-Math.sign(bodyYaw+headYaw))continue;
   const eye=[s*.151,.075,.246], Ax=.083, Ay=.043*blink;
   const contour=Array.from({length:25},(_,i)=>{let a=i*TAU/24;return H([eye[0]+Ax*cos(a),eye[1]+Ay*sin(a)+s*.017*cos(a),eye[2]+.022*sin(a)**2-.022*cos(a)**2])});
   ctx.beginPath();contour.map(P).forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fillStyle='rgba(2,19,32,.85)';ctx.fill();ctx.strokeStyle='#9eefff';ctx.lineWidth=Math.max(.7,scale*.009);ctx.stroke();
   if(blink>.16){
     const e=P(H([eye[0],eye[1],eye[2]+.028]));const r=scale*.029;
     ctx.save();ctx.shadowColor='#3adeff';ctx.shadowBlur=Math.min(10,scale*.07);ctx.beginPath();ctx.ellipse(e[0],e[1],r*.88,r*blink,0,0,TAU);ctx.fillStyle='#7deeff';ctx.fill();ctx.restore();
     ctx.beginPath();ctx.ellipse(e[0],e[1],Math.max(.7,r*.19),r*.88*blink,0,0,TAU);ctx.fillStyle='#071d28';ctx.fill();
     ctx.beginPath();ctx.arc(e[0]-r*.21,e[1]-r*.35*blink,Math.max(.4,r*.14),0,TAU);ctx.fillStyle='#e5ffff';ctx.fill();
   }
   for(let i=0;i<3;i++)line([H([s*.12,-.132-i*.025,.327]),H([s*.28,-.09-i*.047,.295]),H([s*(.47+i*.025),-.075-i*.065,.215])],'#7bdfff',.65,.55);
 }
 let nose=[H([-.052,-.09,.34]),H([.052,-.09,.34]),H([0,-.143,.362])].map(P);
 ctx.beginPath();nose.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fillStyle='#64cee6';ctx.fill();
 line([H([0,-.143,.362]),H([0,-.176,.35])],'#c1f6ff',.9);
 const mouthTop=[H([-.105,-.174,.30]),H([0,-.198,.345]),H([.105,-.174,.30])],mouthBot=[H([.095,-.19-mouth,.30]),H([0,-.213-mouth,.335]),H([-.095,-.19-mouth,.30])];
 ctx.beginPath();mouthTop.concat(mouthBot).map(P).forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.fillStyle='rgba(0,9,17,.55)';ctx.fill();ctx.strokeStyle='rgba(158,235,255,.75)';ctx.lineWidth=Math.max(.6,scale*.007);ctx.stroke();
 return true;
}
root.WassGoHologram={paint};if(typeof module!=='undefined')module.exports={paint};
})(typeof window!=='undefined'?window:globalThis);

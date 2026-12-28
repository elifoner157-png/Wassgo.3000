/* WassGo V10. The V7/V8 photoreal hologram portrait is retained.
   Continuous 2D deformation rig; no whole-frame switching for idle or gait. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}, TAU=Math.PI*2;
const atlas=new Image();atlas.src='holograms/cat-v7.webp';
const old=new Image();old.src='holograms/cat-0.webp';
const ready=()=>atlas.complete&&atlas.naturalWidth>0;
const rigCache=new WeakMap();let sharedGPU=null,gpuTried=false;
const gridX=[0,.10,.23,.36,.49,.60,.69,.78,.89,1];
const gridY=[0,.12,.22,.32,.43,.55,.66,.78,.89,1];
const bell=(x,c,r)=>Math.exp(-(((x-c)/r)**2));
function signals(o){
 const t=o.reducedMotion?0:(o.time||0);
 const walk=o.reducedMotion?0:clamp(o.walk||0,0,1);
 const blink=o.alert?0:Math.max(0,1-Math.abs(((t+.34)%5.7)-5.44)/.17);
 const mouth=o.talking&&!o.reducedMotion?clamp(.25+.55*Math.abs(Math.sin(t*10.5))+.18*Math.sin(t*18.3),0,1):0;
 return {t,walk,blink:o.reducedMotion?0:blink,mouth,head:o.reducedMotion?0:Math.sin(t*.92)*.024+(o.listening?-.024:0),ear:o.reducedMotion?0:Math.sin(t*1.3)*.015+Math.max(0,Math.sin(t*.55)-.91)*.14+(o.alert?.048*Math.sin(t*7.1)+.021:0),tail:o.reducedMotion?0:Math.sin(t*2.1)*.026,breath:o.reducedMotion?0:Math.sin(t*1.85)*.009};
}
function deform(u,v,s,moving){
 let x=u,y=v;
 if(moving){
   // A continuous four-beat cycle with alternating planted and lifted paws.
   const phase=s.t*TAU*1.65, leg=smooth((v-.48)/.39);
   const near=bell(u,.77,.09),far=bell(u,.9,.09),hind=bell(u,.23,.11),hindFar=bell(u,.38,.10);
   x+=leg*.053*(near*Math.sin(phase)+far*Math.sin(phase+Math.PI)+hind*Math.sin(phase+Math.PI*.62)+hindFar*Math.sin(phase+Math.PI*1.62));
   y-=leg*.033*(near*Math.max(0,Math.sin(phase+1.57))+far*Math.max(0,Math.sin(phase+4.71))+hind*Math.max(0,Math.sin(phase+3.35))+hindFar*Math.max(0,Math.sin(phase+.21)));
   const tail=bell(u,.12,.22)*(1-smooth((v-.04)/.43));
   x+=tail*Math.sin(s.t*3.1+v*5)*.036;y+=tail*Math.sin(s.t*2.6+v*4)*.023;
   const head=bell(u,.86,.20)*bell(v,.35,.21);y+=head*Math.sin(phase)*.008;
 }else{
   const head=bell(u,.65,.27)*(1-smooth((v-.27)/.25));
   // Pivot around the base of the neck rather than moving the entire picture.
   x+=head*s.head*(.42-v)*2.8;y+=head*s.head*(u-.64)*1.7;
   const earL=bell(u,.53,.10)*bell(v,.068,.105),earR=bell(u,.77,.11)*bell(v,.065,.105);
   x+=earL*s.ear-earR*s.ear*.9;y+=earL*Math.abs(s.ear)*.3;
   const chest=bell(u,.59,.25)*bell(v,.56,.25);x+=(u-.57)*chest*s.breath*3;
   y+=chest*s.breath*.3;
   const tail=bell(u,.36,.22)*bell(v,.895,.10);x+=tail*s.tail;y+=tail*s.tail*.48;
   // Lower jaw pivots separately while the muzzle remains anchored.
   y+=bell(u,.64,.105)*bell(v,.318,.075)*s.mouth*.015;
 }
 return [x,y];
}
function makeCanvas(w,h){if(!root.document?.createElement)return null;const c=root.document.createElement('canvas');c.width=w;c.height=h;return c}
function makeGPU(){
 try{
 const canvas=makeCanvas(320,320);if(!canvas)return null;
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:true});if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('shader');return s};
 const program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 pos;attribute vec2 uv;varying vec2 tex;void main(){tex=uv;gl_Position=vec4(pos.x*2.0-1.0,1.0-pos.y*2.0,0.0,1.0);}'));
 gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 tex;uniform sampler2D img;void main(){gl_FragColor=texture2D(img,tex);}'));
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;gl.useProgram(program);
 const buf=gl.createBuffer(),texture=gl.createTexture(),pos=gl.getAttribLocation(program,'pos'),uv=gl.getAttribLocation(program,'uv');
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,16,0);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.uniform1i(gl.getUniformLocation(program,'img'),0);gl.viewport(0,0,320,320);gl.clearColor(0,0,0,0);
 return {canvas,gl,buf,texture};
 }catch{return null}
}
function gpuWarp(gpu,img,s,moving){
 if(!gpu||gpu.gl.isContextLost())return null;
 try{const {gl,buf,texture,canvas}=gpu,verts=[];
 const add=(i,j)=>{const u=gridX[i],v=gridY[j],p=deform(u,v,s,moving);verts.push(p[0],p[1],u,v)};
 for(let j=0;j<gridY.length-1;j++)for(let i=0;i<gridX.length-1;i++){add(i,j);add(i+1,j);add(i,j+1);add(i+1,j);add(i+1,j+1);add(i,j+1)}
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,verts.length/4);
 return canvas;
 }catch{return null}
}

function getRig(canvas){
 if(rigCache.has(canvas))return rigCache.get(canvas);
 const face=makeCanvas(320,320),mask=makeCanvas(320,320);if(!gpuTried){gpuTried=true;sharedGPU=makeGPU()}
 const rig=face&&mask?{face,mask,fc:face.getContext('2d'),mc:mask.getContext('2d'),gpu:sharedGPU}:null;
 rigCache.set(canvas,rig);return rig;
}
function crop(ctx,k,dx=0,dy=0,w=320,h=320){
 const cw=atlas.naturalWidth/4,ch=atlas.naturalHeight/3,cell=k-6;
 ctx.drawImage(atlas,(cell%4)*cw,Math.floor(cell/4)*ch,cw,ch,dx,dy,w,h);
}
function overlay(rig,id,cx,cy,rx,ry,alpha){
 if(alpha<.015)return;
 const {mc,fc,mask}=rig;mc.clearRect(0,0,320,320);mc.globalCompositeOperation='source-over';crop(mc,id);
 mc.globalCompositeOperation='destination-in';mc.save();mc.translate(cx,cy);mc.scale(rx,ry);
 const g=mc.createRadialGradient(0,0,.48,0,0,1);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');mc.fillStyle=g;mc.fillRect(-1,-1,2,2);mc.restore();mc.globalCompositeOperation='source-over';
 fc.save();fc.globalAlpha=alpha;fc.drawImage(mask,0,0);fc.restore();
}
function sourceFor(rig,s,moving){
 const {fc,face}=rig;fc.clearRect(0,0,320,320);
 crop(fc,moving?14:6);
 // Only the facial regions transition, never the entire head/body image.
 if(!moving){overlay(rig,7,202,71,70,29,s.blink);overlay(rig,8,204,103,49,34,s.mouth)}
 return face;
}
function triangle(ctx,img,sa,sb,sc,da,db,dc){
 const x1=sb[0]-sa[0],y1=sb[1]-sa[1],x2=sc[0]-sa[0],y2=sc[1]-sa[1],det=x1*y2-x2*y1;if(Math.abs(det)<.00001)return;
 const A=((db[0]-da[0])*y2-(dc[0]-da[0])*y1)/det,B=((db[1]-da[1])*y2-(dc[1]-da[1])*y1)/det,
 C=((dc[0]-da[0])*x1-(db[0]-da[0])*x2)/det,D=((dc[1]-da[1])*x1-(db[1]-da[1])*x2)/det;
 const E=da[0]-A*sa[0]-C*sa[1],F=da[1]-B*sa[0]-D*sa[1];
 ctx.save();ctx.beginPath();ctx.moveTo(...da);ctx.lineTo(...db);ctx.lineTo(...dc);ctx.closePath();ctx.clip();
 ctx.transform(A,B,C,D,E,F);
 const x=Math.floor(Math.min(sa[0],sb[0],sc[0])),y=Math.floor(Math.min(sa[1],sb[1],sc[1]));
 const w=Math.ceil(Math.max(sa[0],sb[0],sc[0]))-x,h=Math.ceil(Math.max(sa[1],sb[1],sc[1]))-y;
 if(w>0&&h>0)ctx.drawImage(img,x,y,w,h,x,y,w,h);
 ctx.restore();
}
function drawRig(ctx,rig,s,moving,size,x,y,direction,alpha){
 if(alpha<.01)return;
 const img=sourceFor(rig,s,moving), den=320;
 const dy=moving?size*.14+Math.sin(s.t*TAU*3.3)*size*.006:0;
 const warped=gpuWarp(rig.gpu,img,s,moving);
 ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y-size+dy);ctx.scale(moving&&direction<0?-1:1,1+s.breath);ctx.translate(-size/2,0);
 if(warped){ctx.drawImage(warped,0,0,size,size);ctx.restore();return}
 const gx=[0,.22,.43,.62,.79,1],gy=[0,.15,.30,.48,.68,.84,1];
 const P=gy.map(v=>gx.map(u=>{const [a,b]=deform(u,v,s,moving);return [a*size,b*size]}));
 // Adjacent triangles share the exact same deformed vertices.
 for(let j=0;j<gy.length-1;j++)for(let i=0;i<gx.length-1;i++){
   const a=[gx[i]*den,gy[j]*den],b=[gx[i+1]*den,gy[j]*den],c=[gx[i]*den,gy[j+1]*den],d=[gx[i+1]*den,gy[j+1]*den];
   triangle(ctx,img,a,b,c,P[j][i],P[j][i+1],P[j+1][i]);
   triangle(ctx,img,b,d,c,P[j][i+1],P[j+1][i+1],P[j+1][i]);
 }
 ctx.restore();
}
function paint(canvas,o={}){
 if(!canvas)return false;const width=canvas.clientWidth||canvas.width||300,height=canvas.clientHeight||canvas.height||300;
 if(width<2||height<2)return false;const dpr=Math.min(2,root.devicePixelRatio||1);
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)}
 const ctx=canvas.getContext('2d');if(!ctx)return false;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 const s=signals(o), size=Math.min(width*.95,height*.98),x=width*(.5+clamp(o.offset||0,-.11,.11)),y=height*.985;
 const rig=getRig(canvas);if(ready()&&rig?.fc&&rig?.mc){
   // A brief transition only when moving between seated and walking postures.
   const k=smooth((s.walk-.2)/.6);
   drawRig(ctx,rig,s,false,size,x,y,o.direction,1-k);
   drawRig(ctx,rig,s,true,size,x,y,o.direction,k);
 }else if(ready()){crop(ctx,s.walk>.5?14:6,x-size/2,y-size,size,size)}else if(old.complete&&old.naturalWidth>0){ctx.drawImage(old,x-size/2,y-size,size,size)}else return false;
 if(o.alert){
   const eyeCoords=[[194/320,72/320],[229/320,72/320]].map(([u,v])=>{const p=deform(u,v,s,false);return [x-size/2+p[0]*size,y-size+p[1]*size*(1+s.breath)]});
   canvas._wgCallEyes=eyeCoords;
   ctx.save();ctx.globalCompositeOperation='source-atop';
   const pulse=o.reducedMotion?.85:.74+.22*Math.sin(s.t*4.8);
   for(const [ex,ey] of eyeCoords){const radius=Math.max(2,size*.069),g=ctx.createRadialGradient(ex,ey,0,ex,ey,radius);g.addColorStop(0,'rgba(236,255,255,'+pulse+')');g.addColorStop(.22,'rgba(124,248,255,'+(pulse*.83)+')');g.addColorStop(1,'rgba(22,192,255,0)');ctx.fillStyle=g;ctx.fillRect(ex-radius,ey-radius,radius*2,radius*2);}
   ctx.restore();
 }else canvas._wgCallEyes=null;
 if(!o.reducedMotion){
   ctx.save();ctx.globalCompositeOperation='source-atop';ctx.fillStyle='rgba(0,229,255,0.22)';
   for(let r=-4+(s.t*10)%4;r<height;r+=4)ctx.fillRect(0,r,width,1);ctx.restore();
 }
 return true;
}
root.WassGoHologram={paint,signals,deform};
})(typeof window!=='undefined'?window:globalThis);

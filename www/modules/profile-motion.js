'use strict';
let centeredProfile=null;
const returningProfiles=new Set();
function profileTransform(x,y,scale=1){return 'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) scale('+scale.toFixed(3)+')'}
function restoreProfile(entry){entry.source.classList.remove('profile-is-selected');entry.source.inert=false;entry.clone.remove();if(entry.timer)clearTimeout(entry.timer);returningProfiles.delete(entry)}
function clearCenteredProfiles(){if(centeredProfile){restoreProfile(centeredProfile);centeredProfile=null;}for(const entry of [...returningProfiles])restoreProfile(entry)}
function releaseCenteredProfile(animate=true){
 const entry=centeredProfile;if(!entry)return;centeredProfile=null;captureView();
 if(!animate||!entry.source.isConnected||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){restoreProfile(entry);return;}
 const r=entry.source.getBoundingClientRect();
 returningProfiles.add(entry);entry.clone.style.pointerEvents='none';entry.clone.tabIndex=-1;
 entry.clone.style.transform=profileTransform(r.left+r.width/2,r.top+r.height/2,1);
 if(Number(entry.source.style.opacity||1)<.18)entry.clone.style.opacity='0';
 entry.timer=setTimeout(()=>restoreProfile(entry),485);
}
function centerHomeProfile(source,name){
 if(!source?.isConnected||state.page!=='chat'||(callDemo&&source!==callDemo.source))return;
 if(centeredProfile?.source===source){releaseCenteredProfile();return;}
 if(centeredProfile)releaseCenteredProfile(false);
 for(const entry of [...returningProfiles])restoreProfile(entry);
 const r=source.getBoundingClientRect();if(!r.width||!r.height)return;
 const clone=source.cloneNode(true);
 clone.classList.remove('profile-is-selected');clone.classList.add('focused-profile');clone.removeAttribute('id');
 clone.style.setProperty('--focused-width',r.width+'px');clone.style.transform=profileTransform(r.left+r.width/2,r.top+r.height/2);clone.style.opacity='1';clone.style.pointerEvents='auto';clone.tabIndex=0;
 clone.setAttribute('aria-label',name+' (örnek profil), akışa geri dönmek için dokun');
 const viaKeyboard=source.matches(':focus-visible');if(source===document.activeElement)source.blur();
 const entry={source,clone,timer:0};centeredProfile=entry;document.body.append(clone);
 source.classList.add('profile-is-selected');source.inert=true;captureView();
 clone.onclick=e=>{e.stopPropagation();if(centeredProfile===entry)releaseCenteredProfile();};
 const move=()=>{if(centeredProfile!==entry)return;const scale=Math.min(1.9,Math.min(window.innerWidth*.37,143)/r.width);clone.style.transform=profileTransform(window.innerWidth/2,window.innerHeight/2,Math.max(1,scale));if(viaKeyboard)clone.focus({preventScroll:true});};
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)move();else {clone.getBoundingClientRect();requestAnimationFrame(move);}
}
window.addEventListener('resize',()=>{if(centeredProfile){const {source,clone}=centeredProfile,r=source.getBoundingClientRect();if(r.width){clone.style.setProperty('--focused-width',r.width+'px');clone.style.transform=profileTransform(window.innerWidth/2,window.innerHeight/2,Math.max(1,Math.min(1.9,Math.min(window.innerWidth*.37,143)/r.width)));}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(callDemo)cancelCallDemo(true);else if(centeredProfile)releaseCenteredProfile()}});

let profileDriftRaf=0;
function stopProfileDrift(){if(profileDriftRaf)cancelAnimationFrame(profileDriftRaf);profileDriftRaf=0;}
function startProfileDrift(map){
 stopProfileDrift();
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 if(reduced?.matches||typeof requestAnimationFrame!=='function')return;
 const nodes=[...map.querySelectorAll('.star-bubble')];if(!nodes.length)return;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),wrap=v=>((v%1)+1)%1;
 let seed=(Date.now()^0x12a794)>>>0;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 // Uniformly spaced phases share one conveyor speed: independent motion must never let the profiles bunch up.
 const order=constellationPeople.map((r,i)=>i).sort((a,b)=>constellationPeople[a][2]-constellationPeople[b][2]);
 const lanes=[0,2,1,3],anchors=[.15,.38,.62,.85];
 const items=nodes.map((el,i)=>{
  const [,x,,d]=constellationPeople[i],rank=order.indexOf(i),lane=lanes[rank%4],slot=(rank+.5)/nodes.length;
  return {el,lane,slot,x:x/100,y:slot,lastPhase:slot,d:d/100,phase:rnd()*Math.PI*2,amp:.018+rnd()*.019,sway:Math.PI*2/(15+rnd()*17),jitter:(rnd()-.5)*.044};
 });
 let last=0,clock=0,flow=0;
 map.classList.add('is-drifting');
 function restore(){map.classList.remove('is-drifting');for(const p of items){p.el.style.transform='';p.el.style.opacity='';p.el.style.pointerEvents='';p.el.tabIndex=0;}}
 function step(now){
  profileDriftRaf=0;
  if(!map.isConnected||state.page!=='chat')return;
  if(reduced?.matches){restore();return;}
  profileDriftRaf=requestAnimationFrame(step);
  if(last&&now-last<32)return;
  const dt=last?Math.min((now-last)/1000,.075):0;last=now;
  if(!isForeground())return;
  const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return;
  clock+=dt;flow=wrap(flow+dt*.0165*(1+.07*Math.sin(clock*.13)));
  const margin=Math.min(33,h*.075),travel=Math.max(1,h-2*margin);
  for(const p of items){
   // Phase wraps at the SAME frame as the top exit; no hidden offscreen journey or waiting period.
   const phase=wrap(p.slot-flow+Math.sin(clock*.23+p.phase)*.0028);
   const wrapped=phase-p.lastPhase>.70;p.lastPhase=phase;p.y=phase;
   if(wrapped){p.jitter=(rnd()-.5)*.044;}
   const edge=Math.max(.105,p.d*.57+.015);
   const catZone=clamp((phase-.70)/.27,0,1);
   // Ease the bottom section toward the left so the hologram cat keeps its own space.
   const right=1-edge-catZone*.33;
   const regular=anchors[p.lane], lower=.14+p.lane*.134;
   const target=clamp(regular+(lower-regular)*catZone+p.jitter+Math.sin(clock*p.sway+p.phase)*p.amp,edge,right);
   if(wrapped||dt===0)p.x=target;else p.x=clamp(p.x+(target-p.x)*Math.min(1,dt*.72),edge,right);
   p.left=edge;p.right=right;
  }
  // Reduce near-overlaps horizontally while preserving even vertical phases.
  for(let pass=0;pass<2;pass++)for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
   const a=items[i],b=items[j];const spacing=(a.d+b.d)*w*.53+11,dy=Math.abs(a.y-b.y)*travel,limit=spacing+13;
   if(dy>=limit)continue;
   const needed=spacing*Math.sqrt(Math.max(0,1-(dy/limit)**2))/w;
   const dx=b.x-a.x,overlap=needed-Math.abs(dx);if(overlap<=0)continue;
   const sign=dx>=0?1:-1,shift=Math.min(overlap*.20,dt*.095);
   a.x=clamp(a.x-sign*shift,a.left,a.right);b.x=clamp(b.x+sign*shift,b.left,b.right);
  }
  for(const p of items){
   // A brief edge dissolve (approximately 0.7 seconds) immediately followed by reappearance.
   const a=clamp(Math.min(p.y/.012,(1-p.y)/.012),0,1);
   p.el.style.transform='translate3d('+(p.x*w).toFixed(2)+'px,'+(margin+p.y*travel).toFixed(2)+'px,0) translate(-50%,-50%)';
   p.el.style.opacity=String(a.toFixed(3));p.el.style.pointerEvents=a<.20?'none':'';p.el.tabIndex=a<.20?-1:0;
  }
 }
 step(performance.now());
}

function renderSamples(){
 const el=$('sampleChats');if(!el)return;el.replaceChildren();
 const map=node('div','constellation');el.append(map);el.onclick=e=>{if(!callDemo&&centeredProfile&&(e.target===el||e.target===map))releaseCenteredProfile();};
 for(const [name,x,y,diameter,i] of constellationPeople){
  const b=chatRow({name,click:()=>{if(!callDemo)centerHomeProfile(b,name);}});b.dataset.sampleName=name;
  b.classList.add('star-bubble');b.style.setProperty('--cx',x+'%');b.style.setProperty('--cy',y+'%');b.style.setProperty('--d',diameter+'%');b.querySelector('.avatar').classList.add('star-'+i);b.setAttribute('aria-label',name+' (örnek kişi)');map.append(b);
 }
 filterChats();startProfileDrift(map);
}

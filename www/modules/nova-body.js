'use strict';
function kind(){return data.pet==='🐶'?'dog':data.pet==='👤'?'human':'cat'}
function catMarkup(id,cls){return '<canvas id="'+id+'" class="'+cls+' holo-projection" role="img" aria-label="Gerçekçi animasyonlu kedi hologramı"></canvas>'}
function holoHtml(){if(kind()==='cat')return catMarkup('stageCat','holo-model');return '<div class="holo '+kind()+'" role="img" aria-label="Animasyonlu hologram"><i class="ear"></i><i class="ear right"></i><i class="head"></i><i class="eye"></i><i class="eye right"></i><i class="nose"></i><i class="mouth"></i></div>'}
function refreshPet(){const pet=$('pet');if(!pet)return;if(kind()==='cat'){if(!pet.querySelector?.('canvas'))pet.innerHTML='<span class="projection"></span>'+catMarkup('miniCat','holo-model')}else pet.innerHTML='<span aria-hidden="true" class="mini-face '+kind()+'"></span>'}
let stageOffset=0,roamTick=0,roamAt=Date.now()+10000,walkStart=0,walkDirection=1,lastX=0,walkBlend=0,stageEntry=Date.now();
function animatePet(){
 if(!isForeground()||kind()!=='cat')return;
 const pet=$('pet'),now=animationNow(),stage=state.page==='assistant',reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const canvas=$(stage?'stageCat':'miniCat');
 if(!canvas||(!stage&&(!pet||pet.hidden||document.body.classList.contains('keyboard'))))return;
 let walk=0,direction=walkDirection,offset=stage?stageOffset:0;
 if(!reduced&&!speaking&&!voiceSession&&!data.quiet&&!callDemo&&!document.body.classList.contains("v26-messaging")){
   if(stage){let cycle=(now-stageEntry)%34000;const progress=x=>Math.max(0,Math.min(1,x));let left=progress((cycle-9000)/3000),right=progress((cycle-23000)/3000);offset=-.095*(left-right);stageOffset=offset;let age=cycle>=23000?cycle-23000:cycle-9000;walk=age>=0&&age<3000?Math.min(1,age/500,(3000-age)/500):0;direction=cycle>=23000?1:-1}
   else{
     if(now>=roamAt){roamAt=now+14000;roamTick++;const max=Math.max(0,window.innerWidth-155);const empty=!!$('emptyNew')&&state.page==='chat';
       const range=empty?[[-max*.68,0],[-max*.35,-Math.min(75,window.innerHeight*.11)],[0,0]]:[[0,0],[-max*.24,0],[0,0]];
       const [x,y]=range[roamTick%range.length];if(x!==lastX){walkDirection=x>lastX?1:-1;walkStart=now;direction=walkDirection}lastX=x;pet.style.transform='translate('+x+'px,'+y+'px)';
     }
     const age=now-walkStart;walk=age<1800?Math.min(1,age/280,(1800-age)/350):0;
   }
 }
 walkBlend=reduced?0:walkBlend+(walk-walkBlend)*.24;
 if(window.WassGoHologram)window.WassGoHologram.paint(canvas,{time:reduced?0:(now%3600000)/1000,walk:walkBlend,direction,offset,reducedMotion:reduced,talking:mouthSpeaking&&!reduced,listening:voiceSession&&!speaking,alert:!!callDemo||document.body.classList.contains("v26-messaging")});if(callDemo)drawCallBeams();
}


'use strict';
// Shared visual-only lifecycle for future voice messages, voice calls and notification scenes.
// Each begin returns an idempotent cleanup; overlapping events keep the background dimmed.
window.WassGoCommunicationFocus=(()=>{
 const kinds=new Set(['message','voice-message','voice-call','video-call','notification']);
 const tokens=new Set();
 function sync(){if(tokens.size)document.body.setAttribute('data-wg-communication-focus','active');else document.body.removeAttribute('data-wg-communication-focus')}
 return Object.freeze({
  begin(kind){if(!kinds.has(kind))throw new TypeError('Unknown communication scene');const token=Symbol(kind);tokens.add(token);sync();return ()=>{tokens.delete(token);sync()}},
  clear(){tokens.clear();sync()}
 });
})();



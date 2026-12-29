'use strict';
// One logical owner. Release is token scoped so an obsolete callback can never
// clear a newer capture. Native start/stop work is sequenced in the Android adapter.
const WassGoMicrophoneKit=(()=>{
 function createArbiter({foreground=()=>true}={}){
  let current=null,serial=0;
  return Object.freeze({
   claim(owner){
    if(!foreground()||current||!['assistant','call-demo','message-demo','diagnostic'].includes(owner))return null;
    current=Object.freeze({owner,serial:++serial});return current;
   },
   owns(token){return !!token&&token===current},
   release(token){if(token&&token===current){current=null;return true}return false},
   owner(){return current?.owner||null}
  });
 }
 return Object.freeze({createArbiter});
})();
const WassGoMic=WassGoMicrophoneKit.createArbiter({foreground:()=>isForeground()});

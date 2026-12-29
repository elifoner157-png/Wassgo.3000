'use strict';
// Framework-independent command router. Each scope owns its handler, availability
// and lifetime; unknown/stale scopes cannot dispatch into another interaction.
const WassGoCommandKit=(()=>{
 function createRouter({foreground=()=>true}={}){
  const routes=new Map(), sources=new Set(['voice','touch','keyboard','system']);
  return Object.freeze({
   register(scope,handler,enabled=()=>true){
    if(typeof scope!=='string'||typeof handler!=='function'||typeof enabled!=='function')throw TypeError('Geçersiz komut kanalı.');
    const registration={handler,enabled};routes.set(scope,registration);
    return ()=>{if(routes.get(scope)===registration)routes.delete(scope)};
   },
   dispatch(scope,raw,source='voice'){
    const route=routes.get(scope);
    if(!route||!sources.has(source)||typeof raw!=='string'||!raw.trim()||raw.length>2000||!foreground()||!route.enabled())return {handled:false};
    return {handled:true,value:route.handler(raw,source)};
   }
  });
 }
 function normalizeCommand(raw){
  return String(raw||'').toLocaleLowerCase('tr-TR').replace(/[.,!?]/g,' ').trim().replace(/\s+/g,' ').replace(/^nova\s+/,'');
 }
 function callDecision(raw){
  const t=normalizeCommand(raw);
  const accept=['aç','aramayı aç','görüntülü aramayı aç','görüntüyü aç','kabul et','aramayı kabul et','cevapla','aramayı cevapla'];
  const reject=['reddet','redd et','ret et','aramayı reddet','aramayı redd et','aramayı ret et','kapat','aramayı kapat','görüntülü aramayı kapat','bitir','aramayı bitir','görüşmeyi bitir','aramayı açma'];
  return reject.includes(t)?'reject':accept.includes(t)?'accept':'';
 }
 // Confidence is a model estimate, not proof; do not accept partial/missing
 // or low-confidence results. Short single words need a higher threshold.
 function reliableVoice(event){
  const t=normalizeCommand(event?.text);
  if(!t||t.includes('[unk]')||!Number.isFinite(event?.confidence)||event.confidence>1)return false;
  return event.confidence >= (t.split(' ').length===1 ? .93 : .80);
 }
 function messageIntent(raw){
  const t=normalizeCommand(raw);
  for(const [intent,aliases] of Object.entries({open:['aç','mesajı aç','ac'],read:['oku','mesajı oku'],reply:['yanıtla','cevap ver','cevapla','yanitla'],close:['kapat','mesajı kapat'],memory:['hafızana kaydet','hafızaya kaydet','kaydet'],confirm:['gönder','evet gönder','onayla','evet'],cancel:['vazgeç','hayır','iptal']}))if(aliases.includes(t))return intent;
  return '';
 }
 return Object.freeze({createRouter,callDecision,messageIntent,reliableVoice});
})();
const WassGoCommands=WassGoCommandKit.createRouter({foreground:()=>isForeground()});

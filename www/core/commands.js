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
 function callDecision(raw){
  const t=String(raw||'').toLocaleLowerCase('tr-TR').trim().replace(/[^a-zçğıöşü\s]/g,' ');
  if(/(^|\s)(reddet|redd et|ret et|kapat|bitir|açma|istemiyorum|hayır)(\s|$)/.test(t))return 'reject';
  if(/(^|\s)(aç|kabul et|cevapla)(\s|$)/.test(t))return 'accept';
  return '';
 }
 function messageIntent(raw){
  const t=String(raw||'').toLocaleLowerCase('tr-TR').replace(/[.,!?]/g,'').trim().replace(/^nova\s+/,'');
  for(const [intent,aliases] of Object.entries({open:['aç','mesajı aç','ac'],read:['oku','mesajı oku'],reply:['yanıtla','cevap ver','cevapla','yanitla'],close:['kapat','mesajı kapat'],memory:['hafızana kaydet','hafızaya kaydet','kaydet'],confirm:['gönder','evet gönder','onayla','evet'],cancel:['vazgeç','hayır','iptal']}))if(aliases.includes(t))return intent;
  return '';
 }
 return Object.freeze({createRouter,callDecision,messageIntent});
})();
const WassGoCommands=WassGoCommandKit.createRouter({foreground:()=>isForeground()});

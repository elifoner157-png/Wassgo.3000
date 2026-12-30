'use strict';
// No automatic upload. Only the consented, bounded comparison button can call this.
const NovaHybrid=(()=>{
 const endpoint='https://europe-west3-wassgo-3000.cloudfunctions.net/novaVoiceCompare';
 function preview(raw,scope){
  const t=String(raw||'').toLocaleLowerCase('tr-TR').replace(/[.,!?;:]/g,' ').trim().replace(/\s+/g,' ').replace(/^nova\s+/,'');
  // Exact contextual phrases; no fuzzy matches or action dispatch.
  const calls={accept:['aç','açsana','aramayı aç','aramaya aç','aramayı cevapla','cevapla','kabul et','aramayı kabul et'],reject:['kapat','kapatsana','aramayı kapat','aramayı reddet','reddet','aramayı açma','açma']};
  const messages={open:['aç','açsana','mesajı aç'],read:['oku','okusana','mesajı oku','mesaj ne diyor','ne yazmış','mesajı söyle'],close:['kapat','mesajı kapat']};
  const dict=scope==='call'?calls:scope==='message'?messages:{};
  for(const [intent,terms] of Object.entries(dict))if(terms.includes(t))return intent;
  return '';
 }
 async function compare({wav,token,signal,fetcher=fetch}){
  if(typeof wav!=='string'||wav.length!==102460||typeof token!=='string'||!token||signal?.aborted)throw Error('Test başlatılamadı.');
  const response=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({data:{wav}}),signal,cache:'no-store'});
  const body=await response.json().catch(()=>null);
  if(!response.ok||body?.error||typeof body?.result?.text!=='string') {
   const code=body?.error?.status;
   throw Error(code==='PERMISSION_DENIED'?'Bu hesap bulut testine yetkili değil.':code==='RESOURCE_EXHAUSTED'?'Test sınırına ulaşıldı.':'Bulut motoru erişilebilir değil; kurulum ve bağlantıyı kontrol et.');
  }
  return body.result.text.trim().slice(0,500);
 }
 return Object.freeze({preview,compare});
})();

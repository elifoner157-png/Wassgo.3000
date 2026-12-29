'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bubbles=a=>a.map(x=>'<div class="bubble">'+esc(x)+'</div>').join('');
const error=e=>{let msg=typeof e==='string'?e:(e?.message||'İşlem tamamlanamadı. Tekrar dene.');if(/BILLING_NOT_ENABLED/.test(msg))msg='Gerçek SMS için Firebase faturalandırması gerekli. Geliştirme test numaranı kullanabilirsin.';else if(/region enabled/.test(msg))msg='Bu ülke için SMS izni Firebase ayarlarında kapalı.';$('error').textContent=msg;};
const clearError=()=>error('');
const setNotice=t=>{state.notice=t;if($('notice'))$('notice').textContent=t;};
function stopListening(){state.epoch++;let id=state.listener;state.listener=null;if(id&&db)db.removeSnapshotListener({callbackId:id}).catch(()=>{});}
function bound(fn){return async(...args)=>{clearError();try{await fn(...args)}catch(e){error(e)}}}
function action(id,fn){const el=$(id);if(el)el.onclick=bound(fn)}

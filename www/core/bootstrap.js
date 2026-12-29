'use strict';
async function init(){
 if(!auth||!db){state.ready=true;render('chat');error('Firebase Android bağlantısı bulunamadı. Uygulamayı güncel APK ile aç.');return}
 try{
  await auth.addListener('phoneCodeSent',e=>{if(state.user)return;state.verificationId=e.verificationId;state.sending=false;state.notice='Kod gönderildi. SMS kutunu kontrol et.';if(state.page==='chat')render('chat')});
  await auth.addListener('phoneVerificationFailed',e=>{state.sending=false;state.notice='';if(state.page==='chat')render('chat');error(e.message||'Doğrulama başarısız.')});
  await auth.addListener('phoneVerificationCompleted',async()=>{try{const r=await auth.getCurrentUser();if(r.user)await switchUser(r.user)}catch(e){error(e)}});
  await auth.addListener('authStateChange',e=>switchUser(e.user));
  const r=await auth.getCurrentUser();await switchUser(r.user);
 }catch(e){state.ready=true;render('chat');error(e)}
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>render(b.dataset.page));$('homeBrand').onclick=()=>{if(state.user)render(state.page==='chat'?'inbox':'chat')};$('homeBrand').onkeydown=e=>{if(state.user&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$('homeBrand').click()}};$('topProfile').onclick=()=>render('profile');$('topSettings').onclick=()=>{render('profile');$('appearanceSettings')?.scrollIntoView?.({block:'start'})};$('pet').onclick=()=>{if(callDemo){listenForCall(callDemo);return;}render('assistant');greetCat()};
WassGoCommands.register('assistant',respond,()=>state.page==='assistant'&&!callDemo&&!v26Exit&&!data.quiet);
WassGoCommands.register('call-demo',raw=>{const decision=callCommand(raw);if(decision&&callDemo)finishCallDecision(callDemo,decision);return decision},()=>!!callDemo&&state.page==='chat');
loadData();render('chat');installLifecycle();

init();

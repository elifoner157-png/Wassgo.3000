'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {parseAudio,permitted,transcribe}=require('./core.cjs');
initializeApp();
const db=getFirestore();
const key=defineSecret('NOVA_OPENAI_KEY'), allowed=defineSecret('NOVA_TEST_UIDS');
// Only the pilot tester(s) explicitly allowlisted server-side. Before deploy,
// verify all client rules deny _novaVoiceQuota (including broad wildcard rules).
exports.novaVoiceCompare=onCall({region:'europe-west3',secrets:[key,allowed],maxInstances:1,concurrency:1,timeoutSeconds:35,memory:'256MiB',cors:['https://localhost','http://localhost','capacitor://localhost']},async req=>{
 if(!req.auth)throw new HttpsError('unauthenticated','Oturum gerekli.');
 if(!permitted(req.auth.uid,allowed.value()))throw new HttpsError('permission-denied','Test hesabı yetkili değil.');
 const wav=parseAudio(req.data?.wav);
 if(!wav)throw new HttpsError('invalid-argument','Geçersiz ses örneği.');
 try{
  // Reserve a globally bounded quota BEFORE contacting the provider.
  // No user UID/audio/text is written here. Fail closed on any DB failure.
  const day=new Date().toISOString().slice(0,10),ref=db.collection('_novaVoiceQuota').doc(day);
  await db.runTransaction(async tx=>{
   const snap=await tx.get(ref),d=snap.data()||{},now=Date.now();
   const count=d.count??0,last=d.last??0;
   if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(last)||last<0||count>=50||now-last<3000)
    throw new HttpsError('resource-exhausted','Test sınırı doldu veya çok sık istek gönderildi.');
   tx.set(ref,{count:count+1,last:now});
  });
  const text=await transcribe(wav,key.value());
  return {text};
 }catch(e){
  if(e instanceof HttpsError)throw e;
  throw new HttpsError('unavailable','Çevrimiçi ses motoru kullanılamıyor.');
 }finally{wav.fill(0);}
});

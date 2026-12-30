"""Run against served V30 web files with python playwright and Chromium.
All authentication, Firestore and native audio are test doubles, no real user data."""
import os, sys, time, json
from playwright.sync_api import sync_playwright
URL=os.environ.get("WASSGO_TEST_URL","http://127.0.0.1:8765/v30/www/")
MOCK="""(() => {
 const uid='localtest01',other='localtest02'; const listeners={}; let ids=0;
 window.testEvents={sent:[],app:null,voice:0,stops:0,spoken:[],cloud:0};
 const originalFetch=window.fetch.bind(window);window.fetch=async(url,opts)=>{if(url==='https://europe-west3-wassgo-3000.cloudfunctions.net/novaVoiceCompare'){testEvents.cloud++;return {ok:true,json:async()=>({result:{text:'aramaya aç'}})}}return originalFetch(url,opts)};
 const messages=[{id:'m1',data:{senderId:other,text:'Deneme mesajı',createdAt:1700000000000}}];
 const auth={addListener:async()=>({remove:async()=>{}}),getCurrentUser:async()=>({user:{uid,phoneNumber:'+900000000000'}}),signOut:async()=>{},getIdToken:async()=>({token:'mock-firebase-token'})};
 const db={addCollectionSnapshotListener:async(o,fn)=>{let id=String(++ids);listeners[id]=fn;queueMicrotask(()=>fn({snapshots:o.reference==='chats'?[{id:[uid,other].sort().join(':'),data:{members:[uid,other]}}]:messages}));return {callbackId:id}},removeSnapshotListener:async({callbackId})=>{delete listeners[callbackId]},getCollection:async()=>({snapshots:messages}),addDocument:async(o)=>{testEvents.sent.push(o)},setDocument:async()=>{}};
 let pendingSpeech=null; testEvents.resolveSystem=text=>{const resolve=pendingSpeech;pendingSpeech=null;resolve?.({matches:[text]})}; const speech={available:async()=>({available:true}),checkPermissions:async()=>({speechRecognition:'granted'}),requestPermissions:async()=>({speechRecognition:'granted'}),start:()=>{testEvents.voice++;return new Promise(resolve=>{pendingSpeech=resolve})},stop:async()=>{testEvents.stops++;const resolve=pendingSpeech;pendingSpeech=null;resolve?.({matches:[]})}};
 const playbackListeners=new Set();testEvents.emitPlayback=id=>playbackListeners.forEach(fn=>fn({id}));
 const tts={getSupportedLanguages:async()=>({languages:['tr-TR']}),addListener:async(name,fn)=>{if(name==='wassGoPlaybackStart')playbackListeners.add(fn);return {remove:async()=>playbackListeners.delete(fn)}},speak:async(o)=>{testEvents.spoken.push(o.text);const home=o.text.startsWith("Merhaba! Ben buradayım");if(home)await new Promise(r=>{testEvents.releaseHomeStart=r});testEvents.emitPlayback(o.wassGoSpeechId);if(home)await new Promise(r=>setTimeout(r,800))},stop:async()=>{}};
 const nativeListeners={};testEvents.emitNative=(name,e)=>(nativeListeners[name]||new Set()).forEach(fn=>fn(e));
 const native={prepare:async()=>{},start:async(o)=>{testEvents.capture={...o};return {source:o.source}},stop:async(o)=>{if(!o||o.session===testEvents.capture?.session)testEvents.capture=null},setArmed:async(o)=>{if(o.session===testEvents.capture?.session)testEvents.capture.armed=o.armed},setMode:async(o)=>{if(o.session===testEvents.capture?.session)testEvents.capture.mode=o.mode},addListener:async(name,fn)=>{const set=nativeListeners[name]??=new Set();set.add(fn);return {remove:async()=>set.delete(fn)}}};
 const labListeners=new Set();testEvents.emitLab=e=>labListeners.forEach(fn=>fn(e));const lab={start:async o=>{testEvents.lab={...o}},setTarget:async o=>{if(testEvents.lab?.session===o.session)testEvents.lab.target=o.target},stop:async o=>{if(testEvents.lab?.session===o.session)testEvents.lab=null},addListener:async(_,fn)=>{labListeners.add(fn);return {remove:async()=>labListeners.delete(fn)}}};
 const whisperListeners=new Set();testEvents.emitWhisper=e=>whisperListeners.forEach(fn=>fn(e));const whisper={start:async o=>{testEvents.whisper={...o}},mode:async o=>{if(testEvents.whisper?.session===o.session)testEvents.whisper.mode=o.mode},stop:async o=>{if(testEvents.whisper?.session===o.session)testEvents.whisper=null},addListener:async(_,fn)=>{whisperListeners.add(fn);return {remove:async()=>whisperListeners.delete(fn)}}};
 window.Capacitor={Plugins:{NovaWhisperLab:whisper,NovaKeywordLab:lab,FirebaseAuthentication:auth,FirebaseFirestore:db,SpeechRecognition:speech,TextToSpeech:tts,NovaSpeech:native,App:{addListener:async(_,fn)=>{testEvents.app=fn;return {remove:async()=>{}}}}}};
 if(!localStorage.getItem('wg:'+uid))localStorage.setItem('wg:'+uid,JSON.stringify({name:'Test',notes:['korunacak not'],memory:['korunacak hafıza'],greetOnOpen:false}));
 })();"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 context=browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,reduced_motion='reduce')
 context.add_init_script(MOCK)
 page=context.new_page(); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(URL);page.wait_for_function("state.ready && state.user && document.querySelector('#sampleChats .star-bubble')")
 assert page.locator('#sampleChats .star-bubble').count()>5
 assert page.evaluate("data.notes[0]")== 'korunacak not'
 if os.getenv('WASSGO_SCREENSHOT'):page.screenshot(path=os.environ['WASSGO_SCREENSHOT'])
 # Actual UI opened via the same brand action as V29, then actual Firestore mock.
 page.evaluate("render('inbox')");page.wait_for_selector('#chats .chatrow')
 page.locator('#chats .chatrow').first.click();page.wait_for_selector('#msg')
 page.locator('#msg').fill('Kaybolmaması gereken taslak')
 if os.getenv('WASSGO_BASELINE'):
  page.locator('#send').click();page.wait_for_function("testEvents.sent.length===1")
  assert not errors,errors
  print('V29 baseline smoke: PASS');browser.close();sys.exit()
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 assert page.locator('#msg').input_value()=='Kaybolmaması gereken taslak'
 assert page.evaluate("state.page")== 'thread'
 # process recreation/reload (not a live call recovery)
 page.reload();page.wait_for_selector('#msg');assert page.locator('#msg').input_value()=='Kaybolmaması gereken taslak'
 assert page.evaluate("data.memory[0]")=='korunacak hafıza'
 page.locator('#send').click();page.wait_for_function("testEvents.sent.length===1")
 assert page.evaluate("testEvents.sent[0].data.text")=='Kaybolmaması gereken taslak'
 assert page.locator('#msg').input_value()==''
 # Voice activity stops on background, resumes once on foreground.
 page.evaluate("()=>{render('assistant');void listen()}");page.wait_for_function("testEvents.voice===1")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:false})")
 page.wait_for_function("testEvents.stops===1")
 page.evaluate("testEvents.app({isActive:true});testEvents.app({isActive:true})")
 page.wait_for_function("testEvents.voice===2")
 assert page.evaluate("state.page")== 'assistant'
 assert page.evaluate("WassGoMic.owner()")=='assistant'
 page.evaluate("stopVoice();render('chat');v26OpenMessageTest()")
 page.wait_for_selector('#v26-message-host');page.wait_for_timeout(300)
 assert page.evaluate("!!document.querySelector('#v26-message-host').shadowRoot.querySelector('#fx')")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 assert page.locator('#v26-message-host').count()==1
 # Whisper experiment is isolated from all call/message actions.
 page.evaluate("v26Exit();render('calls')")
 page.locator('#whisperStart').click()
 page.wait_for_function("testEvents.whisper && WassGoMic.owner()==='diagnostic'")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'ready'})")
 page.locator('#whisperOnce').click()
 page.wait_for_function("testEvents.whisper.mode==='once' && !whisperLab.changing")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'onceResult',text:'aramayı aç',latencyMs:1000,gain:4,inputDb:-42})")
 assert page.locator('#whisperText').inner_text()=='aramayı aç'
 assert 'Komut eşleşti' in page.locator('#whisperDecision').inner_text()
 assert page.evaluate("callDemo===null && testEvents.sent.length===1 && testEvents.voice===2")
 assert page.evaluate("testEvents.cloud===0")
 page.locator('#whisperOnce').click()
 page.wait_for_function("testEvents.whisper.mode==='once' && !whisperLab.changing")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'onceResult',text:'',reason:'silence',decoded:false})")
 assert 'model çalıştırılmadı' in page.locator('#whisperDecision').inner_text()
 page.locator('#whisperOnce').click()
 page.wait_for_function("testEvents.whisper.mode==='once' && !whisperLab.changing")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'onceResult',text:'aç',uncertain:true})")
 assert 'komut kabul edilmedi' in page.locator('#whisperDecision').inner_text()
 page.locator('#whisperContinuous').click()
 page.wait_for_function("testEvents.whisper.mode==='continuous' && !whisperLab.changing")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'result',text:'mesajı oku'})")
 assert 'Komut yok' in page.locator('#whisperDecision').inner_text()
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'result',text:'tamam'})")
 assert 'Komut yok' in page.locator('#whisperDecision').inner_text()
 page.locator('#whisperPause').click()
 page.wait_for_function("whisperLab.mode==='idle' && !whisperLab.changing")
 page.locator('#whisperScope').select_option('message')
 page.locator('#whisperOnce').click()
 page.wait_for_function("testEvents.whisper.mode==='once' && !whisperLab.changing")
 page.evaluate("()=>testEvents.emitWhisper({session:testEvents.whisper.session,type:'onceResult',text:'mesajı oku'})")
 assert 'Komut eşleşti: Mesajı oku' in page.locator('#whisperDecision').inner_text()
 assert page.evaluate("testEvents.cloud===0 && callDemo===null && testEvents.sent.length===1")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 page.wait_for_function("!testEvents.whisper && WassGoMic.owner()===null")
 # Personal acoustic lab remains independent, uses one lease, and never dispatches.
 page.evaluate("render('calls')")
 page.locator('#keywordStart').click()
 page.wait_for_function("testEvents.lab && WassGoMic.owner()==='diagnostic'")
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'ready'})")
 # One press = one fixed sample, including explicit rejection with a reason.
 page.locator('#keywordAc').click()
 page.wait_for_function("testEvents.lab.target==='ac'")
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'recording',label:'ac',frames:120})")
 assert 'Şimdi söyle' in page.locator('#keywordStatus').inner_text()
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'enrolled',label:'ac',count:0,ready:false,accepted:false,reason:'silence',peakDb:-94,noiseDb:-95})")
 assert 'çok zayıf' in page.locator('#keywordSampleInfo').inner_text()
 for i in range(1,4):
  page.locator('#keywordAc').click()
  page.wait_for_function("keywordLab.target==='ac' && !keywordLab.changing")
  page.evaluate("(i)=>testEvents.emitLab({session:testEvents.lab.session,type:'enrolled',label:'ac',count:i,ready:false,accepted:true,peakDb:-50,noiseDb:-74})",i)
  assert f'{i}/3' in page.locator('#keywordAc').inner_text()
 for i in range(1,4):
  page.locator('#keywordOther').click()
  page.wait_for_function("keywordLab.target==='other' && !keywordLab.changing")
  page.evaluate("(i)=>testEvents.emitLab({session:testEvents.lab.session,type:'enrolled',label:'other',count:i,ready:i===3,accepted:true,peakDb:-50,noiseDb:-74})",i)
 page.locator('#keywordSingle').click()
 page.wait_for_function("keywordLab.target==='test_once' && !keywordLab.changing")
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'singlePrediction',label:'ac',distance:.1,limit:.2,peakDb:-50,noiseDb:-74,reason:''})")
 assert 'Aç' in page.locator('#keywordResult').inner_text()
 page.locator('#keywordTest').click()
 page.wait_for_function("testEvents.lab.target==='test'")
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'prediction',label:'',candidate:'ac',decisionReason:'negative_overlap',distance:.25,limit:.67,secondExample:.31,scores:{ac:.25,other:.26}})")
 assert 'Diğer ses' in page.locator('#keywordScores').inner_text()
 assert 'yeterli ayrım yok' in page.locator('#keywordReason').inner_text()
 page.evaluate("()=>testEvents.emitLab({session:testEvents.lab.session,type:'prediction',label:'ac',candidate:'ac',decisionReason:'',distance:.1,limit:.2,secondExample:.15,scores:{ac:.1,other:.65}})")
 assert 'Aç' in page.locator('#keywordResult').inner_text()
 assert page.evaluate("callDemo===null && testEvents.voice===2 && testEvents.sent.length===1")
 page.locator('#keywordPause').click()
 page.wait_for_function("keywordLab.target==='idle' && testEvents.lab.target==='idle'")
 assert '3/3' in page.locator('#keywordAc').inner_text()
 page.locator('#keywordTest').click()
 page.wait_for_function("keywordLab.target==='test' && testEvents.lab.target==='test'")

 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 page.wait_for_function("!testEvents.lab && WassGoMic.owner()===null && keywordLab===null")
 assert page.locator('#keywordTraining').is_hidden()
 # Diagnostics use the same exclusive microphone but never route commands.
 page.evaluate("render('calls')")
 page.locator('#micSource').select_option('recognition')
 page.locator('#micTestStart').click()
 page.wait_for_function("testEvents.capture?.mode==='diagnostic' && WassGoMic.owner()==='diagnostic'")
 page.evaluate("()=>{const session=testEvents.capture.session;testEvents.emitNative('voiceLevel',{session,inputDb:-62,outputDb:-42});testEvents.emitNative('result',{session,mode:'diagnostic',text:'aramayı aç',confidence:.96})}")
 assert page.locator('#micTranscript').inner_text()=='aramayı aç'
 assert '-62.0' in page.locator('#micRawText').inner_text()
 assert page.evaluate("callDemo===null")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 page.wait_for_function("WassGoMic.owner()===null && !testEvents.capture")
 # Compare system engine; it must not dispatch commands or overlap the local mic.
 page.locator('#micEngine').select_option('system')
 page.locator('#micTestStart').click()
 page.wait_for_function("testEvents.voice===3 && micDiagnostic?.systemActive")
 page.evaluate("()=>testEvents.resolveSystem('aramayı aç')")
 page.wait_for_function("WassGoMic.owner()===null")
 assert page.locator('#micSystemResult').inner_text()=='aramayı aç'
 assert page.evaluate("callDemo===null")
 page.locator('#micEngine').select_option('local')
 assert page.locator('#micLocalResult').inner_text()=='aramayı aç'
 page.locator('#micSource').select_option('mic')
 page.locator('#micProfile').select_option('whisper')
 page.locator('#micCalibrate').click()
 page.wait_for_function("micDiagnostic?.phase==='ambient'")
 page.evaluate("()=>{const session=testEvents.capture.session;for(let i=0;i<10;i++)testEvents.emitNative('voiceLevel',{session,inputDb:-75,outputDb:-75})}")
 page.wait_for_function("micDiagnostic?.phase==='speech'")
 page.evaluate("()=>{const session=testEvents.capture.session;for(let i=0;i<12;i++)testEvents.emitNative('voiceLevel',{session,inputDb:-52,outputDb:-30})}")
 page.wait_for_function("!micDiagnostic && data.voiceCalibrations?.mic?.ambientDb===-75")
 assert 'Fısıltı' in page.locator('#micCalInfo').inner_text()
 page.locator('#testIncoming').click()
 page.wait_for_function("callDemo && callDemo.recognizing && !callDemo.announcing")
 assert page.evaluate("testEvents.capture.source")== 'mic'
 assert page.evaluate("testEvents.capture.profile")== 'whisper'
 assert page.evaluate("testEvents.capture.ambientDb")== -75
 # All high-confidence ordinary/cross-scope phrases and weak commands are ignored.
 page.evaluate("()=>{const session=callDemo.speechSession;for(const text of ['mesajı oku','mesajı aç','tamam','anladım','mesajı kapat'])testEvents.emitNative('result',{session,mode:'call',text,confidence:.99});testEvents.emitNative('result',{session,mode:'call',text:'aç',confidence:.60});testEvents.emitNative('result',{session,mode:'message',text:'aç',confidence:1})}")
 assert page.evaluate("callDemo && callDemo.phase==='ringing'")
 page.evaluate("()=>testEvents.emitNative('result',{session:callDemo.speechSession,mode:'call',text:'aramayı aç',confidence:.96})")
 page.wait_for_selector('#callPanel')
 page.evaluate("()=>{const session=callDemo.speechSession;for(const text of ['tamam','anladım','mesajı kapat'])testEvents.emitNative('result',{session,mode:'call',text,confidence:.99})}")
 assert page.evaluate("callDemo && callDemo.phase==='connected'")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 assert page.evaluate("callDemo && callDemo.phase==='connected'")
 page.evaluate("cancelCallDemo(false)")
 assert page.locator('#callPanel').count()==0
 # Opt-in Android commands use the same exclusive lease and final results only.
 page.evaluate("render('calls')")
 page.locator('#commandEngine').select_option('system')
 page.locator('#testIncoming').click()
 page.wait_for_function("callDemo?.engine==='system' && callDemo.recognizing && !callDemo.announcing && testEvents.voice>=4")
 assert page.evaluate("!testEvents.capture && WassGoMic.owner()==='call-demo'")
 for phrase in ['mesajı oku','tamam','anladım']:
  count=page.evaluate("testEvents.voice")
  page.evaluate("(t)=>testEvents.resolveSystem(t)",phrase)
  page.wait_for_function("testEvents.voice>"+str(count))
  assert page.evaluate("callDemo.phase==='ringing'")
 count=page.evaluate("testEvents.voice")
 page.evaluate("()=>testEvents.resolveSystem('aç')")
 page.wait_for_selector('#callPanel')
 page.wait_for_function("testEvents.voice>"+str(count))
 page.evaluate("()=>testEvents.resolveSystem('kapat')")
 page.wait_for_function("!callDemo && !document.querySelector('#callPanel')")
 count=page.evaluate("testEvents.voice")
 page.evaluate("render('chat');v26OpenMessageTest()")
 page.wait_for_function("WassGoMic.owner()==='message-demo' && document.querySelector('#v26-message-host')?.shadowRoot.querySelector('#stage').dataset.state==='envelope'")
 page.wait_for_function("!speaking && testEvents.voice>"+str(count))
 page.evaluate("()=>testEvents.resolveSystem('aç')")
 page.wait_for_function("document.querySelector('#v26-message-host')?.shadowRoot.querySelector('#stage').dataset.state==='open'")
 page.evaluate("v26Exit()")
 page.wait_for_function("WassGoMic.owner()===null")
 assert page.evaluate("testEvents.sent.length===1")
 # Cold startup with a saved home: real greeting path drives the existing jaw rig.
 page.evaluate("data.greetOnOpen=true;data.quiet=false;save();render('chat');captureView()")
 page.emulate_media(reduced_motion='no-preference')
 page.reload();page.wait_for_function("state.ready && state.user && document.querySelector('#miniCat')")
 page.evaluate("()=>{window.jawFrames=[];const paint=WassGoHologram.paint;WassGoHologram.paint=(c,o)=>{if(c?.id==='miniCat')jawFrames.push(WassGoHologram.signals(o).mouth);return paint(c,o)}}")
 page.wait_for_function("testEvents.spoken.some(x=>x.startsWith('Merhaba! Ben buradayım'))",timeout=12000)
 page.wait_for_function("typeof testEvents.releaseHomeStart==='function'")
 assert page.evaluate("speaking && !mouthSpeaking && jawFrames.every(x=>x===0)")
 page.evaluate("testEvents.emitPlayback('stale-request')")
 assert page.evaluate("!mouthSpeaking")
 page.wait_for_timeout(300)
 assert page.evaluate("jawFrames.every(x=>x===0)")
 page.evaluate("()=>{testEvents.releaseHomeStart()}")
 page.wait_for_function("mouthSpeaking && jawFrames.some(x=>x>0)")
 page.wait_for_function("greeted && !speaking && !mouthSpeaking")
 page.wait_for_function("jawFrames.at(-1)===0")
 greeting_count=page.evaluate("testEvents.spoken.length")
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 page.wait_for_timeout(1200)
 assert page.evaluate("testEvents.spoken.length")==greeting_count
 assert page.evaluate("state.page")== 'chat'
 # Quiet mode must suppress initial greeting even on saved home.
 page.evaluate("data.quiet=true;save();captureView()")
 page.reload();page.wait_for_function("state.ready && state.user")
 page.wait_for_timeout(4800)
 assert page.evaluate("testEvents.spoken.length")==0
 assert page.evaluate("data.quiet")==True
 assert not errors,errors
 print('V30: profile, notes/memory, thread/draft, recreate, send, voice suspend/resume, hologram demo, mic diagnostic isolation, engine comparison, calibration and profile propagation, strict call commands, restored home greeting, jaw motion, warm resume, quiet mode: PASS')
 browser.close()

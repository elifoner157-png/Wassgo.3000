"""Run against served V30 web files with python playwright and Chromium.
All authentication, Firestore and native audio are test doubles, no real user data."""
import os, sys, time, json
from playwright.sync_api import sync_playwright
URL=os.environ.get("WASSGO_TEST_URL","http://127.0.0.1:8765/v30/www/")
MOCK="""(() => {
 const uid='localtest01',other='localtest02'; const listeners={}; let ids=0;
 window.testEvents={sent:[],app:null,voice:0,stops:0,spoken:[]};
 const messages=[{id:'m1',data:{senderId:other,text:'Deneme mesajı',createdAt:1700000000000}}];
 const auth={addListener:async()=>({remove:async()=>{}}),getCurrentUser:async()=>({user:{uid,phoneNumber:'+900000000000'}}),signOut:async()=>{}};
 const db={addCollectionSnapshotListener:async(o,fn)=>{let id=String(++ids);listeners[id]=fn;queueMicrotask(()=>fn({snapshots:o.reference==='chats'?[{id:[uid,other].sort().join(':'),data:{members:[uid,other]}}]:messages}));return {callbackId:id}},removeSnapshotListener:async({callbackId})=>{delete listeners[callbackId]},getCollection:async()=>({snapshots:messages}),addDocument:async(o)=>{testEvents.sent.push(o)},setDocument:async()=>{}};
 let pendingSpeech=null; const speech={available:async()=>({available:true}),checkPermissions:async()=>({speechRecognition:'granted'}),requestPermissions:async()=>({speechRecognition:'granted'}),start:()=>{testEvents.voice++;return new Promise(resolve=>{pendingSpeech=resolve})},stop:async()=>{testEvents.stops++;const resolve=pendingSpeech;pendingSpeech=null;resolve?.({matches:[]})}};
 const playbackListeners=new Set();testEvents.emitPlayback=id=>playbackListeners.forEach(fn=>fn({id}));
 const tts={getSupportedLanguages:async()=>({languages:['tr-TR']}),addListener:async(name,fn)=>{if(name==='wassGoPlaybackStart')playbackListeners.add(fn);return {remove:async()=>playbackListeners.delete(fn)}},speak:async(o)=>{testEvents.spoken.push(o.text);const home=o.text.startsWith("Merhaba! Ben buradayım");if(home)await new Promise(r=>{testEvents.releaseHomeStart=r});testEvents.emitPlayback(o.wassGoSpeechId);if(home)await new Promise(r=>setTimeout(r,800))},stop:async()=>{}};
 const native={prepare:async()=>{},start:async()=>{},stop:async()=>{},setArmed:async()=>{},setMode:async()=>{},addListener:async()=>({remove:async()=>{}})};
 window.Capacitor={Plugins:{FirebaseAuthentication:auth,FirebaseFirestore:db,SpeechRecognition:speech,TextToSpeech:tts,NovaSpeech:native,App:{addListener:async(_,fn)=>{testEvents.app=fn;return {remove:async()=>{}}}}}};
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
 page.evaluate("v26Exit();startTestCall()");page.wait_for_timeout(1500)
 assert page.evaluate("callDemo && callDemo.phase==='ringing'")
 page.evaluate("finishCallDecision(callDemo,'accept')")
 page.wait_for_selector('#callPanel')
 page.evaluate("testEvents.app({isActive:false});testEvents.app({isActive:true})")
 assert page.evaluate("callDemo && callDemo.phase==='connected'")
 page.evaluate("cancelCallDemo(false)")
 assert page.locator('#callPanel').count()==0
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
 print('V30: profile, notes/memory, thread/draft, recreate, send, voice suspend/resume, hologram demo, call demo, restored home greeting, jaw motion, warm resume, quiet mode: PASS')
 browser.close()

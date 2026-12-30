"""Apply the user-provided WassGo emblem to generated Android resources."""
from pathlib import Path
import base64, io, re, json
from PIL import Image
from xml.etree import ElementTree as ET
root=Path('android/app/src/main/res')
frames=json.loads(Path('branding/holograms.json').read_text())
out=Path('www/holograms');out.mkdir(parents=True,exist_ok=True)
for i,frame in enumerate(frames):
    raw=base64.b64decode(frame,validate=True)
    Image.open(io.BytesIO(raw)).verify()
    (out/f'cat-{i}.webp').write_bytes(raw)

atlas=base64.b64decode(Path('branding/cat-v7.webp.b64').read_text(),validate=True)
with Image.open(io.BytesIO(atlas)) as atlas_img:
    assert atlas_img.width % 4 == 0 and atlas_img.height % 3 == 0
    atlas_img.verify()
(out/'cat-v7.webp').write_bytes(atlas)

brand=json.loads(Path('branding/wassgo-v15-logo.json').read_text())
brandout=Path('www/branding')
brandout.mkdir(parents=True,exist_ok=True)
for key in ('emblem','wordmark'):
    raw=base64.b64decode(brand[key],validate=True)
    Image.open(io.BytesIO(raw)).verify()
    (brandout/f'wassgo-{key}.webp').write_bytes(raw)
emblem=Image.open(brandout/'wassgo-emblem.webp').convert('RGBA')
bg='#000000'
img=Image.new('RGB',(512,512),bg)
scaled=emblem.copy()
scaled.thumbnail((440,440),Image.Resampling.LANCZOS)
img.paste(scaled,((512-scaled.width)//2,(512-scaled.height)//2),scaled)
def centered(size, fraction):
    w,h=size
    result=Image.new('RGB',size,bg)
    edge=max(1,round(min(w,h)*fraction))
    icon=img.resize((edge,edge),Image.Resampling.LANCZOS)
    result.paste(icon,((w-edge)//2,(h-edge)//2))
    return result
for density,size,fg in [('mdpi',48,108),('hdpi',72,162),('xhdpi',96,216),('xxhdpi',144,324),('xxxhdpi',192,432)]:
    folder=root/('mipmap-'+density);folder.mkdir(parents=True,exist_ok=True)
    for name in ['ic_launcher','ic_launcher_round']:
        img.resize((size,size),Image.Resampling.LANCZOS).save(folder/(name+'.png'))
    centered((fg,fg),.62).save(folder/'ic_launcher_foreground.png')
    for name in ['ic_launcher','ic_launcher_round','ic_launcher_foreground']:
        (folder/(name+'.webp')).unlink(missing_ok=True)
# Use a dedicated adaptive icon background and splash icon.
values=root/'values';values.mkdir(parents=True,exist_ok=True)
(values/'wassgo_brand.xml').write_text('<resources><color name="wassgo_icon_background">#000000</color></resources>')
for folder in root.glob('mipmap-anydpi*'):
    for name in ['ic_launcher.xml','ic_launcher_round.xml']:
        path=folder/name
        if path.exists():
            path.write_text('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/wassgo_icon_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>')
for path in root.glob('drawable*/splash.png'):
    with Image.open(path) as old: size=old.size
    centered(size,.32).save(path)
drawable=root/'drawable';drawable.mkdir(parents=True,exist_ok=True)
centered((512,512),.58).save(drawable/'wassgo_splash.png')
nodpi=root/'drawable-nodpi'
nodpi.mkdir(parents=True,exist_ok=True)
for key in ('emblem','wordmark'):
    with Image.open(brandout/f'wassgo-{key}.webp') as art:
        art.save(nodpi/f'wassgo_launch_{key}.png')
for path in root.glob('values*/styles.xml'):
    tree=ET.parse(path)
    changed=False
    for style in tree.getroot().findall('style'):
        if style.get('name')=='AppTheme.NoActionBarLaunch':
            for key,value in {'windowSplashScreenBackground':'@color/wassgo_icon_background','windowSplashScreenAnimatedIcon':'@drawable/wassgo_splash'}.items():
                if not style.get('parent','').startswith('Theme.SplashScreen'): continue
                item=next((x for x in style.findall('item') if x.get('name')==key),None)
                if item is None: item=ET.SubElement(style,'item',{'name':key})
                item.text=value;changed=True
    if changed: tree.write(path,encoding='unicode')
gradle=Path('android/app/build.gradle')
s=gradle.read_text()
s=re.sub(r'(?m)^(\s*versionCode\s+)1\b',r'\g<1>45',s)
s=re.sub(r'(?m)^(\s*versionName\s+)"1\.0"',r'\g<1>"32.1"',s)
gradle.write_text(s)

# Explicit Android package visibility for voice engines and microphone recognition.
manifest=Path('android/app/src/main/AndroidManifest.xml')
ns='http://schemas.android.com/apk/res/android'
ET.register_namespace('android',ns)
tree=ET.parse(manifest)
mroot=tree.getroot()
queries=mroot.find('queries')
if queries is None: queries=ET.SubElement(mroot,'queries')
for action in ('android.intent.action.TTS_SERVICE','android.speech.RecognitionService'):
    if not any(e.get('{'+ns+'}name')==action for e in queries.findall('intent/action')):
        ET.SubElement(ET.SubElement(queries,'intent'),'action',{'{'+ns+'}name':action})
if not any(e.get('{'+ns+'}name')=='android.permission.RECORD_AUDIO' for e in mroot.findall('uses-permission')):
    ET.SubElement(mroot,'uses-permission',{'{'+ns+'}name':'android.permission.RECORD_AUDIO'})
tree.write(manifest,encoding='unicode')
# Make hardware volume buttons control media audio, without changing volume.
activity=Path('android/app/src/main/java/com/wassgo/mobile/MainActivity.java')
if activity.exists():
    (activity.parent/'WassGoLaunch.java').write_text(Path('branding/WassGoLaunch.java').read_text())
    code=activity.read_text()
    if 'onCreate(' not in code and 'extends BridgeActivity' in code:
        code=code.replace('extends BridgeActivity {', 'extends BridgeActivity {\n    @Override public void onCreate(android.os.Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);\n        if (savedInstanceState == null) WassGoLaunch.show(this);\n    }\n')
        activity.write_text(code)
    elif 'WassGoLaunch.show(this);' not in code:
        code,n=re.subn(r'(super\.onCreate\([^;]*\);)',r'\g<1>\n        WassGoLaunch.show(this);',code,count=1)
        if n!=1: raise RuntimeError('Cannot locate native launch hook')
        activity.write_text(code)
else:
    raise RuntimeError('MainActivity is missing')

# Original fictional hologram for local call simulation, no live camera or personal image.
test_media=Path('www/test-media')
test_media.mkdir(parents=True,exist_ok=True)
portrait=base64.b64decode(Path('branding/call-human.webp.b64').read_text().strip(),validate=True)
with Image.open(io.BytesIO(portrait)) as art:
    assert art.format == 'WEBP' and art.mode == 'RGBA'
    art.verify()
(test_media/'call-human.webp').write_bytes(portrait)

# V25: Native continuous offline Turkish speech input; no Android speech-intent beeps.
(activity.parent/'NovaSpeech.java').write_text(Path('branding/NovaSpeech.java').read_text())
(activity.parent/'NovaVoiceGain.java').write_text(Path('branding/NovaVoiceGain.java').read_text())
code=activity.read_text()
if 'registerPlugin(NovaSpeech.class)' not in code:
    code,n=re.subn(r'(super\.onCreate\([^;]*\);)',r'registerPlugin(NovaSpeech.class);\n        \g<1>',code,count=1)
    if n!=1: raise RuntimeError('Cannot register NovaSpeech')
    activity.write_text(code)
with gradle.open('a') as f:
    f.write("\n\ndependencies {\n    implementation 'com.alphacephei:vosk-android:0.3.75@aar'\n    implementation 'net.java.dev.jna:jna:5.18.1@aar'\n}\n")


# V31.4 independent, no-dependency acoustic command lab.
for name in ('NovaKeywordModel.java','NovaKeywordSegmenter.java','NovaKeywordLab.java','NovaKeywordSample.java'):
    (activity.parent/name).write_text(Path('branding',name).read_text())
code=activity.read_text()
if 'registerPlugin(NovaKeywordLab.class)' not in code:
    code,n=re.subn(r'(super\.onCreate\([^;]*\);)',r'registerPlugin(NovaKeywordLab.class);\n        \g<1>',code,count=1)
    if n!=1: raise RuntimeError('Cannot register NovaKeywordLab')
    activity.write_text(code)

# Experimental independent offline Whisper lab, official sherpa-onnx AAR.
for name in ('NovaWhisperLab.java','NovaWhisperInput.java','NovaQuietAudio.java','NovaWhisperGate.java'):
    (activity.parent/name).write_text(Path('branding',name).read_text())
code=activity.read_text()
if 'registerPlugin(NovaWhisperLab.class)' not in code:
    code,n=re.subn(r'(super\.onCreate\([^;]*\);)',r'registerPlugin(NovaWhisperLab.class);\n        \g<1>',code,count=1)
    if n!=1: raise RuntimeError('Cannot register NovaWhisperLab')
    activity.write_text(code)
with gradle.open('a') as f:
    f.write("\n\ndependencies {\n    implementation files('libs/sherpa-onnx-1.12.14.aar')\n    implementation 'org.jetbrains.kotlin:kotlin-stdlib:1.9.24'\n}\nandroid { androidResources { noCompress += ['onnx'] } }\n")

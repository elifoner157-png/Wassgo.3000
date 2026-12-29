"""Small Android-only extension to the existing TTS plugin.
Keep its existing speech, language selection and request completion behavior.
Fail the build if upstream structure changes rather than silently losing lip sync.
"""
from pathlib import Path

root = Path('node_modules/@capacitor-community/text-to-speech/android/src/main/java/com/getcapacitor/community/tts')

def replace(path, old, new):
    text = path.read_text()
    if new in text:
        return
    if text.count(old) != 1:
        raise RuntimeError(f'TTS playback hook: expected exactly one anchor in {path.name}')
    path.write_text(text.replace(old, new, 1))

replace(root / 'SpeakResultCallback.java', '    void onDone();',
        '    default void onPlaybackStart() {}\n    void onDone();')
replace(root / 'TextToSpeech.java', 'public void onStart(String utteranceId) {}',
        '''public void onStart(String utteranceId) {
                        SpeakResultCallback callback = requests.get(utteranceId);
                        if (callback != null) callback.onPlaybackStart();
                    }''')
replace(root / 'TextToSpeechPlugin.java', '        SpeakResultCallback resultCallback = new SpeakResultCallback() {',
        '''        final String wassGoSpeechId = call.getString("wassGoSpeechId", "");
        SpeakResultCallback resultCallback = new SpeakResultCallback() {
            @Override
            public void onPlaybackStart() {
                if (wassGoSpeechId != null && !wassGoSpeechId.isEmpty()) {
                    JSObject event = new JSObject();
                    event.put("id", wassGoSpeechId);
                    notifyListeners("wassGoPlaybackStart", event);
                }
            }
''')
print("WassGo Android TTS playback-start hook ready")

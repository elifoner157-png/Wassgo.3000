"""Actual model inference using synthetic Turkish speech, NOT a whisper benchmark."""
from pathlib import Path
import sys, subprocess, tempfile, wave, re
import numpy as np
import sherpa_onnx
model=Path(sys.argv[1])
prefix='base' if (model/'base-encoder.int8.onnx').is_file() else 'tiny'
rec=sherpa_onnx.OfflineRecognizer.from_whisper(
    encoder=str(model/(prefix+'-encoder.int8.onnx')), decoder=str(model/(prefix+'-decoder.int8.onnx')),
    tokens=str(model/(prefix+'-tokens.txt')), language='tr', task='transcribe', num_threads=2, tail_paddings=3000 if prefix=='base' else 1000)
out=[]
with tempfile.TemporaryDirectory() as tmp:
    for phrase in ['Merhaba, nasılsınız?', 'Aramayı aç', 'Mesajı oku', 'Tamam', 'Aç', 'Kapat', 'Oku', 'Aramayı kapat', 'Anladım']:
        wav=Path(tmp)/'speech.wav'
        subprocess.run(['espeak-ng','-v','tr','-s','135','-w',str(wav),phrase],check=True)
        with wave.open(str(wav),'rb') as f:
            assert f.getsampwidth()==2 and f.getnchannels()==1
            rate=f.getframerate()
            audio=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(np.float32)/32768
        for scale in [1,.08]:
            stream=rec.create_stream()
            stream.accept_waveform(rate,audio*scale)
            rec.decode_stream(stream)
            text=stream.result.text.strip()
            print(f'{prefix} {phrase!r} gain={scale}: {text!r}',flush=True)
            out.append(text)
assert any(out), 'Model produced no text in the synthetic speech smoke test.'
print('Model inference completed. Attenuated TTS is not natural whispered Turkish; results are not a device accuracy claim.')

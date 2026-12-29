"""Decode existing artwork for the isolated test server; no Android or credentials."""
from pathlib import Path
import base64,json
root=Path(__file__).resolve().parent.parent
branding=root/'branding';www=root/'www'
for name in ('holograms','branding','test-media'):(www/name).mkdir(exist_ok=True)
for i,item in enumerate(json.loads((branding/'holograms.json').read_text())):
 (www/'holograms'/f'cat-{i}.webp').write_bytes(base64.b64decode(item))
(www/'holograms/cat-v7.webp').write_bytes(base64.b64decode((branding/'cat-v7.webp.b64').read_text()))
for key,item in json.loads((branding/'wassgo-v15-logo.json').read_text()).items():
 if key in ('emblem','wordmark'):(www/'branding'/f'wassgo-{key}.webp').write_bytes(base64.b64decode(item))
(www/'test-media/call-human.webp').write_bytes(base64.b64decode((branding/'call-human.webp.b64').read_text()))

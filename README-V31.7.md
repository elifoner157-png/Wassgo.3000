# WassGo V31.7 — Offline Whisper Tiny lab

V31.6 personal templates failed to separate actual whispered Turkish words. This adds a separate general-purpose pretrained multilingual ASR: Whisper Tiny, quantized ONNX, via sherpa-onnx Android AAR 1.12.14. It is not a model trained specifically for whispered Turkish.

The existing personal lab, Vosk and Android recognition, call/message code, Firebase, package identity, signing and Nova assets are preserved.

Aramalar > Nova · Yapay zekâ ses testi. Start the model/microphone, wait for ready. No enrollment required. Use single 2.4-second sample first; continuous test is optional. The same AudioRecord session remains open; capture and decoding have separate workers, and new speech while busy may be dropped. Pause or end the diagnostic anytime. Audio and text are not saved or transmitted. No dispatch of call/message actions occurs, even on a recognized command. Whisper may hallucinate text, especially on noise, so neither output nor a broad match is proof of a safe command. Application audio enhancement is bounded; raw comparison is available. Only Android OS permission indicators may appear; app does not invoke SpeechRecognizer.start or TTS in this lab.

The bundled model uses a pinned HF revision and verified model-weight SHA-256 values. AAR has a verified release digest. Model files add approximately 104 MB uncompressed, runtime AAR about 40 MB before APK packaging. The resulting APK size and mobile inference performance require measurement. Added license notices; review all transitive licenses before commercial distribution.

CI runs Java PCM/unit tests, mock web regression, and actual offline model inference over synthetic Turkish speech and attenuated copies. Attenuation is not natural whispered speech. The real phone's normal/low/whisper accuracy, processing latency and false accepts are unverified. Do not integrate into commands before actual device validation.

Upstream:
- https://github.com/k2-fsa/sherpa-onnx/releases/tag/v1.12.14
- https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny/tree/18e7b4cce9526312a66981ec3af7b9446b70db66
- https://github.com/openai/whisper/blob/main/model-card.md

Version 31.7 / versionCode 41.

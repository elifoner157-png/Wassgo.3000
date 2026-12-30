#!/usr/bin/env bash
set -euo pipefail
LIB=android/app/libs
MODEL=android/app/src/main/assets/nova-whisper-tiny
mkdir -p "$LIB" "$MODEL"
fetch(){ curl --fail --location --retry 3 --max-time 240 "$1" -o "$2"; }
fetch https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.14/sherpa-onnx-1.12.14.aar "$LIB/sherpa-onnx-1.12.14.aar"
echo "5a629a899888cb2760e245d9d5340858b15591aee7fa13644cf57199ff2829b9  $LIB/sherpa-onnx-1.12.14.aar" | sha256sum -c -
BASE=https://huggingface.co/csukuangfj/sherpa-onnx-whisper-tiny/resolve/18e7b4cce9526312a66981ec3af7b9446b70db66
for file in tiny-encoder.int8.onnx tiny-decoder.int8.onnx tiny-tokens.txt; do fetch "$BASE/$file" "$MODEL/$file"; done
echo "dd5531121627e7e184a6b8f6a6e353edf39b40e328032dfdc146b5a359a3e3d0  $MODEL/tiny-encoder.int8.onnx" | sha256sum -c -
echo "dd29c14f2104c14c3aca7dc8e13308190bbe4c65be21c82f4b86a27d8326b26b  $MODEL/tiny-decoder.int8.onnx" | sha256sum -c -
# Pinned immutable token file; reject an incomplete or HTML download.
test "$(wc -l < "$MODEL/tiny-tokens.txt")" -gt 50000
fetch https://raw.githubusercontent.com/k2-fsa/sherpa-onnx/v1.12.14/LICENSE "$MODEL/LICENSE-sherpa-onnx.txt"
fetch https://raw.githubusercontent.com/openai/whisper/v20240930/LICENSE "$MODEL/LICENSE-Whisper.txt"
fetch https://raw.githubusercontent.com/microsoft/onnxruntime/v1.17.1/LICENSE "$MODEL/LICENSE-onnxruntime.txt"
fetch https://raw.githubusercontent.com/microsoft/onnxruntime/v1.17.1/ThirdPartyNotices.txt "$MODEL/ThirdPartyNotices-onnxruntime.txt"
unzip -l "$LIB/sherpa-onnx-1.12.14.aar" | grep -E 'classes.jar|arm64-v8a/libsherpa-onnx-jni.so'
du -sh "$MODEL" "$LIB/sherpa-onnx-1.12.14.aar"

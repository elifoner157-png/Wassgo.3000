#!/usr/bin/env bash
set -euo pipefail
LIB=android/app/libs
MODEL=android/app/src/main/assets/nova-whisper-base
mkdir -p "$LIB" "$MODEL"
fetch(){ curl --fail --location --retry 3 --max-time 240 "$1" -o "$2"; }
fetch https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.14/sherpa-onnx-1.12.14.aar "$LIB/sherpa-onnx-1.12.14.aar"
echo "5a629a899888cb2760e245d9d5340858b15591aee7fa13644cf57199ff2829b9  $LIB/sherpa-onnx-1.12.14.aar" | sha256sum -c -
BASE=https://huggingface.co/csukuangfj/sherpa-onnx-whisper-base/resolve/6f206f1026e02af895e960246e640e1330c80b66
for file in base-encoder.int8.onnx base-decoder.int8.onnx base-tokens.txt; do fetch "$BASE/$file" "$MODEL/$file"; done
echo "4d4f791511471e84c3ca899446813a5beb1ceae59d69b98724fff6e0c36580f6  $MODEL/base-encoder.int8.onnx" | sha256sum -c -
echo "ff59fd1a65d7c9d9187c21127dc20b67b83857462979da90eaced7f0ef64fb9b  $MODEL/base-decoder.int8.onnx" | sha256sum -c -
# Pinned immutable token file; reject an incomplete or HTML download.
test "$(wc -l < "$MODEL/base-tokens.txt")" -gt 50000
fetch https://raw.githubusercontent.com/k2-fsa/sherpa-onnx/v1.12.14/LICENSE "$MODEL/LICENSE-sherpa-onnx.txt"
fetch https://raw.githubusercontent.com/openai/whisper/v20240930/LICENSE "$MODEL/LICENSE-Whisper.txt"
fetch https://raw.githubusercontent.com/microsoft/onnxruntime/v1.17.1/LICENSE "$MODEL/LICENSE-onnxruntime.txt"
fetch https://raw.githubusercontent.com/microsoft/onnxruntime/v1.17.1/ThirdPartyNotices.txt "$MODEL/ThirdPartyNotices-onnxruntime.txt"
unzip -l "$LIB/sherpa-onnx-1.12.14.aar" | grep -E 'classes.jar|arm64-v8a/libsherpa-onnx-jni.so'
du -sh "$MODEL" "$LIB/sherpa-onnx-1.12.14.aar"

#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-/usr/local/lib/android/sdk}"
TOOLS="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-35/android.jar"
test -f "$JAR"
mkdir -p build/classes build/dex
javac -source 8 -target 8 -bootclasspath "$JAR" -d build/classes src/MainActivity.java
"$TOOLS/d8" --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -type f -name '*.class')
"$TOOLS/aapt2" link -o build/unsigned.apk --manifest AndroidManifest.xml -I "$JAR" -A assets
(cd build/dex && zip -q -j ../unsigned.apk classes.dex)
"$TOOLS/zipalign" -f 4 build/unsigned.apk build/aligned.apk
umask 077
printf '%s' "$KEYSTORE_BASE64" | base64 -d > "$RUNNER_TEMP/nova-pilot.jks"
trap 'rm -f "$RUNNER_TEMP/nova-pilot.jks"' EXIT
"$TOOLS/apksigner" sign --ks "$RUNNER_TEMP/nova-pilot.jks" --ks-key-alias wassgo --ks-pass env:KEYSTORE_PASSWORD --key-pass env:KEYSTORE_PASSWORD --out Nova-Fisilti-Testi.apk build/aligned.apk
"$TOOLS/apksigner" verify --print-certs Nova-Fisilti-Testi.apk
"$TOOLS/aapt2" dump badging Nova-Fisilti-Testi.apk

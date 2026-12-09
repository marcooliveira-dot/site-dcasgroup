#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
ANDROID_JAR="${ANDROID_JAR:-$SDK/platforms/android-35/android.jar}"
TOOLS="${BUILD_TOOLS_DIR:-$SDK/build-tools/35.0.0}"
JAVA_BIN="${JAVA_HOME:?Defina JAVA_HOME para um JDK 17}/bin"
OUT="$ROOT/build"
: "${DCAS_KEYSTORE:?Defina DCAS_KEYSTORE para a chave de assinatura}"
: "${DCAS_STORE_PASS_FILE:?Defina DCAS_STORE_PASS_FILE para o arquivo privado da senha}"
export PATH="$JAVA_BIN:$PATH"
for tool in aapt2 d8 zipalign apksigner; do test -x "$TOOLS/$tool" || { echo "Ferramenta ausente: $TOOLS/$tool" >&2; exit 1; }; done
test -f "$ANDROID_JAR"
rm -rf "$OUT"
mkdir -p "$OUT/generated" "$OUT/classes" "$OUT/dex" "$OUT/tests"
"$JAVA_BIN/javac" --release 8 -encoding UTF-8 -d "$OUT/tests" "$ROOT/app/src/main/java/com/dcasgroup/quiosque/PinCodec.java" "$ROOT/app/src/main/java/com/dcasgroup/quiosque/NavigationPolicy.java" "$ROOT/tests/CoreTest.java"
"$JAVA_BIN/java" -cp "$OUT/tests" CoreTest
"$TOOLS/aapt2" compile --dir "$ROOT/app/src/main/res" -o "$OUT/resources.zip"
"$TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest "$ROOT/app/src/main/AndroidManifest.xml" --java "$OUT/generated" --auto-add-overlay -o "$OUT/resources.ap_" "$OUT/resources.zip"
find "$ROOT/app/src/main/java" "$OUT/generated" -name '*.java' > "$OUT/sources.txt"
"$JAVA_BIN/javac" --release 8 -encoding UTF-8 -classpath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"
"$JAVA_BIN/jar" cf "$OUT/classes.jar" -C "$OUT/classes" .
"$TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$OUT/dex" "$OUT/classes.jar"
cp "$OUT/resources.ap_" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q "$OUT/unsigned.apk" classes*.dex)
"$TOOLS/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
"$TOOLS/apksigner" sign --ks "$DCAS_KEYSTORE" --ks-key-alias dcas-kiosk --ks-pass "file:$DCAS_STORE_PASS_FILE" --v4-signing-enabled false --out "$OUT/DCAS-Quiosque-1.2.0.apk" "$OUT/aligned.apk"
"$TOOLS/apksigner" verify --verbose --print-certs "$OUT/DCAS-Quiosque-1.2.0.apk"
"$TOOLS/zipalign" -c 4 "$OUT/DCAS-Quiosque-1.2.0.apk"
echo "APK pronto: $OUT/DCAS-Quiosque-1.2.0.apk"

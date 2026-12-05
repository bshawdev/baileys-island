#!/bin/bash
# Builds BaileysIsland.apk on a GitHub runner (Android SDK is preinstalled there).
set -euo pipefail
OUT="${GITHUB_OUTPUT:-/dev/null}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
BT="$SDK/build-tools/$(ls "$SDK/build-tools" | sort -V | tail -1)"
PLAT="$SDK/platforms/$(ls "$SDK/platforms" | grep -E '^android-[0-9]+$' | sort -t- -k2 -n | tail -1)"
JAR="$PLAT/android.jar"
echo "build-tools: $BT"; echo "platform: $PLAT"
VC="${GITHUB_RUN_NUMBER:-1}"
W=android-build; rm -rf "$W"
mkdir -p "$W/res/values" "$W/res/mipmap-xxxhdpi" "$W/assets" "$W/src/com/shawfamily/baileysisland" "$W/classes" "$W/dex"
cat > "$W/res/values/strings.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources><string name="app_name">Bailey\'s Island</string></resources>
XML
cp icon-512.png "$W/res/mipmap-xxxhdpi/ic_launcher.png"
cp android/play.html "$W/assets/index.html"
cp android/MainActivity.java "$W/src/com/shawfamily/baileysisland/"
"$BT/aapt2" compile --dir "$W/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest android/AndroidManifest.xml -R "$W/res.zip" -A "$W/assets" \
  --min-sdk-version 22 --target-sdk-version 30 --version-code "$VC" --version-name "1.$VC"
javac --release 8 -nowarn -cp "$JAR" -d "$W/classes" $(find "$W/src" -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 22 --output "$W/dex" $(find "$W/classes" -name '*.class')
cp "$W/base.apk" "$W/unsigned.apk"
(cd "$W/dex" && zip -q -j "../unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$W/unsigned.apk" "$W/aligned.apk"
if [ -z "${KS_B64:-}" ]; then
  echo "App compiled OK. No signing key yet: add the ANDROID_KEYSTORE_B64 secret, then run this again."
  echo "built=false" >> "$OUT"; exit 0
fi
echo "$KS_B64" | base64 -d > "$W/key.p12"
"$BT/apksigner" sign --ks "$W/key.p12" --ks-type PKCS12 --ks-pass env:KS_PASS --ks-key-alias bi --out "$W/BaileysIsland.apk" "$W/aligned.apk"
rm -f "$W/key.p12"
"$BT/apksigner" verify --verbose "$W/BaileysIsland.apk"
ls -la "$W/BaileysIsland.apk"
echo "built=true" >> "$OUT"

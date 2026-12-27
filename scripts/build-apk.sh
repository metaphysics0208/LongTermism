#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}
bt=${BUILD_TOOLS:-"$sdk/build-tools/35.0.0"}
api=${ANDROID_JAR:-"$sdk/platforms/android-35/android.jar"}
main=app/src/main
mkdir -p build
build="$(mktemp -d "$PWD/build/stage.XXXXXXXX")"
mkdir -p "$build"/{gen,classes,dex} build
"$bt/aapt2" compile --dir "$main/res" -o "$build/resources.zip"
sed 's/<manifest /<manifest package="cn.wuji.ledger" /' "$main/AndroidManifest.xml" >"$build/AndroidManifest.xml"
"$bt/aapt2" link -o "$build/base.apk" -I "$api" --manifest "$build/AndroidManifest.xml" --java "$build/gen" "$build/resources.zip" -A "$main/assets"
find "$main/java" "$build/gen" -name '*.java' >"$build/sources"
if [[ -n "${ECJ_JAR:-}" ]]; then
  java -jar "$ECJ_JAR" -proc:none -1.8 -encoding UTF-8 -bootclasspath "$api:$bt/core-lambda-stubs.jar" -d "$build/classes" "@$build/sources"
else
  javac -source 8 -target 8 -encoding UTF-8 -bootclasspath "$api:$bt/core-lambda-stubs.jar" -d "$build/classes" "@$build/sources"
fi
(cd "$build/classes"; zip -qr "$build/classes.jar" .)
"$bt/d8" --min-api 26 --lib "$api" --output "$build/dex" "$build/classes.jar"
(cd "$build/dex"; zip -q "$build/base.apk" classes.dex)
"$bt/zipalign" -f -p 4 "$build/base.apk" "$build/aligned.apk"
key=${SIGNING_KEY:-"$PWD/build/local.p12"}
if [[ -z "${WUJI_PASS:-}" && -z "${SIGNING_KEY:-}" ]];then export WUJI_PASS=android;fi
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -alias wuji -keyalg RSA -keysize 3072 -keystore "$key" -storetype PKCS12 -storepass:env WUJI_PASS -validity 10000 -dname "CN=WuJi Android, O=WuJi"
fi
"$bt/apksigner" sign --ks "$key" --ks-pass env:WUJI_PASS --out build/WuJi.apk "$build/aligned.apk"
"$bt/apksigner" verify --verbose build/WuJi.apk
"$bt/zipalign" -c 4 build/WuJi.apk
"$bt/aapt" dump badging build/WuJi.apk | sed -n "1,15p"

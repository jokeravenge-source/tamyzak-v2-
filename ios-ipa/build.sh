#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
build_dir="$PWD/ios-ipa-out"
app="$build_dir/Payload/Tamayzak.app"
icons="$build_dir/Assets.xcassets"
sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
sdk_version="$(xcrun --sdk iphoneos --show-sdk-version)"
mkdir -p "$app" "$icons/AppIcon.appiconset"
sips --resampleHeightWidth 1024 1024 public/app-icon-512.png --out "$icons/AppIcon.appiconset/AppIcon.png" >/dev/null
cat > "$icons/Contents.json" <<'JSON'
{"info":{"author":"xcode","version":1}}
JSON
cat > "$icons/AppIcon.appiconset/Contents.json" <<'JSON'
{"images":[{"filename":"AppIcon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}
JSON
xcrun --sdk iphoneos actool --compile "$app" --platform iphoneos --minimum-deployment-target 16.0 \
  --target-device iphone --app-icon AppIcon --output-format human-readable-text \
  --output-partial-info-plist "$build_dir/asset-info.plist" "$icons"
xcrun --sdk iphoneos swiftc -parse-as-library -O -target arm64-apple-ios16.0 -sdk "$sdk" \
  -framework UIKit -framework SafariServices -framework WebKit ios-ipa/App.swift -o "$app/Tamayzak"
python3 - "$app" "$build_dir/asset-info.plist" "$sdk_version" <<'PY'
import pathlib, plistlib, sys
app, asset_info, sdk = sys.argv[1:]
with open(asset_info, 'rb') as f:
    icons = plistlib.load(f)
info = {
    **icons,
    'CFBundleDevelopmentRegion': 'ar',
    'CFBundleLocalizations': ['ar', 'en'],
    'CFBundleDisplayName': 'تميّزك',
    'CFBundleName': 'Tamayzak',
    'CFBundleExecutable': 'Tamayzak',
    'CFBundleIdentifier': 'site.tamyazak.study',
    'CFBundlePackageType': 'APPL',
    'CFBundleShortVersionString': '1.0',
    'CFBundleVersion': '1',
    'CFBundleInfoDictionaryVersion': '6.0',
    'CFBundleSupportedPlatforms': ['iPhoneOS'],
    'LSRequiresIPhoneOS': True,
    'MinimumOSVersion': '16.0',
    'DTPlatformName': 'iphoneos',
    'DTSDKName': 'iphoneos' + sdk,
    'UIDeviceFamily': [1],
    'UIApplicationSceneManifest': {'UIApplicationSupportsMultipleScenes': False},
    'UILaunchScreen': {},
    'UISupportedInterfaceOrientations': ['UIInterfaceOrientationPortrait'],
    'NSCameraUsageDescription': 'استخدم الكاميرا لتصوير سؤال أو ورقة دراسية داخل تميّزك.',
    'NSMicrophoneUsageDescription': 'استخدم الميكروفون عند اختيار الإدخال الصوتي داخل تميّزك.',
}
with open(pathlib.Path(app, 'Info.plist'), 'wb') as f:
    plistlib.dump(info, f, fmt=plistlib.FMT_XML)
PY
xcrun lipo -verify_arch arm64 "$app/Tamayzak"
xcrun vtool -show-build "$app/Tamayzak"
plutil -lint "$app/Info.plist"
(
    cd "$build_dir"
    zip -qry Tamayzak-Unsigned.ipa Payload
    unzip -tq Tamayzak-Unsigned.ipa
)
xcrun dwarfdump --uuid "$app/Tamayzak"

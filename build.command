#!/bin/zsh
set -eu
cd "${0:A:h}"
base=$(/usr/bin/mktemp -d /private/tmp/worknote-build.XXXXXXXX)
if [[ "${1:-}" == "--test" || "${1:-}" == "--integration" ]]; then
    name="工作小记测试"
    ident="local.worknote.macos.test"
    output="$base"
    printf 'var config = {name:"%s", hour:30000, later:8000, folder:"%s/测试记录"};\n' "$name" "$base" > "$base/bundle.js"
else
    name="工作小记"
    ident="local.worknote.macos"
    output="$PWD"
    printf 'var config = {name:"%s", hour:3600000, later:600000, folder:null};\n' "$name" > "$base/bundle.js"
fi
/bin/cat src/core.js src/storage.js src/ui.js >> "$base/bundle.js"
if [[ "${1:-}" == "--integration" ]]; then
    /usr/bin/sed -i "" "s/hour:30000, later:8000/hour:2300, later:1000/" "$base/bundle.js"
    /bin/cat tests/integration.js >> "$base/bundle.js"
else
    /bin/cat src/main.js >> "$base/bundle.js"
fi
bundle="$base/$name.app"
/usr/bin/osacompile -l JavaScript -s -o "$bundle" "$base/bundle.js"
plist="$bundle/Contents/Info.plist"
for key in NSAppleEventsUsageDescription NSAppleMusicUsageDescription NSCalendarsUsageDescription NSCameraUsageDescription NSContactsUsageDescription NSHomeKitUsageDescription NSMicrophoneUsageDescription NSPhotoLibraryUsageDescription NSRemindersUsageDescription NSSiriUsageDescription NSSystemAdministrationUsageDescription LSRequiresCarbon CFBundleIconName; do
    /usr/bin/plutil -remove "$key" "$plist" 2>/dev/null || true
done
/usr/bin/plutil -replace CFBundleIdentifier -string "$ident" "$plist"
/usr/bin/plutil -replace CFBundleDisplayName -string "$name" "$plist"
/usr/bin/plutil -replace CFBundleShortVersionString -string 1.0.0 "$plist"
/usr/bin/plutil -replace CFBundleVersion -string 1 "$plist"
/usr/bin/plutil -replace CFBundleDevelopmentRegion -string zh_CN "$plist"
/usr/bin/plutil -replace LSUIElement -bool YES "$plist"
/usr/bin/plutil -replace LSMultipleInstancesProhibited -bool YES "$plist"
/usr/bin/plutil -replace NSHighResolutionCapable -bool YES "$plist"
if [[ -f WorkNote.icns ]]; then
    /bin/cp WorkNote.icns "$bundle/Contents/Resources/WorkNote.icns"
    /usr/bin/plutil -replace CFBundleIconFile -string WorkNote.icns "$plist"
fi
/usr/bin/codesign --force --sign - "$bundle"
/usr/bin/codesign --verify --strict "$bundle"
if [[ "$base" != "$output" ]]; then
    if [[ -e "$output/$name.app" ]]; then
        /bin/mv "$output/$name.app" "$base/Previous.app"
    fi
    /bin/mv "$bundle" "$output/"
fi
printf '%s\n' "$output/$name.app"

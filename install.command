#!/bin/zsh
set -eu
cd "${0:A:h}"
sourceApp="$PWD/工作小记.app"
target="$HOME/Applications/工作小记.app"
if [[ -e "$target" || -L "$target" ]]; then
    echo "已存在同名应用，未覆盖：$target" >&2
    exit 1
fi
/usr/bin/codesign --verify --strict "$sourceApp"
[[ "$(/usr/bin/plutil -extract CFBundleIdentifier raw "$sourceApp/Contents/Info.plist")" == local.worknote.macos ]]
/bin/mkdir -p "$HOME/Applications"
/usr/bin/ditto "$sourceApp" "$target"
/usr/bin/codesign --verify --strict "$target"
/usr/bin/open "$target"
printf '已安装 %s\n' "$target"

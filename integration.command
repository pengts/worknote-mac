#!/bin/zsh
set -eu
cd "${0:A:h}"
bundle=$(./build.command --integration)
printf 'Testing %s\n' "$bundle"
"$bundle/Contents/MacOS/applet"
grep -q 'PASS all integration checks' "${bundle:h}/测试记录-result-5.txt"

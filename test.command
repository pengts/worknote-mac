#!/bin/zsh
set -eu
cd "${0:A:h}"
tmp=$(/usr/bin/mktemp -d "${TMPDIR:-/tmp}/worknote-unit.XXXXXXXX")
/bin/cat src/core.js src/storage.js tests/test.js > "$tmp/test.js"
/usr/bin/osascript -l JavaScript "$tmp/test.js" "$tmp/isolated"

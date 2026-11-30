#!/bin/bash
# Assemble the static site into $1, stamping every module/css URL with ?v=$2 so a redeploy never mixes old and new modules.
set -euo pipefail
OUT="${1:?out dir}"; V="${2:-dev}"
rm -rf "$OUT"; mkdir -p "$OUT"
cp -r index.html .nojekyll "$OUT"/
for d in css js assets; do [ -d "$d" ] && cp -r "$d" "$OUT"/ || true; done
find "$OUT" \( -name '*.js' -o -name '*.html' \) -print0 | xargs -0 sed -i -E "s#\.(js|css)(['\"\`])#.\1?v=$V\2#g"
echo "built $OUT (v=$V)"

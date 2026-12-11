#!/bin/sh
# src 폴더의 조각을 합쳐 index.html 하나로 만듭니다
cd "$(dirname "$0")"
OUT=${1:-index.html}
python3 tools/pack_art.py || echo "const ART_DATA={};" > src/art.js
python3 tools/pack_bgm.py || echo "const BGM_DATA={};" > src/bgm.js
node tools/pack_ox.js || echo "const OX_QUIZ={};" > src/ox.js
{
echo '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">'
echo '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">'
echo '<title>모여봐요 과학의숲 2</title><style>'
cat src/style.css src/theme.css src/frost.css
echo '</style></head><body class="th-frost">'
cat src/body.html
echo '<script>'
cat src/data.js
cat src/ox.js
cat src/art.js
cat src/bgm.js
cat src/game.js
echo '</script></body></html>'
} > "$OUT"
echo "built $OUT ($(wc -c < "$OUT") bytes)"

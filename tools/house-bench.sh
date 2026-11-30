#!/bin/sh
# Counts what the houses draw at three fixed views, with screenshots:
#   tools/house-bench.sh <prefix>
p=${1:-b}
v() { echo "return (await import('/tools/house-count.js')).view('$1')"; }
start=$(date +%s)
node tools/shot.js \
  --js "$(v street)" --out shots/$p-street.png \
  --js "$(v townhall)" --out shots/$p-townhall.png \
  --js "$(v above)" --out shots/$p-above.png
echo "took $(( $(date +%s) - start )) s"

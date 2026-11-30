#!/bin/sh
# Plant cost and screenshots at the standard views: tools/veg.sh <prefix>
p=${1:-veg}
v() { echo "return (await import('/tools/veg.js')).view('$1')"; }
node tools/shot.js \
  --js "$(v edge)" --out shots/$p-edge.png \
  --js "$(v forest)" --out shots/$p-forest.png \
  --js "$(v meadow)" --out shots/$p-meadow.png \
  --js "$(v street)" --out shots/$p-street.png \
  --js "$(v above)" --out shots/$p-above.png 2>&1 | grep -v "Failed to load resource"

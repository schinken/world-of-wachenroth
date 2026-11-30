#!/bin/sh
# Close views of the rivers, a stream and a ditch: tools/water-views.sh <prefix>
p=${1:-w}
v() { echo "const [x,y]=world.freeSpot($1,$2,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=$3; wow.view.pitch=$4; wow.view.dist=$5;"; }
node tools/shot.js \
  --js "$(v 1814 1082 0.5 0.35 14)" --out shots/$p-river.png \
  --js "$(v 2206 1015 2.0 0.5 30)" --out shots/$p-river2.png \
  --js "$(v 500 1282 1.0 0.35 10)" --out shots/$p-stream.png \
  --js "$(v 1814 1082 0.5 1.1 120)" --out shots/$p-riverup.png \
  2>&1 | grep -v 404
node tools/shot.js \
  --js "wow.me.x=385; wow.me.y=1436; wow.view.yaw=0.6; wow.view.pitch=0.6; wow.view.dist=12;" --out shots/$p-ditch1.png \
  --js "wow.me.x=2242; wow.me.y=1400; wow.view.yaw=0; wow.view.pitch=0.35; wow.view.dist=10;" --out shots/$p-drain.png \
  2>&1 | grep -v 404

#!/bin/sh
# Views of the houses in the real game: tools/gviews.sh <prefix>
p=${1:-g}
v() { echo "const [x,y]=world.freeSpot($1,$2,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=$3; wow.view.pitch=$4; wow.view.dist=$5;"; }
node tools/shot.js \
  --js "$(v 1440 900 2.4 0.25 14)" --out shots/$p-street.png \
  --js "$(v 1433 975 3.3 0.3 18)" --out shots/$p-church.png \
  --js "$(v 1505 1000 3.1 0.25 16)" --out shots/$p-townhall.png \
  --js "$(v 1346 776 3.3 0.25 14)" --out shots/$p-butcher.png \
  --js "$(v 1744 485 3.0 0.25 14)" --out shots/$p-hq.png \
  --js "$(v 1550 1035 3.1 0.25 14)" --out shots/$p-inn.png \
  --js "$(v 1440 900 2.4 0.8 40)" --out shots/$p-above.png 2>&1 | grep -v 404

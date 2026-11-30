#!/bin/sh
# The five fixed views for the land, with counts: tools/land-views.sh <prefix>
p=${1:-l}
wait='await new Promise(r => setTimeout(r, 1500)); const c = (await import("/tools/count.js")).count(); const l = (await import("/tools/land-count.js")).landCount(); return {land: l, all: {drawn: c.drawn, calls: c.calls}};'
node tools/shot.js \
  --js "const [x,y]=world.freeSpot(1440,900,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=0.8; wow.view.pitch=0.3; wow.view.dist=18; $wait" --out shots/$p-street.png \
  --js "wow.me.x=1250; wow.me.y=1250; wow.view.yaw=3.6; wow.view.pitch=0.22; wow.view.dist=14; $wait" --out shots/$p-meadow.png \
  --js "const [x,y]=world.freeSpot(1640,330,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=Math.PI; wow.view.pitch=0.2; wow.view.dist=14; $wait" --out shots/$p-forest.png \
  --js "const [x,y]=world.freeSpot(1140,1580,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=Math.PI; wow.view.pitch=0.22; wow.view.dist=14; $wait" --out shots/$p-pond.png \
  --js "const [x,y]=world.freeSpot(1440,900,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=0.8; wow.view.pitch=1.0; wow.view.dist=40; $wait" --out shots/$p-above.png \
  2>&1 | grep -v 404

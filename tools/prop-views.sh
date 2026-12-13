#!/bin/sh
# What the props cost at the standard views, with a screenshot of each:
#   tools/prop-views.sh <prefix>
p=${1:-v}
c="await new Promise(r => setTimeout(r, 1500)); return (await import('/tools/prop-count.js')).propCount();"
node tools/shot.js \
  --js "const [x,y]=world.freeSpot(1440,900,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=0.8; wow.view.pitch=0.3; wow.view.dist=18; $c" --out "shots/$p-street.png" \
  --js "wow.me.x=1470; wow.me.y=1000; wow.view.yaw=3.1; wow.view.pitch=0.3; wow.view.dist=20; $c" --out "shots/$p-square.png" \
  --js "wow.me.x=1250; wow.me.y=1300; wow.view.yaw=0; wow.view.pitch=0.35; wow.view.dist=22; $c" --out "shots/$p-boar.png" \
  --js "const [x,y]=world.freeSpot(1411,1470,1); wow.me.x=x; wow.me.y=y; wow.view.yaw=2.4; wow.view.pitch=0.3; wow.view.dist=20; $c" --out "shots/$p-camp.png" \
  --js "wow.me.x=1440; wow.me.y=950; wow.view.yaw=0.8; wow.view.pitch=1.0; wow.view.dist=40; $c" --out "shots/$p-above.png" \
  --js "wow.me.x=1470; wow.me.y=1000; wow.view.yaw=0.8; wow.view.pitch=1.0; wow.view.dist=40; $c" --out "shots/$p-above2.png" \
  --js "const {BOAR_CAMP: b} = await import('/src/props/props.js'); wow.me.x=b[0]; wow.me.y=b[1]-12; wow.view.yaw=Math.PI; wow.view.pitch=0.4; wow.view.dist=16; $c" --out "shots/$p-boarc.png"

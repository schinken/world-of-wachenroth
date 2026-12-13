#!/bin/bash
# Shoots a view with the levels of detail on and with every prop in full,
# and marks where they differ: tools/lod-diff.sh <prefix> "<view code>"
p=${1:-d}
v=${2:-"wow.me.x=1470; wow.me.y=1000; wow.view.yaw=3.1; wow.view.pitch=0.12; wow.view.dist=10;"}
node tools/shot.js --size 1600x900 \
  --js "$v" --out "shots/$p-on.png" \
  --js "const {LODS} = await import('/src/props/props.js'); LODS.forEach(l => { l.near = l.far = 1e9; }); wow.me.x += 1; await new Promise(r => setTimeout(r, 300)); wow.me.x -= 1;" --out "shots/$p-off.png" | grep -v "^saved"
magick compare -metric AE -fuzz 10% "shots/$p-on.png" "shots/$p-off.png" "shots/$p-diff.png"
echo

#!/bin/sh
# Looks for cracks in the terrain: magenta shows through any gap. tools/land-cracks.sh <prefix>
p=${1:-c}
setup='wow.scene.fog = null; wow.scene.background = new (wow.scene.background.constructor)("#ff00ff"); wow.scene.children.forEach(o => { if (o.userData.part && o.userData.part !== "world" || o.material && o.material.side === 1) o.visible = false; });'
node tools/shot.js \
  --js "$setup wow.me.x=1250; wow.me.y=900; wow.view.yaw=0.3; wow.view.pitch=0.5; wow.view.dist=700;" --out shots/$p-high.png \
  --js "$setup wow.me.x=1250; wow.me.y=60; wow.view.yaw=Math.PI; wow.view.pitch=0.15; wow.view.dist=60;" --out shots/$p-mount.png \
  --js "$setup wow.me.x=200; wow.me.y=1700; wow.view.yaw=2.4; wow.view.pitch=0.3; wow.view.dist=120;" --out shots/$p-corner.png \
  2>&1 | grep -v 404
for f in high mount corner; do
  echo "$f: $(magick shots/$p-$f.png -fuzz 3% -fill black +opaque '#ff00ff' -format '%[fx:mean*w*h]' info:) magenta-ish"
done

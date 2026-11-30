#!/bin/sh
# Views of the ambient people: tools/ambient-views.sh <prefix> [seconds to wait first]
p=${1:-a}
w=${2:-3}
go() {
  # x y yaw pitch dist: put the hero on a free spot there and look
  echo "const [x,y]=world.freeSpot($1,$2,0.7); wow.me.x=x; wow.me.y=y; wow.view.yaw=$3; wow.view.pitch=$4; wow.view.dist=$5; await new Promise(r=>setTimeout(r,$w*1000)); const amb=await import('/src/ambient.js'); return amb.AMBIENT.agents.filter(a=>a.dist<25).map(a=>(a.def.name||a.def.title)+':'+a.mode+':'+a.act).join(', ')"
}
node tools/shot.js \
  --js "$(go 1480 1000 1.9 0.45 20)" --out shots/$p-square.png \
  --js "const s=(await import('/src/ambient.js')).AMBIENT.spotFor('club'); $(go 's.x' 's.y' 0.2 0.4 14 | sed 's/world.freeSpot(s.x,s.y/world.freeSpot(s.x-2,s.y+2/')" --out shots/$p-club.png \
  --js "$(go 1416 770 2.8 0.5 18)" --out shots/$p-kita.png \
  --js "const s=(await import('/src/ambient.js')).AMBIENT.spotFor('works'); $(go 's.x' 's.y' 1 0.45 16)" --out shots/$p-works.png \
  --js "const g=(await import('/src/ambient.js')).AMBIENT.GATES[0]; $(go 'g.x+3' 'g.y+3' 'g.face+2.6' 0.3 9)" --out shots/$p-gate.png \
  --js "const f=(await import('/src/ambient.js')).AMBIENT.FISH.dock; $(go 'f.x-6' 'f.y+3' 'f.face+2' 0.35 10)" --out shots/$p-dock.png \
  --js "const c=(await import('/src/ambient.js')).AMBIENT.CAMP.fire; $(go 'c[0]+6' 'c[1]+6' 3.9 0.45 14)" --out shots/$p-camp.png \
  2>&1 | grep -v "404"

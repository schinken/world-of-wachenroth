#!/bin/sh
# Close-ups of ambient people, the hero hidden:
#   tools/ambient-look.sh "<filter js on a>" yaw pitch dist out.png [seconds to fast-forward]
# e.g. tools/ambient-look.sh "a.def.name==='Pasi'" 0.5 0.3 5 shots/pasi.png
node tools/shot.js --js "
const amb=await import('/src/ambient.js');
const A=amb.AMBIENT;
let a=null;
for (let t=0; t<${6:-2} && !(a=A.agents.find(a=>$1)); t+=1/20) amb.update(1/20, wow);
if(!a) return 'nobody';
wow.me.model.root.scale.setScalar(0.001);
const follow=()=>{wow.me.x=a.x; wow.me.y=a.y; requestAnimationFrame(follow)}; follow();
wow.view.yaw=a.face+Math.PI+($2); wow.view.pitch=$3; wow.view.dist=$4;
return [a.def.name||a.def.title, a.mode, a.act, Math.round(a.x), Math.round(a.y)]" --out $5 2>&1 | grep -v 404

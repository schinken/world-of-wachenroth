// Inspect the very first render after a home cast completes. Waiting for the
// next browser tick could hide a model, camera or HUD that is one frame late.
const {scene, camera, me, npcs} = wow;
const inn = npcs.find(npc => npc.id === 'wirtin');
const [x, y] = world.freeSpot(inn.x + 3, inn.y + 3, 0.7);
const target = document.getElementById('target');
me.target = npcs.find(npc => npc.id === 'flo');
target.hidden = false;
document.getElementById('bar').lastElementChild.click();
if (!me.cast?.home) throw new Error('Expected the home stone to start casting');
me.cast.t = me.cast.total;

const beforeRender = scene.onBeforeRender;
const result = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('No frame rendered')), 5000);
  scene.onBeforeRender = function (...args) {
    scene.onBeforeRender = beforeRender;
    clearTimeout(timer);
    const {position} = me.model.root;
    resolve({
      arrived: me.x === x && me.y === y,
      model: position.x === x && position.z === y,
      camera: Math.hypot(camera.position.x - x, camera.position.z - y) <= wow.view.dist + 0.01,
      hud: !me.target && target.hidden,
    });
    beforeRender.apply(this, args);
  };
});
for (const [part, ready] of Object.entries(result)) {
  if (!ready) throw new Error(`Home travel still pending at render time: ${part}`);
}
return 'same-frame teleport ok';

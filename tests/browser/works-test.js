// Check the plant through the same village update used in the game.
const village = await import('/src/buildings/landmark-village.js');
const {MOVERS, STEAM} = await import('/src/buildings/village-works.js');
for (const kind of ['ride', 'trolley', 'belt', 'spin']) {
  if (!MOVERS.some(m => m.kind === kind)) throw new Error(`Missing works machinery: ${kind}`);
}
const steam = MOVERS[0].mesh.parent.children.find(child => child.isPoints);
const positions = steam.geometry.attributes.position;
if (!STEAM.length || positions.count !== STEAM.length * steam.userData.per) throw new Error('Missing steam sources');
for (const [x, near] of [
  [1440, true],
  [2300, false],
  [1440, true],
]) {
  village.update(x, 1160);
  for (const mover of MOVERS) {
    if (mover.mesh.visible !== near) throw new Error(`Wrong visibility for ${mover.kind} at x=${x}`);
    if (mover.kind === 'trolley' && !MOVERS.includes(mover.bridge)) throw new Error('Detached crane trolley');
  }
  for (let i = 0; i < positions.count; i++) {
    if ((positions.getY(i) === -999) === near) throw new Error(`Wrong steam visibility at x=${x}`);
  }
}

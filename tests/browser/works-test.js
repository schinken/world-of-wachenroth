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

const yard = await import('/src/buildings/works-yard.js');
const group = wow.scene.getObjectByName('worksYard');
const regions = group.children.filter(child => child.isLOD);
if (regions.length !== 5) throw new Error('Missing yard regions');
for (const region of regions) {
  const [near, far] = region.levels;
  if (!near.object.geometry.attributes.position.count || !(far.distance > near.distance)) throw new Error('Invalid yard detail levels');
}
const marks = group.children.find(child => child.isMesh && child.material.transparent);
if (!marks || marks.material.depthWrite || marks.geometry.attributes.color.itemSize !== 4)
  throw new Error('Missing transparent yard markings');

const particles = group.children.find(child => child.isPoints).geometry.attributes.position;
const before = particles.version;
const pivots = group.children.filter(child => child.isGroup);
const rotations = pivots.map(pivot => [pivot.rotation.clone(), pivot.children[0].rotation.clone()]);
yard.update(0.1);
if (!particles.count || particles.version === before) throw new Error('Yard particles stopped');
if (!pivots.some((pivot, i) => !pivot.rotation.equals(rotations[i][0]))) throw new Error('Crane chain stopped');
if (!pivots.some((pivot, i) => !pivot.children[0].rotation.equals(rotations[i][1]))) throw new Error('Mixer drum stopped');

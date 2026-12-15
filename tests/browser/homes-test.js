// Run in the game page (tools/shot.js --js "$(cat tests/browser/homes-test.js)"):
// walks the hero from outside each walk-in landmark through its door, checks
// that a camera behind a hero inside stays inside, and that the ground in
// front of every door is free.
const homes = await import('/src/buildings/landmark-homes.js');
const houses = await import('/src/buildings/houses.js');
const {tiles} = await import('/src/buildings/house-mesh.js');
const THREE = await import('three');
const out = [];
for (const name of homes.CLAIMS) {
  const home = homes.HOMES.find(h => h.name === name);
  if (!home?.low.isMesh || !home.ground.isMesh) throw new Error(`Missing building or paving for ${name}`);
}
if (Object.keys(tiles()).length) throw new Error('The last building atlas is still active after scene setup');
const houseMaterial = houses.CHUNKS.find(c => c.far.isMesh).far.material;
for (const H of homes.HOMES.filter(H => H.walk)) {
  if (H.inside.material !== houseMaterial || H.tLow.material !== houseMaterial || H.low.material.map === houseMaterial.map) {
    throw new Error(`${H.name}: expected house trim and interior with a separate landmark facade`);
  }
  const b = H.b;
  const D = b.door;
  const sm = (D.s0 + D.s1) / 2;
  const mx = D.A[0] + D.dir[0] * sm;
  const my = D.A[1] + D.dir[1] * sm;
  let [x, y] = [mx + D.nrm[0] * 2, my + D.nrm[1] * 2];
  for (let k = 0; k < 60; k++) {
    [x, y] = world.pushOut(x - D.nrm[0] * 0.1, y - D.nrm[1] * 0.1, 0.6);
  }
  const position = `(${x.toFixed(1)}, ${y.toFixed(1)})`;
  if (!world.pip(x, y, b.p)) throw new Error(`${H.name}: blocked at ${position}`);
  // the camera 30 m behind a hero in the middle, through the back wall
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const g = world.groundAt(cx, cy);
  const head = new THREE.Vector3(cx, g + 2.2, cy);
  const pos = new THREE.Vector3(cx - D.nrm[0] * 30, g + 3, cy - D.nrm[1] * 30);
  homes.update(cx, cy);
  if (H.up.visible || H.tUp.visible || !H.inside.visible) throw new Error(`${H.name}: roof or interior visibility is wrong`);
  homes.clampCamera(head, pos);
  if (!world.pip(pos.x, pos.z, b.p)) throw new Error(`${H.name}: camera left the building at (${pos.x}, ${pos.z})`);
  out.push(`${H.name}: inside ${position}, camera stays in`);
}
for (const [x, y] of homes.DOORS) {
  // blocked() also counts the kept-free door ground itself; ask what pushes
  const [px, py] = world.pushOut(x, y, 0.6);
  const position = `(${x.toFixed(1)}, ${y.toFixed(1)})`;
  if (Math.hypot(px - x, py - y) > 0.05) throw new Error(`Door ground blocked at ${position}`);
  out.push(`door ground ${position}: free`);
}
return out;

// Run in the game page (node tools/shot.js --js "$(cat tests/browser/murk-test.js)"):
// walks the hero through both doors of Murk and through the car wash,
// checks that a camera behind a hero inside stays inside and under the
// roof, and that the ground in front of the doors is free.
const murk = await import('/src/buildings/landmark-murk.js');
const THREE = await import('three');
const A = (-22.4 * Math.PI) / 180;
const M = (u, v) => [1890 + u * Math.cos(A) - v * Math.sin(A), 790 + u * Math.sin(A) + v * Math.cos(A)];
const out = [];
const group = wow.scene.getObjectByName('store.main').parent;
const layer = name => group.getObjectByName(name);
for (const site of ['store', 'fuel', 'wash', 'park']) {
  for (const part of ['main', 'detail', 'ground']) {
    const mesh = layer(`${site}.${part}`);
    if (!mesh?.geometry.attributes.position.count) throw new Error(`Missing Murk mesh ${site}.${part}`);
  }
}
// Only the roof of the building we entered should lift.
for (const [u, v, inside] of [
  [-3, 5, 'store'],
  [36, 28, 'store'],
  [5, 90.7, 'wash'],
  [0, 60, null],
]) {
  murk.update(...M(u, v));
  for (const site of ['store', 'wash']) {
    if (layer(site + '.up').visible !== (inside !== site)) throw new Error(`Wrong ${site} roof at ${u}, ${v}`);
    if (inside === site && !layer(site + '.inner').visible) throw new Error(`Missing ${site} interior`);
  }
}
const spray = group.children.find(child => child.isPoints);
const droplets = spray.geometry.attributes.position;
const version = droplets.version;
murk.update(...M(-300, 0));
if (spray.visible || droplets.version !== version) throw new Error('Distant car wash still spraying');
for (const site of ['store', 'fuel', 'wash', 'park']) {
  if (layer(site + '.detail').visible || layer(site + '.main').castShadow) throw new Error(`Distant ${site} still uses detail or shadows`);
}

murk.update(...M(20, 90.7));
if (!spray.visible || droplets.version === version) throw new Error('Car wash spray did not resume');

// from outside along the normal into each door, and through the wash
for (const [name, u, v, nu, nv, steps] of [
  ['main door', -3.25, 27, 0, -1, 120],
  ['corner door', 19.87 - 0.712 * 4, 23.06 + 0.702 * 4, 0.712, -0.702, 80],
  ['car wash', -5, 90.7, 1, 0, 160],
]) {
  let [x, y] = M(u, v);
  const [dx, dy] = [nu * Math.cos(A) - nv * Math.sin(A), nu * Math.sin(A) + nv * Math.cos(A)];
  for (let k = 0; k < steps; k++) {
    [x, y] = world.pushOut(x + dx * 0.1, y + dy * 0.1, 0.6);
  }
  const went = Math.hypot(x - M(u, v)[0], y - M(u, v)[1]);
  const distance = `${name}: walked ${went.toFixed(1)} m of ${(steps * 0.1).toFixed(1)}`;
  if (went <= steps * 0.1 - 0.5) throw new Error(`${distance} (blocked)`);
  out.push(distance);
}
// a camera 30 m behind a hero on the shop floor, through the back wall
for (const [name, u, v] of [
  ['shop floor', -3, 5],
  ['café', 36, 28],
  ['car wash', 5, 90.7],
]) {
  const [cx, cy] = M(u, v);
  murk.update(cx, cy);
  const g = world.groundAt(cx, cy);
  const head = new THREE.Vector3(cx, g + 2.2, cy);
  const [bx, by] = M(u - 6, v - 30);
  const pos = new THREE.Vector3(bx, g + 14, by);
  murk.clampCamera(head, pos);
  const d = Math.hypot(pos.x - cx, pos.z - cy);
  const offset = `${d.toFixed(1)} m back, ${(pos.y - g).toFixed(1)} m up`;
  if (d >= 29) throw new Error(`${name}: camera left the building (${offset})`);
  out.push(`${name}: camera stays in (${offset})`);
}
for (const [u, v, nu, nv] of [
  [-3.25, 22.7, 0, 1],
  [19.87, 23.06, -0.712, 0.702],
]) {
  for (const k of [1.2, 2.6]) {
    const [x, y] = M(u + nu * k, v + nv * k);
    const [px, py] = world.pushOut(x, y, 0.6);
    const position = `(${x.toFixed(1)}, ${y.toFixed(1)})`;
    if (Math.hypot(px - x, py - y) > 0.05) throw new Error(`Door ground blocked at ${position}`);
    out.push(`door ground ${position}: free`);
  }
}
return out;

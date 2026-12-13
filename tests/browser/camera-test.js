// Run in the game page (tools/shot.js --js "$(cat tests/browser/camera-test.js)"):
// a camera behind a hero inside each house you can walk into stays inside.
const houses = await import('/src/buildings/houses.js');
const THREE = await import('three');
for (const {b} of houses.OPEN) {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const g = world.groundAt(cx, cy);
  const head = new THREE.Vector3(cx, g + 2.2, cy);
  const pos = new THREE.Vector3(cx - b.door.nrm[0] * 30, g + 3, cy - b.door.nrm[1] * 30);
  houses.update(cx, cy);
  houses.clampCamera(head, pos);
  if (world.pip(cx, cy, b.p) && !world.pip(pos.x, pos.z, b.p)) {
    throw new Error(`camera left ${b.enter}`);
  }
}
console.error('camera stays inside: ok');

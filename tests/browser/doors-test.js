// Run in the game page (see tools/shot.js --js): walks the hero from outside
// each enterable house through its door and reports where they end up, and
// checks that its floor is level.
const houses = await import('/src/buildings/houses.js');
const out = [];
for (const {b} of houses.OPEN) {
  const D = b.door;
  const sm = (D.s0 + D.s1) / 2;
  const mx = D.A[0] + D.dir[0] * sm;
  const my = D.A[1] + D.dir[1] * sm;
  let [x, y] = [mx + D.nrm[0] * 2, my + D.nrm[1] * 2];
  for (let k = 0; k < 60; k++) {
    [x, y] = world.pushOut(x - D.nrm[0] * 0.1, y - D.nrm[1] * 0.1, 0.6);
  }
  const position = `(${x.toFixed(1)}, ${y.toFixed(1)})`;
  if (!world.pip(x, y, b.p)) throw new Error(`${b.enter}: blocked at ${position}`);
  out.push(`${b.enter}: inside ${position}`);
  const zs = [];
  for (let fx = b.x0; fx <= b.x1; fx += 0.5) {
    for (let fy = b.y0; fy <= b.y1; fy += 0.5) {
      if (world.pip(fx, fy, b.p)) {
        zs.push(world.groundAt(fx, fy));
      }
    }
  }
  if (Math.max(...zs) - Math.min(...zs) > 0.05) {
    throw new Error(`${b.enter}: the floor slopes by ${(Math.max(...zs) - Math.min(...zs)).toFixed(2)} m`);
  }
}
return out;

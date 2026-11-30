// Run in the game page (see tools/shot.js --js): walks the hero from outside
// each enterable house through its door and reports where they end up.
const houses = await import('/src/houses.js');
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
  out.push(`${b.enter}: ${world.pip(x, y, b.p) ? 'inside' : 'BLOCKED'} (${x.toFixed(1)}, ${y.toFixed(1)})`);
}
console.error(out.join('\n'));

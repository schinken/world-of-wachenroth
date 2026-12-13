// The water stays in the rivers' beds: counts the square metres beside a
// river where its level lies above the ground (not counting other water).
// 5000 m² before the dikes of carve() in src/world.js, about 170 since (the
// insides of tight bends, where the same river is on both sides).
// Run: node tools/shot.js --js "$(cat tests/browser/banks-test.js)" --out shots/banks.png
const seg = (x, y, p, s) => {
  const [ax, ay, dx, dy] = [p[s], p[s + 1], p[s + 2] - p[s], p[s + 3] - p[s + 1]];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [Math.hypot(x - ax - dx * t, y - ay - dy * t), t];
};
const otherWater = (x, y, ri) =>
  world.inWater(x, y) ||
  world.RIVERS.some((o, oi) => {
    for (let q = 0; oi !== ri && q + 3 < o.pts.length; q += 2) {
      if (seg(x, y, o.pts, q)[0] < o.w / 2 + 5) {
        return true;
      }
    }
    return false;
  });
let flooded = 0;
world.RIVERS.forEach((r, ri) => {
  // as far as the water's mesh goes
  const reach = r.w / 2 + (r.w > 4 ? 6 : 5) + 4.5;
  const seen = new Set();
  for (let s = 0; s + 3 < r.pts.length; s += 2) {
    const [ax, ay, bx, by] = [r.pts[s], r.pts[s + 1], r.pts[s + 2], r.pts[s + 3]];
    for (let y = Math.floor(Math.min(ay, by) - reach); y <= Math.max(ay, by) + reach; y++) {
      for (let x = Math.floor(Math.min(ax, bx) - reach); x <= Math.max(ax, bx) + reach; x++) {
        if (seen.has(x * 4096 + y) || x < 0 || y < 0 || x > world.W || y > world.H) {
          continue;
        }
        // the nearest point of the course
        let best = [Infinity, 0, 0];
        for (let q = Math.max(0, s - 20); q + 3 < r.pts.length && q <= s + 20; q += 2) {
          const [d, t] = seg(x, y, r.pts, q);
          if (d < best[0]) {
            best = [d, q, t];
          }
        }
        const [d, q, t] = best;
        if (d > reach) {
          continue;
        }
        seen.add(x * 4096 + y);
        const level = r.level[q / 2] + (r.level[q / 2 + 1] - r.level[q / 2]) * t;
        if (d > r.w / 2 + 3.5 && level - world.groundAt(x, y) > 0.05 && !otherWater(x, y, ri)) {
          flooded++;
        }
      }
    }
  }
});
if (flooded > 400) {
  throw new Error(`banks: ${flooded} m² of land under the rivers' water`);
}
console.error(`banks: ok (${flooded} m² under water beside the beds)`);

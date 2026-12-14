import assert from 'node:assert/strict';
import {test} from 'node:test';
import {hash} from '../../src/world-math.js';
import {tileNoise, voronoi} from '../../src/world/noise.js';

test('seeded terrain noise preserves the original octave blend at tile edges', () => {
  // A tile not divisible by the lattice size exercises fractional positions.
  const values = tileNoise(7, 3, 3, 5);
  assert.deepEqual(
    [0, 1, 6, 40, 42, 47, 48].map(i => values[i]),
    [
      0.2700274586677551, 0.35905879735946655, 0.22126652300357819, 0.28010496497154236, 0.19682039320468903, 0.4024724066257477,
      0.33820611238479614,
    ],
  );
});

test('wrapped Voronoi cells match a direct search across neighbouring tiles', () => {
  const n = 7;
  const cells = 3;
  const seed = 31;
  const size = n / cells;
  const {f1, f2, id, dx, dy} = voronoi(n, cells, seed);
  const points = [];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const px = (i + 0.15 + hash(i + seed, j) * 0.7) * size;
      const py = (j + 0.15 + hash(j + seed, i + 77) * 0.7) * size;
      for (const ox of [-n, 0, n]) {
        for (const oy of [-n, 0, n]) {
          points.push({x: px + ox, y: py + oy, id: j * cells + i});
        }
      }
    }
  }
  for (let k = 0; k < n * n; k++) {
    const x = k % n;
    const y = Math.floor(k / n);
    const distance = p => Math.hypot(p.x - x, p.y - y);
    const [a, b] = points.sort((a, b) => distance(a) - distance(b));
    assert.deepEqual(
      [f1[k], f2[k], id[k], dx[k], dy[k]],
      [distance(a), distance(b), a.id, a.x - x, a.y - y].map(Math.fround),
      `pixel ${x},${y}`,
    );
  }
});

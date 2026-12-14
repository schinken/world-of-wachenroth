import {rng} from './tree-textures.js';
import {TAU, UP, ballPoints, card, geometryOf, newShape, ribbon, tube, v3} from './tree-kit.js';

/**
 * A clump of leaf cards on the skin of a ball.
 * @param {!Object} m
 * @param {!THREE.Vector3} c Centre of the clump.
 * @param {number} rad
 * @param {number} cards
 * @param {string} cell
 * @param {!THREE.Vector3} crown Centre of the whole crown, for the normals.
 * @param {!Array<number>} ao
 * @param {function(): number} r
 * @param {number=} squash Height of the ball against its width.
 */
function clump(m, c, rad, cards, cell, crown, ao, r, squash = 0.85) {
  for (const d of ballPoints(cards, r)) {
    const at = c.clone().add(v3(d.x * rad * 0.6, d.y * rad * 0.5 * squash, d.z * rad * 0.6));
    const facing = d.clone().add(v3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.5));
    card(m, at, facing, rad * (0.7 + r() * 0.2), (r() - 0.5) * 1.2, cell, {center: crown, lift: 1.1, ao, sway: [1, 1]});
  }
}

/**
 * A broadleaf tree, oak or lime, as in the old forests: a short, fat,
 * leaning trunk on flared roots that splits low into thick limbs, under a
 * wide, ragged crown of a few big leaf masses.
 * @param {string} cell Leaves.
 * @param {number} seed
 * @param {number=} tall Above 1 the crown grows taller and narrower.
 * @return {!THREE.BufferGeometry}
 */
export function broadleaf(cell, seed, tall = 1) {
  const r = rng(seed);
  const m = newShape();
  const fork = 0.26 + r() * 0.06;
  const lean = v3(r() - 0.5, 0, r() - 0.5)
    .normalize()
    .multiplyScalar(0.06);
  const trunk = [];
  const rads = [];
  const rings = 3;
  for (let i = 0; i < rings; i++) {
    const f = i / (rings - 1);
    trunk.push(v3(lean.x * f + Math.sin(f * 4 + seed) * 0.01, -0.06 + f * (fork + 0.06), lean.z * f + Math.cos(f * 3 + seed) * 0.01));
    rads.push(0.068 * (1.3 - f * 0.4));
  }
  tube(m, trunk, rads, {
    sides: 8,
    reps: 2,
    bark: 'oak',
    twist: 0.25,
    lobes: 4,
    lobeDepth: 1.4,
    lobeRings: 2,
    ao0: 0.65,
    ao1: 0.9,
    span: 0.6,
    sway1: 0.03,
  });
  const base = trunk[rings - 1];
  roots(m, trunk[1].clone().multiplyScalar(0.4), rads[0], 5, 'oak', r);
  const crown = v3(lean.x * 2, 0.64 * tall, lean.z * 2);
  const ao = [0.6, 1.08, crown.y - 0.3 * tall, crown.y + 0.32 * tall];
  // round the trunk off between the limbs
  tube(m, [base, base.clone().add(v3(0, 0.12, 0))], [rads[rings - 1], rads[rings - 1] * 0.25], {
    sides: 5,
    bark: 'oak',
    v0: 0.6,
    span: 0.06,
    ao0: 0.9,
    ao1: 0.7,
  });
  // thick limbs fork from the trunk and each carries a leaf mass
  const limbs = 4;
  const ends = [];
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + r() * 0.9;
    const d = 0.26 + r() * 0.1;
    ends.push(v3(crown.x + Math.cos(a) * d, (0.48 + r() * 0.16) * tall, crown.z + Math.sin(a) * d));
  }
  for (const e of ends) {
    const s = trunk[1].clone().lerp(base, 0.5);
    const mid = base
      .clone()
      .lerp(e, 0.4)
      .add(v3(0, 0.04, 0));
    tube(m, [s, base.clone().lerp(e, 0.1), mid, e], [rads[1] * 0.7, rads[2] * 0.78, 0.034, 0.005], {
      sides: 5,
      bark: 'oak',
      v0: 0.3,
      span: 0.5,
      ao0: 0.82,
      ao1: 0.75,
      sway0: 0.03,
      sway1: 0.3,
    });
  }
  clump(m, crown.clone().add(v3(0, 0.12 * tall, 0)), 0.32, 10, cell, crown, ao, r, tall);
  for (const e of ends) {
    clump(m, e.clone().add(v3(0, 0.04, 0)), 0.25 + r() * 0.08, 7, cell, crown, ao, r, tall);
  }
  return geometryOf(m);
}

/**
 * Roots that grip the ground round a trunk: each leaves the trunk a little
 * above the ground, arches out and dives in. Three-sided, the flat side
 * down.
 * @param {!Object} m
 * @param {!THREE.Vector3} from Where on the trunk they start.
 * @param {number} rad Trunk radius at the ground.
 * @param {number} n
 * @param {string} bark
 * @param {function(): number} r
 */
function roots(m, from, rad, n, bark, r) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    const reach = rad * (2.2 + r() * 1.2);
    const pts = [
      v3(from.x, from.y * 1.6, from.z).addScaledVector(out, rad * 0.5),
      v3(from.x, from.y * 0.4, from.z).addScaledVector(out, rad * 1.1),
      v3(from.x, -0.04, from.z).addScaledVector(out, reach),
    ];
    tube(m, pts, [rad * 0.45, rad * 0.3, rad * 0.06], {sides: 3, reps: 1, bark, v0: r() * 0.4, span: 0.2, ao0: 0.62, ao1: 0.75});
  }
}

/**
 * A fir: a straight red trunk carrying tiers of drooping boughs, long below
 * and short at the top.
 * @param {number} seed
 * @param {number=} slim Under 1 the boughs are shorter.
 * @return {!THREE.BufferGeometry}
 */
export function fir(seed, slim = 1) {
  const r = rng(seed);
  const m = newShape();
  tube(m, [v3(0, -0.05, 0), v3(0, 0.3, 0), v3(0, 0.97, 0)], [0.045, 0.032, 0.006], {
    sides: 6,
    reps: 1,
    bark: 'pine',
    lobes: 3,
    lobeDepth: 0.9,
    lobeRings: 1,
    ao0: 0.45,
    ao1: 0.9,
  });
  roots(m, v3(0, 0.05, 0), 0.055, 4, 'pine', r);
  const tiers = 6;
  const around = 7;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const y = 0.26 + t * 0.66;
    const R = (0.42 * (1 - t) + 0.1) * slim * (0.9 + r() * 0.2);
    const ao = [0.55 + t * 0.25, 1.05, y - R, y + 0.02];
    for (let k = 0; k < around; k++) {
      const a = ((k + (i % 2) * 0.5) / around) * TAU + (r() - 0.5) * 0.5;
      const out = v3(Math.cos(a), 0, Math.sin(a));
      const side = v3(-out.z, 0, out.x);
      // out a little upwards, then hanging down at the tip
      const lift = 0.1 + r() * 0.08;
      const p0 = v3(0, y, 0);
      const p1 = v3(0, y + R * lift, 0).addScaledVector(out, R * 0.5);
      const p2 = v3(0, y - R * (0.38 + r() * 0.12), 0).addScaledVector(out, R);
      // the bough is a little tilted, so its top faces the sky
      const half = side
        .clone()
        .multiplyScalar(R * 0.68)
        .add(v3(0, -R * 0.08, 0));
      ribbon(m, [p0, p1, p2], half, 'fir', {
        normal: out.clone().multiplyScalar(0.6),
        lift: 0.9,
        ao,
        sway: [0.05, 0.6],
        widths: [0.45, 1, 0.9],
      });
    }
  }
  return geometryOf(m);
}

/**
 * A steppe tree of the dry plains: a twisting trunk forking into limbs that
 * reach out sideways, carrying flat, layered umbrellas of leaves.
 * @param {string} cell
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function steppe(cell, seed) {
  const r = rng(seed);
  const m = newShape();
  const bend = v3(r() - 0.5, 0, r() - 0.5)
    .normalize()
    .multiplyScalar(0.12);
  const fork = v3(bend.x, 0.36, bend.z);
  tube(m, [v3(0, -0.05, 0), v3(bend.x * 0.1, 0.1, bend.z * 0.1), v3(bend.x * 0.6, 0.24, bend.z * 0.6), fork], [0.065, 0.045, 0.04, 0.034], {
    sides: 6,
    reps: 1,
    bark: 'pale',
    twist: 0.35,
    lobes: 3,
    lobeDepth: 1.5,
    lobeRings: 2,
    ao0: 0.55,
    ao1: 0.85,
  });
  // three umbrellas at different heights
  const roofs = [];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.7;
    const d = i === 0 ? 0.08 : 0.26 + r() * 0.1;
    roofs.push([
      v3(fork.x + Math.cos(a) * d, i === 0 ? 0.82 : 0.62 + r() * 0.1, fork.z + Math.sin(a) * d),
      i === 0 ? 0.34 : 0.27 + r() * 0.06,
    ]);
  }
  for (const [c] of roofs) {
    const mid = fork
      .clone()
      .lerp(c, 0.5)
      .add(v3(0, -0.02, 0));
    tube(m, [fork.clone().add(v3(0, -0.06, 0)), mid, c.clone().add(v3(0, -0.03, 0))], [0.03, 0.02, 0.008], {
      sides: 4,
      bark: 'pale',
      twist: 0.3,
      v0: 0.2,
      span: 0.4,
      ao0: 0.7,
      ao1: 0.75,
      sway1: 0.3,
    });
  }
  for (const [c, R] of roofs) {
    const ao = [0.5, 1.05, c.y - 0.08, c.y + 0.04];
    const tops = 2;
    for (let i = 0; i < tops; i++) {
      const a = (i / tops) * TAU + r();
      const at = c.clone().add(v3(Math.cos(a) * R * 0.2, 0.02, Math.sin(a) * R * 0.2));
      card(m, at, v3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), R * 0.85, r() * TAU, cell, {
        normal: UP,
        lift: 0,
        ao: [1, 1, 0, 1],
        sway: [1, 1],
        aspect: 2,
      });
    }
    // a ragged rim hanging all round, so the umbrella reads from the side
    const rim = 6;
    for (let k = 0; k < rim; k++) {
      const b = (k / rim) * TAU + r() * 0.4;
      const out = v3(Math.cos(b), 0, Math.sin(b));
      const half = v3(-out.z, 0, out.x).multiplyScalar(R * 0.7);
      const inner = c
        .clone()
        .addScaledVector(out, R * 0.3)
        .add(v3(0, 0.09, 0));
      const outer = c
        .clone()
        .addScaledVector(out, R * (1 + r() * 0.15))
        .add(v3(0, -0.09, 0));
      ribbon(m, [outer, inner], half, cell, {normal: out.clone().multiplyScalar(0.5), lift: 0.9, ao, sway: [1, 1]});
    }
  }
  return geometryOf(m);
}

/**
 * A dead, gnarled tree: a grey, twisted trunk tapering into bare limbs that
 * fork twice and end in points.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function dead(seed) {
  const r = rng(seed);
  const m = newShape();
  /**
   * Grows one limb and, unless it is the last, two more from its end.
   * @param {!THREE.Vector3} from
   * @param {!THREE.Vector3} dir
   * @param {number} len
   * @param {number} rad
   * @param {number} depth
   */
  function limb(from, dir, len, rad, depth) {
    const bend = v3(r() - 0.5, r() * 0.3, r() - 0.5).multiplyScalar(len * 0.35);
    const mid = from
      .clone()
      .addScaledVector(dir, len * 0.5)
      .add(bend);
    const end = from.clone().addScaledVector(dir, len).add(bend.clone().multiplyScalar(0.5));
    const last = depth >= 2;
    // the twigs at the ends are straight
    const pts = last ? [from, end] : [from, mid, end];
    const rads = last ? [rad, rad * 0.08] : [rad, rad * 0.75, rad * 0.55];
    tube(m, pts, rads, {
      sides: [5, 4, 3][depth],
      reps: 1,
      bark: 'pale',
      twist: 0.3,
      v0: r() * 0.5,
      span: len * 1.2,
      ao0: 0.7,
      ao1: 0.95,
      sway0: depth * 0.05,
      sway1: depth * 0.1,
    });
    if (last) {
      return;
    }
    for (const s of [-1, 1]) {
      const d = dir
        .clone()
        .applyAxisAngle(UP, s * (0.6 + r() * 0.6))
        .add(v3(0, 0.1 + r() * 0.2, 0));
      d.addScaledVector(dir.clone().cross(UP).normalize(), s * 0.4).normalize();
      limb(end, d, len * (0.55 + r() * 0.15), rad * 0.55, depth + 1);
    }
  }
  const lean = v3(r() - 0.5, 0, r() - 0.5).multiplyScalar(0.15);
  const trunk = [];
  const rads = [];
  for (let i = 0; i < 3; i++) {
    const f = i / 2;
    trunk.push(v3(lean.x * f + Math.sin(f * 4 + seed) * 0.03, -0.05 + f * 0.5, lean.z * f + Math.cos(f * 3 + seed) * 0.03));
    rads.push(0.055 * (1.25 - f * 0.55));
  }
  tube(m, trunk, rads, {sides: 6, reps: 1, bark: 'pale', twist: 0.5, lobes: 3, lobeDepth: 1.4, lobeRings: 1, ao0: 0.55, ao1: 0.9});
  roots(m, trunk[1].clone().multiplyScalar(0.3), rads[0], 4, 'pale', r);
  const top = trunk[2];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.7;
    const dir = v3(Math.cos(a) * 1.1, 1, Math.sin(a) * 1.1).normalize();
    limb(top.clone().add(v3(0, -0.04, 0)), dir, 0.24 + r() * 0.06, rads[2] * 0.75, 0);
  }
  return geometryOf(m);
}

/**
 * A palm: a long trunk curving over, ringed bark and big hanging fronds.
 * @param {number} seed
 * @return {!THREE.BufferGeometry}
 */
export function palm(seed) {
  const r = rng(seed);
  const m = newShape();
  const pts = [];
  const rads = [];
  const n = 5;
  const lean = 0.25 + r() * 0.15;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    pts.push(v3(lean * f * f, -0.04 + f * 0.86, 0));
    rads.push(0.035 * (1.25 - f * 0.45));
  }
  tube(m, pts, rads, {sides: 5, reps: 1, bark: 'palm', ao0: 0.6, ao1: 0.9, sway1: 0.15});
  const top = pts[n - 1];
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + r() * 0.4;
    const out = v3(Math.cos(a), 0, Math.sin(a));
    // the young fronds stand up, the old ones hang low
    const up = i % 3 === 0 ? 0.16 : 0.04 + r() * 0.08;
    const len = 0.42 + r() * 0.14;
    const at = (f, h) =>
      top
        .clone()
        .addScaledVector(out, len * f)
        .add(v3(0, h, 0));
    ribbon(m, [top.clone(), at(0.35, up), at(0.75, up * 0.4), at(1, -0.24)], v3(-out.z, 0, out.x).multiplyScalar(0.18), 'palm', {
      normal: out.clone().multiplyScalar(0.4),
      lift: 1,
      ao: [0.6, 1.05, top.y - 0.15, top.y + 0.1],
      sway: [0.2, 1],
      widths: [0.3, 0.95, 0.85, 0.45],
    });
  }
  return geometryOf(m);
}

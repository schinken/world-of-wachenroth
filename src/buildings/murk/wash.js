import * as THREE from 'three';
import {GLOW} from '../building-material.js';
import {WHITE, drum, lin, list, meshOf, poly, quadT, rod, spike, uvIn} from '../house-mesh.js';
import {TEAL} from '../murk-paint.js';
import {bar, local, wall} from '../village-kit.js';
import {fileDoor, fileTrunk} from '../../world.js';
import {A, F, M, G, P, PG, grow, own, boxOf, away} from './site.js';
import {cube, all, upright, pave} from './shapes.js';

/**
 * The Waschstraße: a hall open at both ends, panels on a stone plinth, the
 * board on both long sides, the programmes at the entrance, a blue gantry
 * with three brushes that rides back and forth inside, vacuum posts at the
 * exit.
 * @param {!Object} s
 * @param {function(): number} r
 * @param {?Object} b Claimed wash hall.
 * @param {!THREE.Material} mat
 * @return {?Object} Walkable bay, moving parts and paving rectangle.
 */
export function buildWash(s, r, b, mat) {
  if (!b) {
    return null;
  }
  const {u, v, hu, hv} = boxOf(b);
  const base = G(u, v) + 0.05;
  const z = base + 4.6;
  const zo = base + 3.3;
  const white = lin('#f0f2f4');
  for (const side of [1, -1]) {
    const vv = v + side * hv;
    // outside to the right of A→B for wall()
    wall(
      s.main,
      M(u + side * hu, vv),
      M(u - side * hu, vv),
      base - 2.5,
      z,
      z,
      hu / 2,
      2.5,
      (c, k) => (k === 1 ? 'washWall' : 'panel'),
      white,
    );
    upright(s.main, [u - side * 2.6, vv + side * 0.1], [u + side * 2.6, vv + side * 0.1], z - 1.55, z - 0.25, 'signWash', WHITE, 1.05);
    // the inside, tiled to the lintel
    wall(
      s.inner,
      M(u - side * hu, vv - side * 0.08),
      M(u + side * hu, vv - side * 0.08),
      base - 0.1,
      z - 0.1,
      z - 0.1,
      1.45,
      1.5,
      () => 'washTiles',
      WHITE,
    );
  }
  for (const end of [1, -1]) {
    const uu = u + end * hu;
    wall(s.main, M(uu, v - end * hv), M(uu, v + end * hv), zo, z, z, hv, z - zo, () => 'panel', white);
    for (const side of [-1, 1]) {
      cube(s.main, uu, v + side * (hv - 0.3), base - 0.3, 0.3, 0.3, zo - base + 0.3, all('hazard', 'white'));
    }
    cube(s.main, uu - end * 0.3, v, zo - 0.05, 0.25, hv - 0.1, 0.5, all('rollDoor', 'iron'), lin('#b8bcc0'));
  }
  const C = [
    [u - hu, v - hv],
    [u + hu, v - hv],
    [u + hu, v + hv],
    [u - hu, v + hv],
  ];
  for (const [cu, cv] of C) {
    bar(s.main, PG(cu, cv, -0.3), P(cu, cv, z + 0.05), 0.4, 'iron', lin('#2a5ad0'));
    spike(s.detail, P(cu, cv, z + 0.3), [0, 1, 0], 0.5, 0.14, 'brass');
  }
  // puddles at the exit
  for (const [pu, pv, pr] of [
    [u + hu + 1.6, v + 0.6, 1.3],
    [u + hu + 3.4, v - 1.2, 0.8],
    [u - hu - 1.2, v - 0.4, 0.7],
  ]) {
    const n = 9;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2;
      const a1 = ((k + 1) / n) * Math.PI * 2;
      const rr = a => pr * (0.75 + 0.25 * Math.sin(a * 3 + pu));
      poly(
        s.ground,
        [
          PG(pu, pv, 0.08),
          PG(pu + Math.cos(a0) * rr(a0) * 1.4, pv + Math.sin(a0) * rr(a0), 0.08),
          PG(pu + Math.cos(a1) * rr(a1) * 1.4, pv + Math.sin(a1) * rr(a1), 0.08),
        ],
        [uvIn('white', 0.3, 0.5), uvIn('white', 0.6, 0.4), uvIn('white', 0.7, 0.6)],
        lin('#3e5a72'),
        0.8,
      );
    }
  }
  quadT(s.up, P(...C[3], z), P(...C[2], z), P(...C[1], z), P(...C[0], z), 'roofFlat', lin('#b0aea8'), 0.95);
  for (let i = 0; i < 4; i++) {
    bar(s.main, P(...C[i], z + 0.1), P(...C[(i + 1) % 4], z + 0.1), 0.35, 'white', lin(TEAL));
  }
  pave(s.ground, u - hu - 0.5, v - hv + 0.1, u + hu + 0.5, v + hv - 0.1, 'washTiles', '#ffffff', r, 2.5, 2.0, 0.07);
  bar(s.detail, PG(u - hu, v - 1.0, 0.12), PG(u + hu, v - 1.0, 0.12), 0.18, 'hazard');
  // the gantry and its brushes, moved in update(): x along u, z along v
  const gantry = new THREE.Group();
  const posts = list();
  const H = 3.0;
  const half = hv - 0.55;
  const blue = lin('#2a5ad0');
  for (const side of [-1, 1]) {
    boxAt(posts, 0, side * half, 0, 0.22, 0.18, H, 'iron', blue);
    boxAt(posts, 0, side * (half + 0.1), 0, 0.32, 0.25, 0.25, 'iron', lin('#1a1a1a'));
  }
  boxAt(posts, 0, 0, H - 0.1, 0.3, half + 0.2, 0.35, 'iron', blue);
  boxAt(posts, 0, 0, H + 0.25, 0.5, 0.6, 0.35, 'brass', WHITE);
  gantry.add(meshOf([posts], mat) || new THREE.Group());
  const brushes = [];
  for (const side of [-1, 1]) {
    const bm = brushMesh(1.15, 2.4, mat);
    bm.position.set(0.55, 0.15, side * (half - 0.75));
    gantry.add(bm);
    brushes.push({mesh: bm, dir: side});
  }
  // the brush across the top lies along z
  const holder = new THREE.Object3D();
  holder.position.set(-0.45, 2.25, 0);
  holder.rotation.x = Math.PI / 2;
  const topBrush = brushMesh(0.95, 2 * half - 0.2, mat);
  topBrush.position.y = -(half - 0.1);
  holder.add(topBrush);
  gantry.add(holder);
  brushes.push({mesh: topBrush, dir: 1});
  gantry.rotation.y = -A;
  gantry.position.set(...P(u, v, base));
  own(b, z, [
    [
      [u - hu, v - hv],
      [u + hu, v - hv],
    ],
    [
      [u + hu, v + hv],
      [u - hu, v + hv],
    ],
  ]);
  // keep cars and props out of the bay and its ends
  for (let t = -hu - 2; t <= hu + 2; t += 2.5) {
    fileDoor(...M(u + t, v), 1.6);
  }
  for (const dv of [-2.5, 2.5]) {
    vacuum(s, u + hu + 5, v + dv);
  }
  const mp = [u - hu - 2.5, v + hv - 0.3];
  const gm = G(...mp);
  cube(s.main, mp[0], mp[1], gm - 0.1, 0.12, 0.12, 3.0, all('iron'), lin('#1a3a7a'));
  upright(s.main, [mp[0] - 0.14, mp[1] - 0.55], [mp[0] - 0.14, mp[1] + 0.55], gm + 0.9, gm + 2.9, 'washMenu', WHITE, 1.05);
  fileTrunk(...M(...mp), 0.3);
  const spray = sprayPoints();
  grow(s, [
    [u - hu - 6, v - hv - 2],
    [u + hu + 7, v + hv + 2],
  ]);
  return {
    b,
    s,
    u,
    v,
    hu,
    hv,
    base,
    paving: [u - hu - 0.5, v - hv, u + hu + 0.5, v + hv],
    gantry,
    brushes,
    spray,
    off: 0,
    spin: 6,
    floor: [
      [u - hu, v - hv],
      [u + hu, v - hv],
      [u + hu, v + hv],
      [u - hu, v + hv],
    ].flatMap(p => M(...p)),
    inside: false,
  };
}

/**
 * A box in a local list (x along u, z along v, y up), every face the whole
 * tile.
 * @param {!Object} m
 * @param {number} x
 * @param {number} z
 * @param {number} y Foot.
 * @param {number} hx
 * @param {number} hz
 * @param {number} h
 * @param {string} tile
 * @param {!Array<number>} tint
 */
function boxAt(m, x, z, y, hx, hz, h, tile, tint) {
  const K = (i, k, j) => [x + i * hx, y + k * h, z + j * hz];
  const faces = [
    [K(1, 0, 1), K(1, 0, -1), K(1, 1, -1), K(1, 1, 1), 0.8],
    [K(-1, 0, -1), K(-1, 0, 1), K(-1, 1, 1), K(-1, 1, -1), 0.8],
    [K(-1, 0, 1), K(1, 0, 1), K(1, 1, 1), K(-1, 1, 1), 0.9],
    [K(1, 0, -1), K(-1, 0, -1), K(-1, 1, -1), K(1, 1, -1), 0.9],
    [K(-1, 1, 1), K(1, 1, 1), K(1, 1, -1), K(-1, 1, -1), 1],
  ];
  for (const [a, b, c, d, sh] of faces) {
    quadT(m, a, b, c, d, tile, tint, sh);
  }
}

/**
 * A brush of the car wash: a cylinder of bristles on a steel core, standing
 * along y from 0 to h, turned about its axis in update().
 * @param {number} rad
 * @param {number} h
 * @param {!THREE.Material} mat
 * @return {!THREE.Object3D}
 */
function brushMesh(rad, h, mat) {
  const m = list();
  drum(m, [0, 0, 0], rad * 0.8, rad, 0.25, 10, 'brush', WHITE, null, 2);
  drum(m, [0, 0.25, 0], rad, rad, h - 0.5, 10, 'brush', WHITE, null, 2);
  drum(m, [0, h - 0.25, 0], rad, rad * 0.8, 0.25, 10, 'brush', WHITE, 'chrome', 2);
  drum(m, [0, -0.1, 0], 0.1, 0.1, h + 0.3, 4, 'chrome');
  const mesh = meshOf([m], mat) || new THREE.Object3D();
  mesh.castShadow = false;
  return mesh;
}

/**
 * Spray of water round the gantry: bluish droplets in one Points.
 * @return {!THREE.Points}
 */
function sprayPoints() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(235,248,255,0.9)');
  grad.addColorStop(0.5, 'rgba(190,225,250,0.45)');
  grad.addColorStop(1, 'rgba(180,220,250,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const n = 90;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({map: new THREE.CanvasTexture(c), size: 0.45, transparent: true, depthWrite: false, opacity: 0.85}),
  );
  pts.frustumCulled = false;
  return pts;
}

/**
 * A vacuum post: a riveted drum on a pillar with a hose hanging in a loop.
 * @param {!Object} s
 * @param {number} u
 * @param {number} v
 */
function vacuum(s, u, v) {
  const g = G(u, v);
  cube(s.main, u, v, g - 0.1, 0.25, 0.25, 1.4, all('iron'), lin('#2a5ad0'));
  drum(s.main, P(u, v, g + 1.3), 0.45, 0.45, 0.7, 8, 'brass', WHITE, 'iron');
  drum(s.detail, P(u, v, g + 2.0), 0.2, 0.05, 0.25, 6, 'iron');
  quadT(
    s.detail,
    P(u - 0.15, v + 0.27, g + 0.8),
    P(u + 0.15, v + 0.27, g + 0.8),
    P(u + 0.15, v + 0.27, g + 1.1),
    P(u - 0.15, v + 0.27, g + 1.1),
    'glow',
    lin('#80ff90'),
    GLOW,
  );
  let prev = P(u + 0.25, v, g + 1.1);
  for (let k = 1; k <= 6; k++) {
    const a = (k / 6) * Math.PI * 1.6;
    const next = P(u + 0.35 + Math.sin(a) * 0.3, v + 0.1, g + 1.1 - (1 - Math.cos(a)) * 0.35);
    rod(s.detail, prev, next, 0.07, 0.07, 4, 'rubber');
    prev = next;
  }
  fileTrunk(...M(u, v), 0.45);
}

/**
 * The car wash at work: the gantry rides slowly to and fro, resting at the
 * ends, the brushes turn, the spray falls round it.
 * @param {!Object} W
 * @param {number} x
 * @param {number} y
 * @param {number} dt
 * @param {number} clock Elapsed animation time in seconds.
 */
export function runWash(W, x, y, dt, clock) {
  const near = away([W.b.x0, W.b.y0, W.b.x1, W.b.y1], x, y) < 80;
  W.gantry.visible = near;
  W.spray.visible = near && W.spin > 1.5;
  if (!near) {
    return;
  }
  // rides to and fro; with the hero in the bay it backs off to the far end
  // and lets its brushes run down, as a light barrier would make it
  const k = Math.max(-1, Math.min(1, Math.sin(clock * 0.25) * 1.25));
  const hu = local(F, x, y)[0] - W.u;
  const want = W.inside ? (hu > 0 ? -1 : 1) * (W.hu - 1.4) : k * (W.hu - 1.4);
  W.off += Math.max(-dt * 1.5, Math.min(dt * 1.5, want - W.off));
  W.spin += ((W.inside ? 0 : 6) - W.spin) * Math.min(1, dt * 1.5);
  const off = W.off;
  W.gantry.position.set(...P(W.u + off, W.v, W.base));
  for (const br of W.brushes) {
    br.mesh.rotation.y += br.dir * W.spin * dt;
  }
  const pos = W.spray.geometry.attributes.position;
  const n = pos.count;
  for (let i = 0; i < n; i++) {
    const t = (clock * 0.9 + i / n) % 1;
    const sv = ((i % 3) - 1) * (W.hv - 1.4) + Math.sin(i * 7.1) * 0.6;
    const su = off + 0.4 + Math.sin(i * 3.3) * 0.5 + t * 0.3;
    pos.setXYZ(i, ...P(W.u + su, W.v + sv, W.base + 3.0 - t * 2.9 + Math.sin(i) * 0.2));
  }
  pos.needsUpdate = true;
}

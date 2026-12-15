import {clamp, fileDoor, groundAt} from '../world.js';
import {GLOW} from './building-material.js';
import {DOWN, UP, WHITE, beam, box, clipHalf, pole, poly, quadT, rod, spike, uvIn} from './house-mesh.js';
import {roofZ} from './house-roofs.js';
import {rowGoesOn} from './house-site.js';
import {bayTile, tintOf} from './house-style.js';

// ------------------------------------------------------------------- walls

/**
 * The roof line over a wall as straight pieces: [s, z, slope] where the wall
 * must stay below z + slope * (s' - s).
 * @param {!Object} R
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off How far the wall stands out.
 * @param {number} s0
 * @param {number} s1
 * @return {!Array<!Array<number>>}
 */
function roofLine(R, A, dir, nrm, off, s0, s1) {
  const pts = [];
  const n = Math.max(2, Math.ceil((s1 - s0) / 0.25));
  for (let k = 0; k <= n; k++) {
    const s = s0 + ((s1 - s0) * k) / n;
    pts.push([s, roofZ(R, A[0] + dir[0] * s + nrm[0] * off, A[1] + dir[1] * s + nrm[1] * off) - 0.08]);
  }
  const lines = [];
  for (let k = 0; k < n; k++) {
    const slope = (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]);
    const last = lines[lines.length - 1];
    if (last && Math.abs(last[2] - slope) < 1e-3) {
      continue;
    }
    lines.push([pts[k][0], pts[k][1], slope]);
  }
  return lines;
}

/**
 * How high the roof line is at s.
 * @param {!Array<!Array<number>>} lines
 * @param {number} s
 * @return {number}
 */
const lineAt = (lines, s) => Math.min(...lines.map(([ls, lz, k]) => lz + k * (s - ls)));

/**
 * Where the bays of a wall begin and end.
 * @param {number} L
 * @param {number} bayW
 * @param {number} door Width of a wide door bay in the middle, or 0.
 * @return {!Array<number>}
 */
function columns(L, bayW, door) {
  if (door && L > door + 1) {
    const side = (L - door) / 2;
    const k = Math.max(1, Math.round(side / bayW));
    const cols = [];
    for (let i = 0; i <= k; i++) {
      cols.push((side * i) / k);
    }
    for (let i = 0; i <= k; i++) {
      cols.push(side + door + (side * i) / k);
    }
    return cols;
  }
  const n = Math.max(1, Math.round(L / bayW));
  return Array.from({length: n + 1}, (_, i) => (L * i) / n);
}

/**
 * The role of a bay in a row.
 * @param {!Object} H
 * @param {!Object} b
 * @param {number} j
 * @param {number} nb
 * @param {number} row 0 for the ground floor.
 * @param {boolean} gable
 * @param {number} door Index of the door bay on this wall, or -1.
 * @param {boolean} barnDoor
 * @return {string}
 */
function roleOf(H, b, j, nb, row, gable, door, barnDoor) {
  if (row === 0 && door >= 0 && (j === door || (barnDoor && nb >= 4 && j === door - 1))) {
    return barnDoor ? 'barn' : 'door';
  }
  const k = Math.min(j, nb - 1 - j);
  if (gable) {
    return Math.abs(j - (nb - 1) / 2) < 0.6 && row === -1 ? 'gableWin' : 'gable';
  }
  const barnish = 'ydgim'.includes(b.k);
  if (barnish) {
    return row === 0 && k > 0 && k % 3 === 1 && nb >= 3 ? 'win' : 'wall';
  }
  if (nb >= 3 && k === 0) {
    return 'end';
  }
  const w = H.wins;
  return w[(k - (nb >= 3 ? 1 : 0) + row) % w.length] === 'w' ? 'win' : 'wall';
}

/**
 * How far wall ends reach past each corner per metre out from the wall, so
 * that faces standing out from two walls meet in a mitre.
 * @param {!Array<!Array<number>>} q
 * @return {!Array<number>}
 */
function cornerReach(q) {
  const n = q.length;
  return q.map((c, i) => {
    const a = q[(i + n - 1) % n];
    const d = q[(i + 1) % n];
    const e1 = [c[0] - a[0], c[1] - a[1]];
    const e2 = [d[0] - c[0], d[1] - c[1]];
    const turn = Math.atan2(e1[0] * e2[1] - e1[1] * e2[0], e1[0] * e2[0] + e1[1] * e2[1]);
    return clamp(Math.tan(turn / 2), -1.5, 1.5);
  });
}

/**
 * Adds all walls of a building, bay by bay, up under the roof, with corner
 * posts, storey beams and the joist ends of the jetties.
 * @param {!Object} L Lists: low (ground floor) and up (the rest).
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F Floors: base, top, n, sh.
 * @param {number} front Index of the street side.
 * @param {function(): number} r
 */
export function walls(L, b, q, R, H, F, front, r) {
  const n = q.length;
  const reach = cornerReach(q);
  const barnDoor = 'ydgi'.includes(b.k);
  for (let i = 0; i < n; i++) {
    const A = q[i];
    const B = q[(i + 1) % n];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const back = [-nrm[0], 0, -nrm[1]];
    const isFront = i === front;
    const cols = columns(len, H.bayW, isFront && b.enter ? 2.4 : 0);
    const nb = cols.length - 1;
    let door = -1;
    if (isFront) {
      door = b.enter ? cols.findIndex(c => c > len / 2 - 0.1) - 1 : nb >> 1;
      b.door = {s0: cols[door], s1: cols[door + 1], A, dir, nrm, len, edge: i};
      // keep the way to the door free: 3 m out, as wide as the doorway
      const mid = (cols[door] + cols[door + 1]) / 2;
      for (const out of [1.2, 2.6]) {
        fileDoor(A[0] + dir[0] * mid + nrm[0] * out, A[1] + dir[1] * mid + nrm[1] * out, 1.4);
      }
    }
    const top = F.base + F.n * F.sh;
    const lines = roofLine(R, A, dir, nrm, H.jetty * (F.n - 1), -1, len + 1);
    const peak = Math.max(...lines.map(([s, z]) => z), lineAt(lines, len));
    // rows: the storeys, then rows of gable up to the peak
    const rows = [];
    for (let k = 0; k < F.n; k++) {
      rows.push({z0: F.base + k * F.sh, k, gable: false});
    }
    for (let z = top, g = -1; z < peak - 0.05; z += F.sh, g--) {
      rows.push({z0: z, k: g, gable: true});
    }
    const keep = [H.d, H.dn];
    for (const row of rows) {
      const off = H.jetty * (row.gable ? F.n - 1 : row.k);
      const z1 = row.z0 + F.sh;
      const fam = row.gable ? H.gable : row.k === 0 ? H.ground : H.upper;
      const out = row.k === 0 ? L.low : L.up;
      if (b.enter) {
        H.d = out.d;
        H.dn = out.n;
      }
      const tint = tintOf(H, fam);
      for (let j = 0; j < nb; j++) {
        const s0 = j === 0 ? -off * reach[i] : cols[j];
        const s1 = j === nb - 1 ? len + off * reach[(i + 1) % n] : cols[j + 1];
        const role = roleOf(H, b, j, nb, row.gable ? row.k : row.k, row.gable, door, barnDoor);
        const tile = bayTile(H, fam, role);
        const mirror = role === 'barn' ? j === door - 1 : j > (nb - 1) / 2;
        if (role === 'door' && b.enter) {
          // an open doorway: only the lintel part of the bay
          piece(
            out.wall,
            [
              [s0, row.z0 + 2.35],
              [s1, row.z0 + 2.35],
              [s1, z1],
              [s0, z1],
            ],
            lines,
            A,
            dir,
            nrm,
            off,
            cols[j],
            cols[j + 1],
            row.z0,
            F.sh,
            tile,
            tint,
            mirror,
            F.base,
          );
          continue;
        }
        piece(
          out.wall,
          [
            [s0, row.z0],
            [s1, row.z0],
            [s1, z1],
            [s0, z1],
          ],
          lines,
          A,
          dir,
          nrm,
          off,
          cols[j],
          cols[j + 1],
          row.z0,
          F.sh,
          tile,
          tint,
          mirror,
          F.base,
        );
        if (role === 'win' && !row.gable) {
          windowFrame(H, fam, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh);
          if (tile !== 'winShut' && tile !== 'planksWin' && r() < 0.22) {
            litPane(H, fam, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh, mirror);
          }
        }
        if (role === 'door') {
          doorFrame(H, A, dir, nrm, off, cols[j], cols[j + 1], row.z0, F.sh);
        }
      }
      // very far away the bays merge in threes, painted like the middle one
      const groups = Math.ceil(nb / 3);
      for (let g = 0; g < groups; g++) {
        const j0 = Math.round((nb * g) / groups);
        const j1 = Math.round((nb * (g + 1)) / groups);
        const s0 = j0 === 0 ? -off * reach[i] : cols[j0];
        const s1 = j1 === nb ? len + off * reach[(i + 1) % n] : cols[j1];
        const role = roleOf(H, b, (j0 + j1 - 1) >> 1, nb, row.k, row.gable, door, barnDoor);
        const tile = bayTile(H, fam, role === 'door' || role === 'barn' ? 'wall' : role);
        piece(
          H.vfar,
          [
            [s0, row.z0],
            [s1, row.z0],
            [s1, z1],
            [s0, z1],
          ],
          lines,
          A,
          dir,
          nrm,
          off,
          cols[j0],
          cols[j1],
          row.z0,
          F.sh,
          tile,
          tint,
          false,
          F.base,
        );
      }
      if (row.gable || H.ground === 'none') {
        continue;
      }
      // the beam along the top of the storey, standing proud of the wall;
      // beams of neighbouring walls differ in thickness so their faces do not
      // fight where they cross at the corner
      const t = 0.32 + 0.07 * (n % 2 && i === n - 1 ? -1 : i % 2);
      const zb = z1 - 0.05;
      // the front 2.5 cm off a jetty of 0.2 or 0.25 above
      const bo = off + 0.225 - t / 2;
      if (zb < lineAt(lines, len / 2) + 0.1) {
        // past the corners, but not into the beams of the next house of a row
        const e0 = rowGoesOn(b, A, dir, nrm, -0.3) ? 0 : -off * reach[i] - 0.1;
        const e1 = rowGoesOn(b, A, dir, nrm, len + 0.3) ? len : len + off * reach[(i + 1) % n] + 0.1;
        const p0 = [A[0] + dir[0] * e0 + nrm[0] * bo, zb, A[1] + dir[1] * e0 + nrm[1] * bo];
        const p1 = [A[0] + dir[0] * e1 + nrm[0] * bo, zb, A[1] + dir[1] * e1 + nrm[1] * bo];
        const wood = H.post === 'postIron' ? 'woodDark' : H.post === 'logRope' ? 'log' : H.post;
        beam(out.t, p0, p1, t, wood, 1, back);
        beam(H.far, p0, p1, t, wood, 1, [back, UP, DOWN]);
      }
      // a log band lashed to stone and clay walls, held by iron brackets
      if (H.bands && (fam === 'stone' || fam === 'adobe') && len > 2) {
        const zl = row.z0 + F.sh * 0.84;
        // the brackets end 3.5 cm under the storey beam
        const zc = Math.min(zl, zb - t / 2 - 0.275);
        const q0 = [A[0] + nrm[0] * (off + 0.16), zl, A[1] + nrm[1] * (off + 0.16)];
        const q1 = [A[0] + dir[0] * len + nrm[0] * (off + 0.16), zl, A[1] + dir[1] * len + nrm[1] * (off + 0.16)];
        pole(out.t, q0, q1, 0.3, 'logRope', 1, back);
        for (let s = 0.8; s < len - 0.5; s += 2.2) {
          const c = [A[0] + dir[0] * s + nrm[0] * (off + 0.1), zc, A[1] + dir[1] * s + nrm[1] * (off + 0.1)];
          box(H.dn, c, [dir[0] * 0.09, 0, dir[1] * 0.09], [0, 0.24, 0], [nrm[0] * 0.13, 0, nrm[1] * 0.13], 'iron', WHITE, 'iron', back);
        }
      }
      // joist ends under a jetty
      if (H.jetty && row.k < F.n - 1) {
        for (let s = 0.5; s < len - 0.3; s += 0.9) {
          const x = A[0] + dir[0] * s;
          const y = A[1] + dir[1] * s;
          rod(
            H.dn,
            [x + nrm[0] * (off - 0.1), z1 - 0.15, y + nrm[1] * (off - 0.1)],
            [x + nrm[0] * (off + H.jetty + 0.12), z1 - 0.15, y + nrm[1] * (off + H.jetty + 0.12)],
            0.2,
            0.2,
            3,
            'woodDark',
            WHITE,
            1,
            -Math.PI / 6,
            UP,
          );
        }
      }
    }
    [H.d, H.dn] = keep;
  }
  corners(L, b, q, R, H, F, reach);
}

// Where the painted window sits in its bay, by wall family: half its width
// as part of the bay, and its foot and head as parts of the storey.
const PANES = {
  fach: [0.205, 0.355, 0.707],
  adobe: [0.227, 0.433, 0.707],
  logs: [0.176, 0.433, 0.668],
  planks: [0.176, 0.433, 0.648],
  stone: [0.188, 0.434, 0.688],
};

/**
 * Builds a chunky frame round a painted window: a heavy lintel, posts, a
 * sill, and on some houses a box of flowers.
 * @param {!Object} H
 * @param {string} fam
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0 Foot of the storey.
 * @param {number} sh Height of the storey.
 */
function windowFrame(H, fam, A, dir, nrm, off, c0, c1, z0, sh) {
  const [wf, f0, f1] = PANES[fam] || PANES.fach;
  if (fam === 'stone' && H.slits) {
    return;
  }
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * wf + 0.04;
  const zb = z0 + sh * f0 - 0.06;
  const zt = z0 + sh * f1 + 0.06;
  const p = (s, out, h) => [A[0] + dir[0] * s + nrm[0] * (off + out), h, A[1] + dir[1] * s + nrm[1] * (off + out)];
  const rough = fam === 'adobe' || fam === 'logs';
  const wood = rough ? 'log' : 'woodDark';
  const back = [-nrm[0], 0, -nrm[1]];
  // a lintel and a sill standing out of the wall; the posts are painted
  const over = rough ? 0.3 : 0.18;
  rod(H.d, p(sm - hw - over, 0.1, zt + 0.08), p(sm + hw + over, 0.1, zt + 0.08), 0.2, 0.2, 4, wood, WHITE, 1, 0, back);
  beam(H.d, p(sm - hw - 0.12, 0.12, zb - 0.02), p(sm + hw + 0.12, 0.12, zb - 0.02), 0.15, 'woodLight', 1, back);
  if (!H.flowers || rough || (sm * 7.3) % 1 < 0.4) {
    return;
  }
  const ex = [dir[0] * hw, 0, dir[1] * hw];
  const ez = [nrm[0] * 0.13, 0, nrm[1] * 0.13];
  box(H.d, p(sm, 0.25, zb - 0.1), ex, [0, 0.12, 0], ez, 'crate', WHITE, 'flowers', back);
  // flowers spilling over the edge
  quadT(H.d, p(sm - hw, 0.39, zb - 0.1), p(sm + hw, 0.39, zb - 0.1), p(sm + hw, 0.41, zb + 0.16), p(sm - hw, 0.41, zb + 0.16), 'flowers');
}

/**
 * Lays a pane of warm light over a painted window, as if a fire burned
 * inside.
 * @param {!Object} H
 * @param {string} fam
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0
 * @param {number} sh
 * @param {boolean} mirror
 */
function litPane(H, fam, A, dir, nrm, off, c0, c1, z0, sh, mirror) {
  const [wf, f0, f1] = PANES[fam] || PANES.fach;
  if (fam === 'stone' && H.slits) {
    return;
  }
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * (wf - 0.03);
  const zb = z0 + sh * (f0 + 0.015);
  const zt = z0 + sh * (f1 - 0.015);
  // 5 cm out: closer, the pane and the painted window flicker from afar
  const p = (s, h) => [A[0] + dir[0] * s + nrm[0] * (off + 0.05), h, A[1] + dir[1] * s + nrm[1] * (off + 0.05)];
  const a = mirror ? 1 : 0;
  quadT(H.lit, p(sm - hw, zb), p(sm + hw, zb), p(sm + hw, zt), p(sm - hw, zt), fam === 'adobe' ? 'litHole' : 'litPane', WHITE, GLOW, [
    a,
    0,
    1 - a,
    1,
  ]);
}

/**
 * Builds a heavy frame round a painted door: posts banded with iron, a
 * thick lintel with spiked ends.
 * @param {!Object} H
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0
 * @param {number} c1
 * @param {number} z0 Foot of the storey.
 * @param {number} sh Height of the storey.
 */
function doorFrame(H, A, dir, nrm, off, c0, c1, z0, sh) {
  const sm = (c0 + c1) / 2;
  const hw = (c1 - c0) * 0.3 + 0.05;
  const zt = z0 + sh * 0.766 + 0.08;
  const p = (s, out, h) => [A[0] + dir[0] * s + nrm[0] * (off + out), h, A[1] + dir[1] * s + nrm[1] * (off + out)];
  for (const s of [-hw, hw]) {
    rod(H.d, p(sm + s, 0.12, z0 - 0.3), p(sm + s, 0.12, zt), 0.24, 0.22, 4, 'postIron', WHITE, 1, -Math.atan2(nrm[1], nrm[0]), [
      -nrm[0],
      0,
      -nrm[1],
    ]);
  }
  rod(H.d, p(sm - hw - 0.45, 0.16, zt + 0.1), p(sm + hw + 0.45, 0.16, zt + 0.1), 0.32, 0.32, 6, 'log');
  for (const e of [-1, 1]) {
    spike(H.d, p(sm + e * (hw + 0.45), 0.16, zt + 0.1), [dir[0] * e, 0.25, dir[1] * e], 0.45, 0.2);
  }
}

/**
 * Adds one piece of wall: a bay cut to the roof line, mapped onto its tile.
 * @param {!Object} m
 * @param {!Array<!Array<number>>} rect s, z corners.
 * @param {!Array<!Array<number>>} lines Roof line.
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} off
 * @param {number} c0 Start of the bay, for the tile.
 * @param {number} c1 End of the bay.
 * @param {number} z0 Foot of the row.
 * @param {number} sh Height of a row.
 * @param {string} tile
 * @param {!Array<number>} tint
 * @param {boolean} mirror
 * @param {number} base Foot of the wall, for the painted shadow there.
 */
function piece(m, rect, lines, A, dir, nrm, off, c0, c1, z0, sh, tile, tint, mirror, base) {
  let pts = rect;
  for (const [ls, lz, k] of lines) {
    if (pts.length < 3) {
      return;
    }
    pts = clipHalf(pts, ([s, z]) => lz + k * (s - ls) - z);
  }
  if (pts.length < 3) {
    return;
  }
  const w = c1 - c0;
  poly(
    m,
    pts.map(([s, z]) => [A[0] + dir[0] * s + nrm[0] * off, z, A[1] + dir[1] * s + nrm[1] * off]),
    pts.map(([s, z]) => {
      const f = clamp((s - c0) / w, 0, 1);
      return uvIn(tile, mirror ? 1 - f : f, clamp((z - z0) / sh, 0, 1));
    }),
    tint,
    pts.map(([s, z]) => {
      const foot = clamp(0.68 + ((z - base) / 1.6) * 0.32, 0.68, 1);
      const eave = 1 - 0.3 * clamp((z - (lineAt(lines, s) - 1.4)) / 1.4, 0, 1);
      return foot * eave;
    }),
  );
}

/**
 * Adds the corner posts, storey by storey, following the jetties.
 * @param {!Object} L
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {!Object} R
 * @param {!Object} H
 * @param {!Object} F
 * @param {!Array<number>} reach
 */
function corners(L, b, q, R, H, F, reach) {
  const n = q.length;
  for (let i = 0; i < n; i++) {
    if (reach[i] < 0.2 || (H.round && i % 3)) {
      continue;
    }
    const c = q[i];
    const a = q[(i + n - 1) % n];
    const d = q[(i + 1) % n];
    const la = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const ld = Math.hypot(d[0] - c[0], d[1] - c[1]);
    // the corner's outward direction, as long as one metre of jetty needs
    const n1 = [(c[1] - a[1]) / la, -(c[0] - a[0]) / la];
    const n2 = [(d[1] - c[1]) / ld, -(d[0] - c[0]) / ld];
    // where a row of houses joins, the house before has the post
    if (rowGoesOn(b, c, [-n2[1], n2[0]], n2, -0.3)) {
      continue;
    }
    const mx = n1[0] + n2[0];
    const my = n1[1] + n2[1];
    const k = 1 / Math.max(0.3, mx * n1[0] + my * n1[1]);
    const twist = -Math.atan2(n2[1], n2[0]);
    const sq = H.post === 'woodDark' || H.post === 'postIron';
    if (!H.jetty && L.low.t === L.up.t) {
      // without jetties one post runs up all storeys
      const x = c[0] + mx * k * 0.06;
      const y = c[1] + my * k * 0.06;
      const z1 = Math.min(F.base + F.n * F.sh, roofZ(R, x, y) - 0.05);
      rod(L.low.t, [x, F.base - 0.3, y], [x, z1, y], sq ? 0.46 : 0.5, sq ? 0.46 : 0.42, sq ? 4 : 6, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      rod(H.far, [x, F.base - 0.3, y], [x, z1, y], 0.46, 0.44, 4, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      continue;
    }
    for (let s = 0; s < F.n; s++) {
      const off = H.jetty * s + 0.06;
      const x = c[0] + mx * k * off;
      const y = c[1] + my * k * off;
      const z0 = s === 0 ? F.base - 0.3 : F.base + s * F.sh;
      const z1 = Math.min(F.base + (s + 1) * F.sh, roofZ(R, x, y) - 0.05);
      const m = s === 0 ? L.low.t : L.up.t;
      rod(m, [x, z0, y], [x, z1, y], sq ? 0.46 : 0.5, sq ? 0.46 : 0.42, sq ? 4 : 6, H.post, WHITE, 1, twist, [-mx, 0, -my]);
      if (s === F.n - 1) {
        // far away one post from the plinth up
        rod(H.far, [c[0] + mx * k * 0.06, F.base - 0.3, c[1] + my * k * 0.06], [x, z1, y], 0.46, 0.44, 4, H.post, WHITE, 1, twist, [
          -mx,
          0,
          -my,
        ]);
      }
    }
  }
}

/**
 * Adds the stone plinth all round, a little wider than the walls.
 * @param {!Object} m WALLS list.
 * @param {!Object} b
 * @param {!Array<!Array<number>>} q
 * @param {number} lo Lowest ground.
 * @param {number} base Top of the plinth.
 * @param {!Object} H
 * @param {?Object} door Leaves a gap there.
 */
export function plinth(m, b, q, lo, base, H, door) {
  const n = q.length;
  const reach = cornerReach(q);
  for (let i = 0; i < n; i++) {
    const A = q[i];
    const B = q[(i + 1) % n];
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const dir = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
    const nrm = [dir[1], -dir[0]];
    const o = 0.14;
    // no reach past a corner into the next house of a row
    const ends = [rowGoesOn(b, A, dir, nrm, -0.3) ? 0 : reach[i], rowGoesOn(b, A, dir, nrm, len + 0.3) ? 0 : reach[(i + 1) % n]];
    for (let s = -o; s < len + o - 0.01; s += 6) {
      const s1 = Math.min(len + o, s + 6);
      if (door && door.edge === i && s1 > door.s0 && s < door.s1) {
        // leave the doorway open
        for (const [g0, g1] of [
          [s, door.s0 + 0.15],
          [door.s1 - 0.15, s1],
        ]) {
          if (g1 > g0 + 0.05) {
            plinthPiece(m, A, dir, nrm, o, g0, g1, lo, base, H, len, ends);
          }
        }
        continue;
      }
      plinthPiece(m, A, dir, nrm, o, s, s1, lo, base, H, len, ends);
    }
  }
}

/**
 * One stretch of plinth, in rows of a metre so the tile does not stretch.
 * @param {!Object} m
 * @param {!Array<number>} A
 * @param {!Array<number>} dir
 * @param {!Array<number>} nrm
 * @param {number} o
 * @param {number} s0
 * @param {number} s1
 * @param {number} lo
 * @param {number} base
 * @param {!Object} H
 * @param {number} len Length of the wall.
 * @param {!Array<number>} ends Corner reach at its start and end.
 */
function plinthPiece(m, A, dir, nrm, o, s0, s1, lo, base, H, len, ends) {
  const pt = (s, z, out) => [A[0] + dir[0] * s + nrm[0] * out, z, A[1] + dir[1] * s + nrm[1] * out];
  // down to the ground under this piece only, not the lowest of the house
  let ground = Infinity;
  for (let k = 0; k <= Math.ceil((s1 - s0) / 1.5); k++) {
    const s = Math.min(s1, s0 + k * 1.5);
    ground = Math.min(ground, groundAt(A[0] + dir[0] * s + nrm[0] * 0.4, A[1] + dir[1] * s + nrm[1] * 0.4));
  }
  lo = Math.max(lo, ground);
  // the plinth leans out towards its foot, battered like a fort wall
  const out = z => o + 0.32 * clamp((base - z) / 1.4, 0, 1);
  // at the corners, by how far out from the wall: mitred, so the plinths of
  // two walls meet instead of overlapping
  const a = d => (s0 <= -o + 1e-6 ? -d * ends[0] : s0);
  const b = d => (s1 >= len + o - 1e-6 ? len + d * ends[1] : s1);
  // rows of the metre-high tile, stretched to 1.3 m at most
  const rows = Math.ceil((base - lo + 0.6) / 1.3 - 0.01);
  for (let k = 0; k < rows; k++) {
    const z1 = base - k * 1.3;
    const z0 = Math.max(lo - 0.6, z1 - 1.3);
    quadT(
      m,
      pt(a(out(z0)), z0, out(z0)),
      pt(b(out(z0)), z0, out(z0)),
      pt(b(out(z1)), z1, out(z1)),
      pt(a(out(z1)), z1, out(z1)),
      'plinth',
      H.stone,
      [0.6, 0.6, 0.85, 0.85],
      [0, 0, (s1 - s0) / 6, Math.min(1, z1 - z0)],
    );
  }
  // the top, a ledge back to the wall
  quadT(m, pt(a(o), base, o), pt(b(o), base, o), pt(b(-0.05), base, -0.05), pt(a(-0.05), base, -0.05), 'plinth', H.stone, 1, [
    0,
    0.8,
    (s1 - s0) / 6,
    1,
  ]);
  // far away one face down to the ground
  const foot = lo - 0.6;
  for (const far of [H.far, H.vfar]) {
    quadT(
      far,
      pt(a(out(foot)), foot, out(foot)),
      pt(b(out(foot)), foot, out(foot)),
      pt(b(o), base, o),
      pt(a(o), base, o),
      'plinth',
      H.stone,
      [0.6, 0.6, 0.85, 0.85],
      [0, 0, (s1 - s0) / 6, Math.min(1, base - foot)],
    );
  }
}

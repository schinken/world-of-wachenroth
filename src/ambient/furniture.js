import {beam, meshOf} from '../mesh.js';
import {standAt} from '../props/props.js';
import {blocked, fileTrunk, freeSpot, tone} from '../world.js';
import {CAMP, SEATS, spotFor} from './places.js';

/**
 * A beer table with two benches (a Bierzeltgarnitur), a bench with a back,
 * or a log to sit on; files where one sits.
 * @param {!Object} m Lists pos and col.
 * @param {string} kind table, bench or log
 * @param {number} x
 * @param {number} y
 * @param {number} ux Along it.
 * @param {number} uy
 * @param {!Array<!Object>} seats
 */
function furniture(m, kind, x, y, ux, uy, seats) {
  const nx = -uy;
  const ny = ux;
  const h = standAt(x, y);
  const p = (s, t, z) => [x + ux * s + nx * t, h + z, y + uy * s + ny * t];
  const wood = tone('#a07a4a');
  const dark = tone('#6a4a2a');
  const iron = tone('#7a7a78');
  const half = kind === 'log' ? 0.9 : kind === 'bench' ? 0.85 : 1.1;
  if (kind === 'log') {
    beam(m, p(-half, 0, 0.2), p(half, 0, 0.2), 0.38, dark);
    seats.push(seat(p(0, 0.1, 0), nx, ny));
    fileTrunk(x, y, 0.35);
    return;
  }
  const benches = kind === 'table' ? [-0.62, 0.62] : [0];
  for (const t of benches) {
    for (const k of [-0.07, 0.07]) {
      beam(m, p(-half, t + k, 0.44), p(half, t + k, 0.44), 0.13, wood);
    }
    for (const s of [-half + 0.15, half - 0.15]) {
      beam(m, p(s, t - 0.1, 0), p(s, t, 0.42), 0.04, iron);
      beam(m, p(s, t + 0.1, 0), p(s, t, 0.42), 0.04, iron);
    }
    // sit facing the table (or the bench's front)
    const out = kind === 'table' ? -Math.sign(t) : 1;
    for (const s of kind === 'table' ? [-0.55, 0.55] : [-0.4, 0.4]) {
      seats.push(seat(p(s, t, 0), nx * out, ny * out));
    }
  }
  if (kind === 'table') {
    // fill the benches face to face
    const [a, b, c, d] = seats.splice(-4);
    seats.push(a, c, b, d);
  }
  if (kind === 'bench') {
    for (const z of [0.68, 0.84]) {
      beam(m, p(-half, -0.18, z), p(half, -0.18, z), 0.1, wood);
    }
    for (const s of [-half + 0.1, half - 0.1]) {
      beam(m, p(s, -0.18, 0), p(s, -0.18, 0.9), 0.06, dark);
    }
    for (const s of [-0.5, 0.5]) {
      fileTrunk(x + ux * s, y + uy * s, 0.3);
    }
    return;
  }
  for (let k = -0.21; k <= 0.22; k += 0.105) {
    beam(m, p(-half, k, 0.76), p(half, k, 0.76), 0.105, wood);
  }
  for (const s of [-half + 0.2, half - 0.2]) {
    beam(m, p(s, -0.2, 0), p(s, 0.2, 0.74), 0.04, iron);
    beam(m, p(s, 0.2, 0), p(s, -0.2, 0.74), 0.04, iron);
  }
  for (const s of [-0.8, 0, 0.8]) {
    for (const t of [-0.62, 0, 0.62]) {
      fileTrunk(x + ux * s + nx * t, y + uy * s + ny * t, 0.4);
    }
  }
}

/**
 * A place to sit.
 * @param {!Array<number>} at Scene x, height, z.
 * @param {number} fx Which way the sitter looks.
 * @param {number} fy
 * @return {!Object}
 */
function seat(at, fx, fy) {
  return {x: at[0], y: at[2], face: Math.atan2(fx, fy), taken: null};
}

/**
 * Sets out beer tables by the club and the Grüner Baum, the bench by the
 * church and a log at the camp fire.
 * @param {!THREE.Scene} scene
 */
export function furnish(scene) {
  const m = {pos: [], col: []};
  const club = spotFor('club');
  // along the road and a step back from it, so the benches stay off it
  const [tx, ty] = freeSpot(club.x + club.ux * 3 + Math.sin(club.face), club.y + club.uy * 3 + Math.cos(club.face), 1.5);
  furniture(m, 'table', tx, ty, club.ux, club.uy, SEATS.club);
  const inn = spotFor('inn');
  const [ix, iy] = freeSpot(inn.x - inn.ux * 4 + Math.sin(inn.face), inn.y - inn.uy * 4 + Math.cos(inn.face), 1.5);
  furniture(m, 'table', ix, iy, inn.ux, inn.uy, SEATS.inn);
  const church = spotFor('church');
  const [bx, by] = freeSpot(church.x - church.ux * 6, church.y - church.uy * 6, 1.1);
  // the back to the church, looking at the road
  const s = Math.sin(church.face) * -church.uy + Math.cos(church.face) * church.ux > 0 ? 1 : -1;
  furniture(m, 'bench', bx, by, -church.ux * s, -church.uy * s, SEATS.church);
  if (CAMP.fire) {
    const [fx, fy] = CAMP.fire;
    for (let k = 0; k < 8; k++) {
      const a = k * 0.8 + 0.4;
      const x = fx + Math.cos(a) * 2.3;
      const y = fy + Math.sin(a) * 2.3;
      if (!blocked(x, y, 0.9)) {
        // along the ring, looking in at the fire
        furniture(m, 'log', x, y, -Math.sin(a), Math.cos(a), SEATS.camp);
        SEATS.camp[SEATS.camp.length - 1].face = Math.atan2(fx - x, fy - y);
        break;
      }
    }
  }
  if (m.pos.length) {
    scene.add(meshOf(m));
  }
}

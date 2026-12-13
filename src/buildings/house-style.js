import {lin} from './house-mesh.js';

// One warm palette. Plaster and adobe: ochre, clay, rust, cream.
const PLASTER = ['#f0d0a0', '#e8b888', '#d89870', '#f4e8d8', '#e0a878', '#c88060', '#ecc890', '#e8dcd8', '#dcd0d4', '#f0c080'];
const STONE = ['#e0d8d0', '#d0c4b8', '#c8c0c8', '#d8ccc0', '#c0b8c0'];
const PLANKS = ['#b08860', '#a07050', '#c09870', '#a86848', '#98887a', '#b89068'];
const LOGS = ['#c0a080', '#b09070', '#a88868', '#c8a888'];
// Hides by the roof colour seen from the air.
export const HIDES = {
  r: ['#984434', '#8c3c2e', '#a0503c', '#843a2c'],
  o: ['#b8643c', '#a85a38', '#c07048', '#a05030'],
  d: ['#8a5a40', '#7a4a34', '#966a4c', '#6a4430'],
  b: ['#7a5038', '#6a4430', '#8a6048', '#5a3a2a'],
  g: ['#a08870', '#8a7462', '#b09a80', '#94806a'],
  l: ['#e0b888', '#d8a874', '#e8c49a', '#d0a070'],
  w: ['#f0dcc0', '#e8d0b0', '#f4e4cc', '#e0c8a4'],
};
const THATCH = ['#e0d0b0', '#d0c0a0', '#c8b490', '#e8d8b8'];
export const BANNERS = ['#c02818', '#b02010', '#a01c14', '#c8401c', '#3a2a28'];
export const SHIELDS = ['#c02818', '#e8d8b0', '#2a2a30', '#c08030'];

// ------------------------------------------------------------------- style

/**
 * Picks one of a list.
 * @param {!Array} a
 * @param {function(): number} r
 * @return {*}
 */
export const pick = (a, r) => a[(r() * a.length) | 0];

/**
 * How a building looks: wall families per floor, colours, roof, crest and
 * ornaments, chosen by its kind and by chance.
 * @param {!Object} b
 * @param {function(): number} r
 * @return {!Object}
 */
export function styleOf(b, r) {
  const H = {
    ground: 'fach',
    upper: 'fach',
    gable: 'fach',
    deco: pick(['cross', 'curved', 'mann', 'cross', 'plain'], r),
    win: pick(['winRed', 'winWood', 'winCross', 'winRed', 'winShut'], r),
    door: r() < 0.7 ? 'door' : 'doorHide',
    // which bays have windows, repeating from the corners inwards
    wins: pick(['w-', 'ww-', 'w', 'w-', 'w--', 'ww--'], r),
    plaster: lin(pick(PLASTER, r)),
    stone: lin(pick(STONE, r)),
    planks: lin(pick(PLANKS, r)),
    logs: lin(pick(LOGS, r)),
    hides: HIDES[b.c] || HIDES.l,
    hide: '',
    roof: 'hide',
    roofTint: pick(THATCH, r),
    ribTile: pick(['log', 'logDark', 'logDark', 'wood'], r),
    crest: pick(['spikes', 'stakes', 'spikes', 'tusks'], r),
    horns: true,
    tusks: false,
    jetty: 0,
    post: r() < 0.5 ? 'woodDark' : 'postIron',
    bayW: 1.7,
    fancy: r(),
    flowers: r() < 0.3,
    bands: r() < 0.5,
  };
  switch (b.k) {
    case 'h': {
      const f = r();
      if (f < 0.6) {
        H.ground = r() < 0.15 ? 'stone' : 'fach';
        H.jetty = 0.2;
      } else if (f < 0.85) {
        H.ground = H.upper = H.gable = 'adobe';
        H.post = 'logRope';
      } else {
        H.ground = H.upper = 'logs';
        H.gable = r() < 0.5 ? 'planks' : 'logs';
        H.post = 'logDark';
      }
      H.tusks = r() < 0.25;
      H.roof = r() < 0.3 ? 'scales' : 'hide';
      break;
    }
    case 'y':
    case 'd':
    case 'g':
    case 'i':
      H.ground = pick(['stone', 'adobe', 'adobe', 'planks', 'logs'], r);
      H.upper = H.gable = pick(['planks', 'fach', 'adobe', 'logs'], r);
      H.deco = pick(['cross', 'brace', 'mann'], r);
      H.roof = b.k === 'g' ? pick(['shingles', 'hide'], r) : pick(['thatch', 'thatch', 'hide', 'hide', 'shingles'], r);
      H.crest = H.roof === 'thatch' ? 'none' : pick(['spikes', 'stakes', 'none'], r);
      H.horns = r() < 0.5;
      H.bayW = 2.2;
      H.post = 'log';
      break;
    case 'o':
      // open shelters as pale hide pavilions on poles
      H.ground = H.upper = H.gable = 'none';
      H.roof = pick(['thatch', 'hide', 'hide'], r);
      H.hides = pick([HIDES.w, HIDES.l, HIDES.r], r);
      H.crest = 'none';
      H.horns = r() < 0.4;
      break;
    case 'c':
      H.ground = H.upper = H.gable = 'stone';
      H.roof = 'scales';
      H.deco = 'cross';
      H.slits = true;
      H.hides = HIDES.r;
      H.crest = 'spikes';
      H.tusks = true;
      H.bayW = 2.2;
      break;
    case 't':
    case 's':
      H.ground = H.upper = H.gable = b.k === 't' ? 'stone' : 'adobe';
      H.plaster = lin(pick(['#f4ece0', '#ece4d8', '#f0e0c8'], r));
      H.roof = b.k === 't' ? 'iron' : 'hide';
      H.hides = HIDES.r;
      H.bands = true;
      H.post = 'logRope';
      H.slits = true;
      H.bayW = 2.2;
      break;
    default:
      // big halls of stone with log bands, like a fortress
      H.ground = 'stone';
      H.upper = H.gable = pick(['adobe', 'planks'], r);
      H.bands = true;
      H.bayW = 2.4;
      H.post = 'logRope';
  }
  if (b.enter && b.k === 'h') {
    // the great houses: stone below, a rich timber frame above
    H.ground = 'stone';
    H.upper = H.gable = 'fach';
    H.deco = pick(['mann', 'curved'], r);
    H.wins = pick(['ww-', 'w-'], r);
    H.jetty = 0.25;
    H.post = 'postIron';
    H.flowers = true;
    H.tusks = true;
    H.roof = b.enter === 'townhall' || b.enter === 'hq' ? 'scales' : 'hide';
  }
  if (H.roof === 'scales') {
    H.hides = pick([HIDES.r, HIDES.r, HIDES.o, HIDES.d], r);
  }
  H.hide = pick(H.hides, r);
  return H;
}

/**
 * The tile of a bay by the family of its wall and its role there.
 * @param {!Object} H
 * @param {string} fam
 * @param {string} role 'door', 'barn', 'win', 'wall', 'end', 'gable' or 'gableWin'.
 * @return {string}
 */
export function bayTile(H, fam, role) {
  if (role === 'barn') {
    return 'barn';
  }
  switch (fam) {
    case 'fach':
      switch (role) {
        case 'door':
          return H.door;
        case 'win':
          return H.win;
        case 'end':
          return 'brace';
        case 'gable':
          return 'attic';
        case 'gableWin':
          return 'atticWin';
        default:
          return H.deco;
      }
    case 'adobe':
      return role === 'door' ? (H.door === 'door' ? 'doorAdobe' : H.door) : role === 'win' || role === 'gableWin' ? 'adobeWin' : 'adobe';
    case 'logs':
      return role === 'door' ? 'doorLogs' : role === 'win' || role === 'gableWin' ? 'logsWin' : 'logs';
    case 'planks':
      return role === 'door' ? 'doorPlanks' : role === 'win' || role === 'gableWin' ? 'planksWin' : 'planks';
    default:
      return role === 'door' ? 'doorStone' : role === 'win' || role === 'gableWin' ? (H.slits ? 'stoneSlit' : 'stoneWin') : 'stone';
  }
}

/**
 * The tint of a wall family.
 * @param {!Object} H
 * @param {string} fam
 * @return {!Array<number>}
 */
export function tintOf(H, fam) {
  switch (fam) {
    case 'stone':
      return H.stone;
    case 'planks':
      return H.planks;
    case 'logs':
      return H.logs;
    default:
      return H.plaster;
  }
}

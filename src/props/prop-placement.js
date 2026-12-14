import {NPCS} from '../data/npcs.js';
import {POI, freeSpot, rng} from '../world.js';
import {onSpot} from './prop-batch.js';
import {BRIDGES, bridge, dock, findBridges} from './prop-bridges.js';
import {claim, reserveNpcSpots, survey} from './prop-land.js';
import {dress} from './prop-village-placement.js';
import {placeCamps} from './placement/camps.js';
import {fences, gates, lanterns, signposts} from './placement/roadside.js';
import {cemetery, market, totems, yards} from './placement/village-sites.js';
import {roostTower, wilds} from './placement/wilderness.js';

export {BOAR_CAMP, CAMPS} from './placement/camps.js';
export {ROOST} from './placement/wilderness.js';

// The order matters: each pass reserves ground and several share the
// same random sequence. Village details have their own seed.
export function populate() {
  survey();
  findBridges();
  const givers = NPCS.map(d => freeSpot(...(d.at || POI[d.poi]), 1.5));
  reserveNpcSpots(givers);
  BRIDGES.forEach((d, i) => {
    onSpot(d.x, d.y, 900, b => bridge(b, d, 13 + i));
    claim(d.x, d.y, d.span / 2 + 1);
  });
  dock();
  const r = rng(17);
  totems(givers);
  market();
  gates();
  placeCamps(r);
  roostTower();
  signposts();
  lanterns(r);
  dress(rng(23));
  cemetery(r);
  yards(r);
  fences(r);
  wilds(r);
}

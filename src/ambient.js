/**
 * @fileoverview Villagers, peons and guards who walk about, work and idle,
 * with no quests of their own: they follow the roads between real places,
 * carry wood to the ovens, keep the gates, sell on the market, play tag at
 * the Kita, fish at the pond, sit with a Seidla by the Schwallclub, chat in
 * pairs and greet the hero. They cannot be attacked.
 */

import {place, think} from './ambient/behavior.js';
import {CAST} from './ambient/cast.js';
import {NEAR, SHOW, TAU, rand} from './ambient/common.js';
import {chatOn, chatter, listen, startChats} from './ambient/conversations.js';
import {furnish} from './ambient/furniture.js';
import {addHens, hens, moveHens} from './ambient/hens.js';
import {avoid, look, shove} from './ambient/movement.js';
import {CAMP, FIELD, FISH, GATES, PLAYS, SEATS, SQUARE, STALLS, spotFor, survey} from './ambient/places.js';
import {addStyle, draw, makeModel} from './ambient/rendering.js';
import {buildRoads} from './ambient/roads.js';
import {BLOCKERS} from './vehicles/vehicles.js';
import {pushOut} from './world.js';

const agents = [];

/**
 * Builds everything into the scene. Called after the props.
 * @param {!THREE.Scene} scene
 */
export function build(scene) {
  const t0 = performance.now();
  buildRoads();
  survey();
  furnish(scene);
  addStyle();
  for (const def of CAST) {
    const model = makeModel(def);
    const a = {
      def,
      model,
      x: SQUARE[0],
      y: SQUARE[1],
      face: rand() * TAU,
      speed: 0,
      side: rand() < 0.5 ? 1 : -1,
      pace: def.job === 'patrol' ? 1.1 : def.model === 'peon' ? 1.5 : 1.25 + rand() * 0.2,
      path: [],
      wp: 0,
      best: Infinity,
      stuck: 0,
      mode: 'stay',
      left: rand() * 6,
      act: '',
      post: null,
      phase: 0,
      trip: Math.floor(rand() * 4),
      talk: null,
      chatIn: 5 + rand() * 20,
      sayIn: 10 + rand() * 30,
      helloIn: 0,
      waveT: 0,
      sayT: 0,
      bubble: null,
      plate: null,
      seat: null,
      dist: Infinity,
      then: null,
      faceTo: null,
      play: null,
      goal: null,
    };
    scene.add(model.root);
    agents.push(a);
    place(a, agents);
  }
  addHens(scene);
  STATS.ms = Math.round(performance.now() - t0);
}

export const STATS = {};

let listening = false;

/**
 * Called every frame.
 * @param {number} dt Seconds since the last frame.
 * @param {!Object} context Player, quest givers and view for the current scene.
 */
export function update(dt, {me, npcs, camera, renderer}) {
  if (!agents.length) {
    return;
  }
  if (!listening) {
    listening = true;
    listen(renderer.domElement, camera, me, agents);
  }
  const close = [];
  for (const a of agents) {
    a.dist = Math.hypot(a.x - me.x, a.y - me.y);
    if (a.dist < NEAR) {
      close.push(a);
    }
  }
  for (const a of agents) {
    think(a, dt, agents);
    a.chatIn -= dt;
  }
  for (const a of close) {
    avoid(a, close, me);
  }
  // the drivers stop for whoever walks
  BLOCKERS.length = 0;
  for (const a of agents) {
    if (a.dist < SHOW && (a.mode === 'walk' || a.play)) {
      // round the quest givers, out of houses, trunks and props (twice, for
      // where they crowd)
      for (const n of npcs) {
        shove(a, n.x, n.y, 1.2, 1);
      }
      [a.x, a.y] = pushOut(...pushOut(a.x, a.y, 0.35), 0.35);
      BLOCKERS.push(a);
    }
  }
  moveHens(dt, me, camera);
  startChats(close, dt);
  for (const a of agents) {
    if (a.talk && a.talk.lines) {
      chatOn(a, dt);
    }
    if (a.dist < 40) {
      chatter(a, dt, me);
      look(a, me, dt);
    }
    draw(a, dt, camera);
  }
}

// for tools and tests
export const AMBIENT = {agents, hens, GATES, STALLS, SEATS, PLAYS, FISH, CAMP, FIELD: () => FIELD, spotFor};

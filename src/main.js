/**
 * @fileoverview World of Wachenroth: the scene, the hero, the villagers, the
 * beasts, fighting, quests and the game loop.
 */

import * as THREE from 'three';
import {animate, dress, lod, makeBoar, makeCritter, makeMaggot, makeOrc, makeVillager, makeWolf, shimmer, strike} from './actors.js';
import * as ambient from './ambient.js';
import * as binds from './binds.js';
import * as daylight from './daylight.js';
import * as homes from './landmark-homes.js';
import * as houses from './houses.js';
import * as murk from './landmark-murk.js';
import * as music from './music.js';
import * as sfx from './sfx.js';
import * as soundscape from './soundscape.js';
import * as volume from './volume.js';
import * as worksYard from './works-yard.js';
import * as village from './landmark-village.js';
import * as vehicles from './vehicles.js';
import * as hud from './hud.js';
import * as L from './loot.js';
import * as SP from './spells.js';
import * as net from './net.js';
import {SPOTS, banner, brazier, build as buildProps, fire, show as showProp, standAt as groundAt} from './props.js';
import * as Q from './quests.js';
import * as trees from './trees.js';
import * as world from './world.js';

const {POI, W, H, clamp} = world;
const TAU = Math.PI * 2;
// Allow for small variations in the browser's frame timestamps.
const FRAME_SLACK = 1;
const FRAME_PAUSE = 250;

// ------------------------------------------------------------------ scene

const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
let renderScale = hud.renderScale();
let ratio = renderScale || Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.domElement.addEventListener('webglcontextrestored', () => (renderer.shadowMap.needsUpdate = true));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.getElementById('game').append(renderer.domElement);

const scene = new THREE.Scene();
// the scene itself never moves: left to update, it would make every object
// below it work out its matrices anew each frame
scene.matrixAutoUpdate = false;
// a blue-violet haze, so far mountains fade like in a painting
const HAZE = new THREE.Color('#aab6cc');
// far enough to see the mountains all round the valley, blue in the haze
scene.fog = new THREE.Fog(HAZE, 200, 1500);
// the fog keeps a copy: share the one colour, so light() changes all at once
scene.fog.color = HAZE;
scene.background = HAZE;
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2100);
const sky = world.sky(HAZE);
scene.add(sky);
const hemi = new THREE.HemisphereLight();
scene.add(hemi);
// the sun, by night the moon
const sun = new THREE.DirectionalLight();
// From the shadows to the light, and the light's own axes across the shadow
// map (as its camera's lookAt makes them).
const SUN = new THREE.Vector3();
const SUN_X = new THREE.Vector3();
const SUN_Y = new THREE.Vector3();
sun.castShadow = true;
// The shadows cover a square this many metres either side of a point a little
// ahead of the hero, where the camera looks.
const SHADE = 90;
const SHADE_AHEAD = 25;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 10, far: 500});
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.05;
// soft painted shadows, never black
sun.shadow.intensity = 0.7;
sun.shadow.radius = 4;
scene.add(sun, sun.target);

const UP = new THREE.Vector3(0, 1, 0);
const TINT = new THREE.Color();
/**
 * Lights the land for the hour of the game's day (or ?hour=22.5, which
 * stops the clock there).
 */
function light() {
  const asked = parseFloat(new URLSearchParams(location.search).get('hour'));
  const l = daylight.at(Number.isNaN(asked) ? daylight.hourAt(Date.now()) : clamp(asked, 0, 24));
  const blend = (colour, key) => colour.set(l.from[key]).lerp(TINT.set(l.to[key]), l.mix);
  const mix = key => l.from[key] + (l.to[key] - l.from[key]) * l.mix;
  const [x, y, z] = l.dir;
  if (world.SUN.x !== x || world.SUN.y !== y || world.SUN.z !== z) {
    renderer.shadowMap.needsUpdate = true;
  }
  world.SUN.set(x, y, z);
  // never quite level, or the shadows would run to the end of the world
  SUN.set(x, Math.max(y, 0.2), z).normalize();
  SUN_X.crossVectors(UP, SUN).normalize();
  SUN_Y.crossVectors(SUN, SUN_X).normalize();
  SUN.multiplyScalar(220);
  blend(sun.color, 'sun');
  sun.intensity = mix('sunPower') * l.power;
  blend(hemi.color, 'sky');
  blend(hemi.groundColor, 'ground');
  hemi.intensity = mix('skyPower');
  blend(HAZE, 'haze');
  blend(world.HOUR.disc, 'disc');
  blend(world.HOUR.top, 'top');
  blend(world.HOUR.glow, 'glow');
  world.HOUR.stars.value = mix('stars');
  world.HOUR.shade.setScalar(mix('shade'));
  world.HOUR.lamps.value = mix('lamps');
}
light();
// ponytail: once a second (a twentieth of a degree of sun), so the shadows
// move in steps too small to see; every frame they would shimmer, as
// aimShadows() snaps them to texels along the sun's axes
setInterval(light, 1000);
homes.claim();
village.claim();
murk.claim();
/**
 * The loading screen: says what is built next and how far we are, then waits
 * for the page to paint it.
 * @param {string} text
 * @param {number} done 0 to 1.
 * @return {!Promise}
 */
function loading(text, done) {
  const el = document.getElementById('loading');
  el.firstChild.textContent = text;
  el.lastChild.value = done;
  // a hidden tab paints nothing and has no frames: build on without waiting
  return new Promise(go => {
    requestAnimationFrame(() => setTimeout(go));
    setTimeout(go, document.hidden ? 0 : 200);
  });
}

// Each part tags what it adds, so tools/count.js can count per part. A part
// marked still never moves its meshes: their matrices are worked out once.
const PARTS = [
  ['world', world.build, 'Hügel aufschütten …'],
  ['houses', houses.build, 'Häuser zimmern …', true],
  ['landmarks', homes.build, 'Das Rathaus richten …', true],
  ['landmarks', village.build, 'Den Laden einräumen …', true],
  ['landmarks', murk.build, 'Die Halle aufstellen …'],
  ['landmarks', worksYard.build, 'Den Werkshof pflastern …'],
  ['trees', trees.build, 'Bäume pflanzen …'],
  ['props', buildProps, 'Fässer rollen, Brücken schlagen …'],
  ['vehicles', vehicles.build, 'Karren abstellen …'],
  ['ambient', ambient.build, 'Die Dorfleut wecken …'],
];
for (const [i, [part, build, text, still]] of PARTS.entries()) {
  await loading(text, i / PARTS.length);
  const before = scene.children.length;
  build(scene);
  for (const o of scene.children.slice(before)) {
    o.userData.part = part;
    // meshes only: a part's lights and smoke may still move
    if (still && (o.isGroup || o.isMesh)) {
      o.updateMatrixWorld(true);
      o.traverse(c => (c.matrixAutoUpdate = false));
      o.userData.still = true;
    }
  }
}
await loading('Wildsäu aufscheuchen …', 1);

/** Fits the picture to the window. */
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ------------------------------------------------------------------- hero

const SAVE = 'world-of-wachenroth';
const me = {
  name: '',
  x: 0,
  y: 0,
  lift: 0, // height above the ground while jumping
  climb: 0,
  face: 0,
  heading: 0, // where W runs: the hero's own way, apart from the camera
  autorun: false,
  walk: false,
  level: 1,
  xp: 0,
  hp: 105,
  maxHp: 105,
  rage: 0,
  mana: 52,
  maxMana: 52,
  buffs: {}, // seconds left of each buff on the hero, by spell id
  potionCd: 0,
  cds: {}, // spell cooldowns by id
  target: null,
  auto: false,
  swing: 0,
  gcd: 0,
  strikeCd: 0,
  bandageCd: 0,
  chase: false, // running to the target by himself
  stuck: 0, // seconds of running without getting closer
  heal: 0, // health still to come from a bandage
  calm: 99, // seconds since the last blow
  cast: null,
  dead: false,
  speed: 0,
  mount: null, // the machine he rides
  model: makeOrc(),
};
let log = Q.newLog();
// what the hero carries, and their money in copper
let bag = L.newBag();
let copper = 0;
// what the hero wears, by slot, and the spells they know
let gear = {weapon: 'axt'};
let spells = ['bolt'];
// the action bar: twelve slots of [kind, id] (spells.js)
let bar = SP.defaultBar(spells);
// the tips: off for good, and those already shown
let tips = {off: false, seen: []};
scene.add(me.model.root);

/** @return {!Object} What gear and buffs give together. */
function stats() {
  const s = L.gearStats(gear);
  for (const id of Object.keys(me.buffs)) {
    const sp = SP.spell(id);
    s.str += sp.str || 0;
    s.armor += sp.armor || 0;
  }
  return s;
}
const maxHp = level => 80 + 25 * level + 10 * stats().sta;
const maxMana = level => 40 + 12 * level + 15 * stats().int;
// The weapon's power and Stärke make the axe's blows; Intelligenz the spells.
const weapon = () => {
  const s = stats();
  return [8 + 3 * me.level, 12 + 4 * me.level].map(v => Math.round(v * s.power + s.str));
};
const spellPower = () => [6 + 3 * me.level, 10 + 4 * me.level].map(v => Math.round(v * (1 + 0.04 * stats().int)));
/** Tells the server what the hero wears. */
function look() {
  net.send({t: 'look', gear: L.SLOTS.map(([slot]) => gear[slot]).filter(Boolean)});
}

let worn = '';
/** Shows on the hero what they wear, here and to the others. */
function wear() {
  const ids = L.SLOTS.map(([slot]) => gear[slot]).filter(Boolean);
  if (ids.join() === worn) {
    return;
  }
  worn = ids.join();
  dress(me.model, ids);
  look();
}

/** Health and mana as high as level and gear make them, no higher. */
function fitPools() {
  wear();
  me.maxHp = maxHp(me.level);
  me.maxMana = maxMana(me.level);
  me.hp = Math.min(me.hp, me.maxHp);
  me.mana = Math.min(me.mana, me.maxMana);
}
const roll = ([a, b]) => Math.round(a + Math.random() * (b - a));

// ------------------------------------------------------------ villagers

const flames = [];
// Around a quest giver: where their banner and brazier may stand.
const BESIDE = [[2.5, 1], [-2.5, -1.5], [1, 2.5], [-1.5, 2.5], [2.5, -1.5], [-2.5, 1], [1, -2.5], [-1, -2.5]];

/**
 * A free spot beside a quest giver, off the road, not taken yet.
 * @param {number} x
 * @param {number} y
 * @param {!Array<!Array<number>>} taken
 * @return {!Array<number>}
 */
function beside(x, y, taken) {
  for (const [dx, dy] of BESIDE) {
    const p = world.freeSpot(x + dx, y + dy, 0.6);
    if (!trees.onRoad(...p) && taken.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.2)) {
      taken.push(p);
      return p;
    }
  }
  return world.freeSpot(x + BESIDE[taken.length][0], y + BESIDE[taken.length][1], 0.6);
}

const npcs = Q.NPCS.map(d => {
  const [x, y] = world.freeSpot(...(d.at || POI[d.poi]), 1.5);
  const model = makeVillager(d.look);
  scene.add(model.root);
  const taken = [];
  const [bx, by] = beside(x, y, taken);
  scene.add(banner(bx, by));
  const [fx, fy] = beside(x, y, taken);
  const fire = brazier(fx, fy);
  flames.push(fire.userData.flame);
  scene.add(fire);
  const npc = {...d, poi: d.poi || 'street', x, y, face: 0, model, plate: hud.plate(d.name, 'npc', d.title)};
  model.root.userData.owner = npc;
  return npc;
});

// ----------------------------------------------------------------- beasts

// Where the beasts live: centre, radius, how many; `levels` when they are
// not the usual ones of their kind.
const DENS = [
  {kind: 'boar', x: 1250, y: 1330, r: 150, n: 16},
  {kind: 'wolf', x: 1620, y: 120, r: 100, n: 10},
  {kind: 'keiler', x: 2040, y: 1070, r: 4, n: 1},
  // the kindergarten's garden
  {kind: 'maggot', x: 1433, y: 778, r: 8, n: 10},
  // the two thieves who broke into Claudia's shop, hiding at the old station
  // only while the quest is under way (on the server: while anyone has it)
  {kind: 'dieb', x: 1660.7, y: 1090.9, r: 10, n: 2, levels: [5, 6], quest: 'diebe'},
  // raccoons on the bank of the Reiche Ebrach, with Murk's linen in their dens
  {kind: 'waschbaer', x: 2205, y: 1000, r: 30, n: 8, levels: [4, 6]},
  // bucks in the crops, to grind on: the farther out, the stronger
  {kind: 'buck', x: 1450, y: 400, r: 70, n: 8, levels: [4, 6]},
  {kind: 'buck', x: 1500, y: 1660, r: 80, n: 8, levels: [7, 9]},
  {kind: 'buck', x: 300, y: 720, r: 100, n: 8, levels: [10, 13]},
  // more to grind on all round the village, up to the hero's last levels
  {kind: 'buck', x: 760, y: 560, r: 80, n: 8, levels: [3, 5]},
  {kind: 'boar', x: 950, y: 280, r: 110, n: 10, levels: [3, 5]},
  {kind: 'buck', x: 2080, y: 690, r: 80, n: 8, levels: [5, 7]},
  {kind: 'wolf', x: 2000, y: 200, r: 90, n: 8, levels: [6, 8]},
  {kind: 'boar', x: 1850, y: 1640, r: 100, n: 10, levels: [8, 10]},
  {kind: 'wolf', x: 500, y: 1600, r: 120, n: 10, levels: [11, 14]},
  {kind: 'wolf', x: 220, y: 1080, r: 90, n: 8, levels: [14, 17]},
  {kind: 'boar', x: 2300, y: 1560, r: 100, n: 10, levels: [16, 19]},
  // deep in the Steigerwald up north: a pack too strong to face alone
  {kind: 'alpha', x: 1207, y: 70, r: 22, n: 4, levels: [12, 13]},
  {kind: 'fuerst', x: 1207, y: 62, r: 3, n: 1, levels: [15, 15]},
  // the wolves that guard the sword in the stone, while somebody is after it
  {kind: 'wolf', x: 1600, y: 150, r: 9, n: 2, quest: 'schwert'},
  // the lads from Höchstadt who stole the maypole, stranded by the road east
  {kind: 'bursche', x: 2170, y: 1200, r: 14, n: 6, levels: [4, 5], quest: 'burschen'},
  // restless ghosts on the meadow across the river from the Horde camp, for
  // whoever drank Zul'mok's brew
  {kind: 'geist', x: 1095, y: 1170, r: 16, n: 5, levels: [4, 5], quest: 'gebraeu'},
  // the Wolpertinger in its clearing (trees.js) deep in the eastern wood: for two
  {kind: 'wolpertinger', x: 2240, y: 400, r: 3, n: 1, levels: [10, 10]},
];

/**
 * What a kind of beast is called.
 * @param {string} kind
 * @return {string}
 */
function beastName(kind) {
  switch (kind) {
    case 'wolf':
      return 'Steigerwaldwolf';
    case 'keiler':
      return 'Der Alte Keiler';
    case 'maggot':
      return 'Madenwurm';
    case 'buck':
      return 'Rehbock';
    case 'alpha':
      return 'Leitwolf';
    case 'fuerst':
      return 'Der Graue Fürst';
    case 'dieb':
      return 'Nachtdieb';
    case 'waschbaer':
      return 'Diebischer Waschbär';
    case 'bursche':
      return 'Höchstadter Bursche';
    case 'geist':
      return 'Ruheloser Geist';
    case 'wolpertinger':
      return 'Der Wolpertinger';
    default:
      return 'Wildschwein';
  }
}

/**
 * What a kind of beast is like at a level.
 * @param {string} kind
 * @param {number} level
 * @return {!Object}
 */
function beastStats(kind, level) {
  const wolpertinger = kind === 'wolpertinger';
  const elite = kind === 'keiler' || kind === 'alpha' || kind === 'fuerst' || wolpertinger;
  const maggot = kind === 'maggot';
  const wolfish = kind === 'wolf' || kind === 'alpha' || kind === 'fuerst';
  // a maggot is soft and slow; ten share a small garden, so they see only
  // what stands right in front of them and stay close to home
  const soft = maggot ? 0.6 : 1;
  // health and bite against a boar's (server/src/world.rs stats() alike)
  const [hp, bite] = kind === 'keiler' ? [3.5, 1.3] : kind === 'alpha' ? [4, 1.5] : kind === 'fuerst' ? [30, 2.6] : wolpertinger ? [6, 1.6] : kind === 'dieb' ? [1.3, 1.1] : [soft, soft];
  return {
    name: beastName(kind),
    maxHp: Math.round((40 + 22 * level) * hp),
    hit: [2 + 2 * level, 4 + 3 * level].map(v => Math.round(v * bite)),
    aggro: kind === 'fuerst' ? 20 : kind === 'alpha' || kind === 'keiler' || wolpertinger ? 16 : wolfish ? 13 : maggot ? 3 : kind === 'dieb' ? 10 : 9,
    run: wolpertinger ? 7.6 : wolfish ? (elite ? 7.6 : 7.2) : maggot ? 3.5 : 6.4,
    roam: maggot ? 3 : kind === 'fuerst' || wolpertinger ? 4 : kind === 'dieb' ? 6 : 14,
    // maggots take their time: the garden is not to be emptied in a moment
    respawn: kind === 'fuerst' || wolpertinger ? 300 : kind === 'dieb' ? 120 : kind === 'alpha' ? 90 : elite || maggot ? 60 : 25,
    size: kind === 'fuerst' ? 2.2 : elite ? 1.6 : 0.8,
    elite,
    boss: kind === 'fuerst',
  };
}

/**
 * A free spot somewhere in a den.
 * @param {!Object} den
 * @return {!Array<number>}
 */
function inDen(den) {
  for (let i = 0; i < 50; i++) {
    const a = Math.random() * TAU;
    const d = Math.sqrt(Math.random()) * den.r;
    const x = den.x + Math.cos(a) * d;
    const y = den.y + Math.sin(a) * d;
    if (!world.blocked(x, y, 1)) {
      return [x, y];
    }
  }
  return world.freeSpot(den.x, den.y);
}

/**
 * Puts a beast back into its den, alive and whole.
 * @param {!Object} m
 */
function spawn(m) {
  const [x, y] = inDen(m.den);
  const levels = m.den.levels || (m.kind === 'boar' ? [1, 3] : m.kind === 'wolf' ? [3, 5] : m.kind === 'maggot' ? [2, 3] : m.kind === 'alpha' ? [12, 13] : m.kind === 'fuerst' ? [15, 15] : m.kind === 'dieb' ? [5, 6] : [6, 6]);
  m.level = levels[0] + Math.floor(Math.random() * (levels[1] - levels[0] + 1));
  Object.assign(m, beastStats(m.kind, m.level));
  Object.assign(m, {x, y, hx: x, hy: y, tx: x, ty: y, wait: Math.random() * 4, hp: m.maxHp});
  Object.assign(m, {state: 'idle', dead: false, deadFor: 0, swing: 1, loot: null, howl: undefined, frost: undefined, casting: 0});
  m.model.fallen = 0;
  m.model.root.visible = true;
  label(m);
}

/**
 * Writes a beast's name and level on its plate.
 * @param {!Object} m
 */
function label(m) {
  m.plate.querySelector('b').textContent = `${m.name} (${m.level}${m.elite ? '+' : ''})`;
}

/**
 * A buck: the deer of the woods, a head taller.
 * @return {!Object}
 */
function makeBuck() {
  const model = makeCritter('deer');
  model.root.scale.setScalar(1.2);
  model.height *= 1.2;
  return model;
}

/**
 * A raccoon, half as big again as a real one, up to the orc's knee.
 * @return {!Object}
 */
function makeRaccoon() {
  const model = makeCritter('raccoon');
  model.root.scale.setScalar(1.5);
  model.height *= 1.5;
  return model;
}

// The thieves: black clothes and caps.
const THIEF = {shirt: '#2a2a30', vest: '#16161a', pants: '#1a1a22', hat: '#141414', beard: '#3a2a1a', hair: '#2a1a10'};
// The lads from Höchstadt, dressed for their Kerwa; and the ghosts, pale.
const LAD = {shirt: '#f2f2ee', vest: '#2a5a8a', pants: '#5a4020', hat: '#2a3a2a', hair: '#8a6a3a'};
const GHOST = {shirt: '#d8e8f0', vest: '#a8c0d0', pants: '#b0c4d0', hat: '#c0d0dc', beard: '#e8f0f4', hair: '#e8f0f4', skin: '#d0e4f0'};

/**
 * A ghost: a villager of old, pale and half there.
 * @return {!Object}
 */
function makeGhost() {
  const model = makeVillager(GHOST);
  // the villagers of a look share their paint: the ghosts get their own
  makeGhost.paint ||= Object.assign(model.mesh.material.clone(), {transparent: true, opacity: 0.55, emissiveIntensity: 0.7});
  model.mesh.material = makeGhost.paint;
  model.mesh.castShadow = false;
  return model;
}

/**
 * The Wolpertinger: a hare as big as a calf, with antlers, wings and fangs.
 * @return {!Object}
 */
function makeWolpertinger() {
  const model = makeCritter('wolpertinger');
  model.root.scale.setScalar(6);
  // its plate goes 1.8 times as high, as for every elite
  model.height = 1.5;
  return model;
}

const SPIRITS = DENS.find(d => d.kind === 'geist');
// The quests that have beasts of their own (a den's `quest`).
const PHASED = DENS.filter(d => d.quest).map(d => d.quest);

/** Tells the server which of those quests are under way. */
function phase() {
  net.send({t: 'phase', quests: PHASED.filter(id => id in log.active)});
}

/**
 * A wolf of the pack in the north: a head bigger, the Fürst much bigger.
 * @param {string} kind
 * @return {!Object}
 */
function makePackWolf(kind) {
  const model = makeWolf();
  const k = kind === 'fuerst' ? 2.2 : 1.5;
  model.root.scale.setScalar(k);
  model.height *= k;
  return model;
}

/**
 * A new beast in the scene, with its name plate, not yet placed.
 * @param {string} kind
 * @return {!Object}
 */
function beast(kind) {
  const model = kind === 'wolf' ? makeWolf() : kind === 'alpha' || kind === 'fuerst' ? makePackWolf(kind) : kind === 'dieb' ? makeVillager(THIEF) : kind === 'bursche' ? makeVillager(LAD) : kind === 'geist' ? makeGhost() : kind === 'wolpertinger' ? makeWolpertinger() : kind === 'waschbaer' ? makeRaccoon() : kind === 'maggot' ? makeMaggot() : kind === 'buck' ? makeBuck() : makeBoar(kind === 'keiler');
  const m = {kind, model, face: Math.random() * TAU, speed: 0};
  m.plate = hud.plate('', 'hostile');
  model.root.userData.owner = m;
  scene.add(model.root);
  return m;
}

// The beasts in play: our own offline, the server's online.
const mobs = [];
for (const den of DENS) {
  for (let i = 0; i < den.n; i++) {
    const m = beast(den.kind);
    m.den = den;
    spawn(m);
    mobs.push(m);
  }
}
const ownMobs = [...mobs];

// ------------------------------------------------------- things to gather

const ITEM_DENS = [
  {what: 'sheaf', x: 955, y: 1040, r: 55, n: 12},
  {what: 'carp', x: 1153, y: 1561, r: 0, n: 6},
  // the kegs the drinks lorry lost in the bend by the drinks market
  {what: 'keg', x: 1860, y: 1313, r: 30, n: 8},
  // the sword in the stone, among the wolves
  {what: 'sword', x: 1600, y: 150, r: 0, n: 1},
  // weeds in the front gardens of the Ringstraße
  {what: 'unkraut', x: 1097.8, y: 608.3, r: 40, n: 12},
  // Herbert's garden gnomes, hidden round An der Leite, and the leaves there
  {what: 'zwerg', x: 1859, y: 630, r: 55, n: 7},
  {what: 'laub', x: 1859, y: 630, r: 40, n: 14},
  // woad for Waltraud's blue dye, on the field south-east of Murk
  {what: 'waid', x: 1954, y: 905, r: 30, n: 10},
  // herbs for the inn's potions, here and there; each grows again elsewhere
  {what: 'kraut', x: 1250, y: 1330, r: 140, n: 6, roam: true},
  {what: 'kraut', x: 760, y: 560, r: 80, n: 4, roam: true},
  {what: 'kraut', x: 2100, y: 1000, r: 110, n: 5, roam: true},
  {what: 'kraut', x: 650, y: 417, r: 50, n: 3, roam: true},
  {what: 'pilz', x: 783, y: 760, r: 25, n: 4, roam: true},
  {what: 'pilz', x: 1750, y: 228, r: 60, n: 5, roam: true},
  {what: 'pilz', x: 2011, y: 1061, r: 70, n: 5, roam: true},
  {what: 'pilz', x: 1636, y: 114, r: 40, n: 3, roam: true},
  // beech logs for La Vite's oven, in the wood west of the Edeka
  {what: 'scheit', x: 783, y: 760, r: 20, n: 9},
  // Michi's hens, run off round his yard
  {what: 'henne', x: 1422, y: 598, r: 30, n: 8},
  // the Kerwa's barrels, buried round the fairground
  {what: 'fass', x: 1297, y: 958, r: 90, n: 3},
  // the stolen maypole, where the lads from Höchstadt got stuck with it
  {what: 'maibaum', x: 2170, y: 1200, r: 0, n: 1},
  // the butcher's sow, run off behind his shop
  {what: 'sau', x: 1326, y: 772, r: 0, n: 1},
  // the Johannifeuer out of hand on the sports ground, and where to fill
  // buckets on the bank of the brook beside it
  {what: 'brand', x: 540, y: 500, r: 16, n: 10},
  {what: 'wasser', x: 507, y: 526.7, r: 0, n: 1},
  {what: 'wasser', x: 524.3, y: 531.3, r: 0, n: 1},
  {what: 'wasser', x: 540, y: 539, r: 0, n: 1},
  {what: 'wasser', x: 555.4, y: 547.3, r: 0, n: 1},
  // what is left of the steam buggy that blew up on the field east of
  // Kleinwachenroth, for Bernhard
  {what: 'buggyteil', x: 1900, y: 1470, r: 35, n: 10},
  // the Kellerfest's things, by the Schwallclub's store across the brook
  {what: 'festzeug', x: 1703, y: 1166, r: 10, n: 8},
  // the Kinderfasching's lights, in the same store, and the speakers the
  // Toxicity put out for it
  {what: 'lichterkette', x: 1700, y: 1152, r: 8, n: 6},
  {what: 'lautsprecher', x: 1212, y: 880, r: 6, n: 3},
  // last year's Christmas trees, put out all over Wachenroth at the street
  // side in front of a house (picked with world.indoors and trees.onRoad)
  ...[[1387, 1022.5], [1182, 821], [1353.8, 631.3], [1507, 896], [1713, 734], [1475.5, 630], [1487, 720], [1579.5, 837], [1328.8, 787.7], [1611.5, 654], [1588.5, 1003.5], [1386, 914.5]].map(
    ([x, y]) => ({what: 'christbaum', x, y, r: 0, n: 1}),
  ),
];

/**
 * A golden sheaf of wheat.
 * @return {!THREE.Group}
 */
function sheaf() {
  const g = new THREE.Group();
  const straw = new THREE.MeshLambertMaterial({color: '#e0b84a', flatShading: true, emissive: '#3a2a00'});
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.3, 5), straw);
    c.position.set(Math.cos(i * 1.3) * 0.15, 0.6, Math.sin(i * 1.3) * 0.15);
    c.rotation.set(Math.sin(i) * 0.25, 0, Math.cos(i) * 0.25);
    c.castShadow = true;
    g.add(c);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 4, 8), new THREE.MeshLambertMaterial({color: '#8a4a20'}));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.55;
  g.add(band);
  return g;
}

/**
 * A lost beer keg, lying on its side or standing.
 * @return {!THREE.Group}
 */
function keg() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#8a5a32'});
  const iron = new THREE.MeshLambertMaterial({color: '#3a3a40'});
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.7, 8), wood);
  for (const y of [-0.22, 0.22]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 8), iron);
    band.position.y = y;
    body.add(band);
  }
  const lying = Math.random() < 0.6;
  body.rotation.z = lying ? Math.PI / 2 : 0;
  body.position.y = lying ? 0.32 : 0.35;
  body.castShadow = true;
  g.add(body);
  return g;
}

/**
 * A glowing sword stuck in a rock.
 * @return {!THREE.Group}
 */
function swordInStone() {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({color: '#7a7268', flatShading: true}));
  rock.scale.set(1.2, 0.7, 1);
  rock.position.y = 0.3;
  const glow = new THREE.MeshLambertMaterial({color: '#cfe8ff', emissive: '#4a7aff', emissiveIntensity: 0.8});
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.04), glow);
  blade.position.y = 1.2;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.12), new THREE.MeshLambertMaterial({color: '#d8a830', emissive: '#4a3000'}));
  guard.position.y = 1.95;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), new THREE.MeshLambertMaterial({color: '#5a2a8a'}));
  grip.position.y = 2.2;
  const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), guard.material);
  knob.position.y = 2.45;
  for (const m of [rock, blade, guard, grip, knob]) {
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/**
 * A few split beech logs, stacked.
 * @return {!THREE.Group}
 */
function logs() {
  const g = new THREE.Group();
  const bark = new THREE.MeshLambertMaterial({color: '#8a7a6a', flatShading: true});
  const cut = new THREE.MeshLambertMaterial({color: '#e8c890', flatShading: true});
  for (const [x, y, z] of [[-0.2, 0.15, 0], [0.2, 0.15, 0.05], [0, 0.42, 0.02]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 5), [bark, cut, cut]);
    l.rotation.x = Math.PI / 2;
    l.position.set(x, y, z);
    l.castShadow = true;
    g.add(l);
  }
  return g;
}

/**
 * A runaway hen, a head bigger than the village's own.
 * @return {!THREE.Object3D}
 */
function hen() {
  const m = makeCritter('hen');
  m.root.scale.multiplyScalar(1.3);
  m.root.userData.rig = m;
  return m.root;
}

/**
 * The butcher's sow: a boar in pink.
 * @return {!THREE.Object3D}
 */
function sow() {
  const m = makeBoar(false);
  // the boars share their paint: brown times this is pink
  sow.paint ||= Object.assign(m.mesh.material.clone(), {color: new THREE.Color(2, 1.9, 3.4)});
  m.mesh.material = sow.paint;
  m.root.userData.rig = m;
  return m.root;
}

/**
 * The maypole as the thieves left it: lying in the grass on two blocks,
 * its wreath and its crown of birch still on.
 * @return {!THREE.Group}
 */
function fallenPole() {
  const g = new THREE.Group();
  const part = (geo, color, x, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, flatShading: true}));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(0.1, 0.24, 18, 8), '#e0cfa8', 0, 0.75).rotation.z = -Math.PI / 2;
  for (const x of [-6, 5]) {
    part(new THREE.BoxGeometry(0.5, 0.55, 1.6), '#6a4a2a', x, 0.27);
  }
  part(new THREE.TorusGeometry(1, 0.14, 5, 10), '#3a7a2a', 4.5, 0.9).rotation.y = Math.PI / 2;
  part(new THREE.IcosahedronGeometry(1, 0), '#6aa84a', 9.6, 0.9).scale.set(1.6, 0.9, 0.9);
  return g;
}

/**
 * A patch of grass on fire.
 * @return {!THREE.Group}
 */
function blaze() {
  const g = new THREE.Group();
  const ash = new THREE.Mesh(new THREE.CircleGeometry(1.1, 8), new THREE.MeshLambertMaterial({color: '#1a1410'}));
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.04;
  g.add(ash, fire(1.8, 2.4));
  return g;
}

/**
 * A wooden bucket, to fill at the brook.
 * @return {!THREE.Group}
 */
function bucket() {
  const g = new THREE.Group();
  // twice life size, to be found among the reeds
  g.scale.setScalar(2);
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 8), new THREE.MeshLambertMaterial({color: '#8a5a32', flatShading: true}));
  tub.position.y = 0.25;
  tub.castShadow = true;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.26, 8), new THREE.MeshLambertMaterial({color: '#4a8ad0', emissive: '#10304a'}));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.46;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 4, 8, Math.PI), new THREE.MeshLambertMaterial({color: '#3a3a40'}));
  handle.position.y = 0.5;
  g.add(tub, water, handle);
  return g;
}

/**
 * A part of the steam buggy: a cog wheel lying in the grass, a spring on it.
 * @return {!THREE.Group}
 */
function buggyPart() {
  const g = new THREE.Group();
  const iron = new THREE.MeshLambertMaterial({color: '#6a6a70', flatShading: true});
  const cog = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 10), iron);
  cog.position.y = 0.06;
  for (let i = 0; i < 10; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), iron);
    tooth.position.set(Math.sin((i * TAU) / 10) * 0.5, 0, Math.cos((i * TAU) / 10) * 0.5);
    cog.add(tooth);
  }
  const spring = new THREE.Mesh(new THREE.TorusKnotGeometry(0.14, 0.03, 32, 4, 1, 6), new THREE.MeshLambertMaterial({color: '#b08a3a'}));
  spring.position.set(0.15, 0.25, 0);
  g.add(cog, spring);
  g.traverse(o => (o.castShadow = true));
  return g;
}

/**
 * Things for the Kellerfest: a beer bench folded up, with a keg on it.
 * @return {!THREE.Group}
 */
function festThings() {
  const g = new THREE.Group();
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), new THREE.MeshLambertMaterial({color: '#b8864a', flatShading: true}));
  bench.position.y = 0.3;
  for (const x of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.45), new THREE.MeshLambertMaterial({color: '#3a3a40'}));
    leg.position.set(x, -0.15, 0);
    bench.add(leg);
  }
  const k = keg();
  k.position.set(0.4, 0.36, 0);
  g.add(bench, k);
  g.traverse(o => (o.castShadow = true));
  return g;
}

/**
 * A Christmas tree put out at the door, an envelope tied to it.
 * @return {!THREE.Group}
 */
function oldTree() {
  const g = new THREE.Group();
  const green = new THREE.MeshLambertMaterial({color: '#2a5a2a', flatShading: true});
  for (const [y, r, h] of [[0.6, 0.6, 0.8], [1.05, 0.45, 0.7], [1.45, 0.28, 0.6]]) {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), green);
    tier.position.y = y;
    tier.castShadow = true;
    g.add(tier);
  }
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 6), new THREE.MeshLambertMaterial({color: '#6a4a2a'}));
  trunk.position.y = 0.15;
  const note = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.17, 0.02), new THREE.MeshLambertMaterial({color: '#f4f0e0', emissive: '#403c30'}));
  note.position.set(0, 0.85, 0.5);
  note.rotation.x = -0.3;
  g.add(trunk, note);
  // leaning on the wall a little
  g.rotation.z = 0.12;
  return g;
}

/**
 * A string of coloured lights, coiled up in the grass.
 * @return {!THREE.Group}
 */
function fairyLights() {
  const g = new THREE.Group();
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 4, 16), new THREE.MeshLambertMaterial({color: '#2a5a2a'}));
  coil.rotation.x = -Math.PI / 2;
  coil.position.y = 0.05;
  g.add(coil);
  ['#ff4a3a', '#ffd23a', '#3ad0ff', '#7aff4a'].forEach((c, i) => {
    for (let k = 0; k < 3; k++) {
      const a = ((i * 3 + k) * TAU) / 12;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshLambertMaterial({color: c, emissive: c, emissiveIntensity: 0.8}));
      bulb.position.set(Math.sin(a) * 0.35, 0.1, Math.cos(a) * 0.35);
      g.add(bulb);
    }
  });
  return g;
}

/**
 * A speaker box as tall as a child, its cone to the front.
 * @return {!THREE.Group}
 */
function speaker() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.5), new THREE.MeshLambertMaterial({color: '#1a1a1e', flatShading: true}));
  box.position.y = 0.55;
  box.castShadow = true;
  for (const [y, r] of [[0.75, 0.2], [0.3, 0.12]]) {
    const cone = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshLambertMaterial({color: '#5a5a62'}));
    cone.position.set(0, y - 0.55, 0.26);
    box.add(cone);
  }
  g.add(box);
  return g;
}

/**
 * A tuft of a flowering herb: green stalks with yellow blossoms.
 * @param {string} bloom
 * @param {number} h
 * @return {!THREE.Group}
 */
function herb(bloom, h) {
  const g = new THREE.Group();
  const leaf = new THREE.MeshLambertMaterial({color: '#4a8a2a', flatShading: true});
  const flower = new THREE.MeshLambertMaterial({color: bloom, emissive: '#3a2a00', flatShading: true});
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.03, h, 3), leaf);
    stalk.position.set(Math.cos(a) * 0.1, h / 2, Math.sin(a) * 0.1);
    stalk.rotation.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), flower);
    b.position.set(Math.cos(a) * 0.1 + Math.cos(a) * 0.3 * h * 0.3, h, Math.sin(a) * 0.1 + Math.sin(a) * 0.3 * h * 0.3);
    g.add(stalk, b);
  }
  return g;
}

/**
 * A garden gnome: red pointed cap, white beard, blue coat.
 * @return {!THREE.Group}
 */
function gnome() {
  const g = new THREE.Group();
  const part = (geo, color, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, flatShading: true}));
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(0.13, 0.17, 0.3, 7), '#2a5aa8', 0.15);
  part(new THREE.SphereGeometry(0.11, 7, 5), '#f0c8a0', 0.38);
  part(new THREE.ConeGeometry(0.1, 0.18, 6), '#f4f4f0', 0.3).rotation.x = Math.PI;
  part(new THREE.ConeGeometry(0.12, 0.3, 7), '#d82a20', 0.6);
  return g;
}

/**
 * A heap of fallen leaves, yellow and brown.
 * @return {!THREE.Group}
 */
function leaves() {
  const g = new THREE.Group();
  for (const [x, z, s, c] of [[0, 0, 0.45, '#c87a20'], [0.25, 0.1, 0.3, '#a85a18'], [-0.2, 0.15, 0.32, '#d8a030']]) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshLambertMaterial({color: c, flatShading: true}));
    m.scale.y = 0.45;
    m.position.set(x, s * 0.25, z);
    g.add(m);
  }
  return g;
}

/**
 * A fat brown mushroom on a white stem.
 * @return {!THREE.Group}
 */
function mushroom() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 6), new THREE.MeshLambertMaterial({color: '#f0e8d0'}));
  stem.position.y = 0.11;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({color: '#8a5a2a', flatShading: true}));
  cap.position.y = 0.2;
  cap.scale.y = 0.75;
  g.add(stem, cap);
  return g;
}

/**
 * The model of a thing to gather.
 * @param {string} what
 * @return {!THREE.Group}
 */
function itemModel(what) {
  switch (what) {
    case 'carp':
      return bubbles();
    case 'keg':
      return keg();
    case 'sword':
      return swordInStone();
    case 'scheit':
      return logs();
    case 'henne':
      return hen();
    case 'fass':
      return keg();
    case 'kraut':
      return herb('#e8c020', 0.35);
    case 'unkraut':
      return herb('#f0e040', 0.55);
    case 'waid':
      // tall, with clusters of small yellow flowers
      return herb('#e8d020', 0.95);
    case 'zwerg':
      return gnome();
    case 'laub':
      return leaves();
    case 'pilz':
      return mushroom();
    case 'maibaum':
      return fallenPole();
    case 'sau':
      return sow();
    case 'brand':
      return blaze();
    case 'wasser':
      return bucket();
    case 'buggyteil':
      return buggyPart();
    case 'festzeug':
      return festThings();
    case 'lichterkette':
      return fairyLights();
    case 'lautsprecher':
      return speaker();
    case 'christbaum':
      return oldTree();
    default:
      return sheaf();
  }
}

/**
 * The name of a thing to gather.
 * @param {string} what
 * @return {string}
 */
function itemName(what) {
  switch (what) {
    case 'carp':
      return 'Karpfenschwarm';
    case 'keg':
      return 'Bierfässla';
    case 'sword':
      return 'Schwert der tausend Wahrheiten';
    case 'scheit':
      return 'Buchenscheite';
    case 'henne':
      return 'Ausgebüxtes Huhn';
    case 'fass':
      return 'Kerwafass';
    case 'kraut':
    case 'pilz':
      return L.ITEMS[what].name;
    case 'unkraut':
      return 'Unkraut';
    case 'waid':
      return 'Färberwaid';
    case 'zwerg':
      return 'Gartenzwerg';
    case 'laub':
      return 'Laubhaufen';
    case 'maibaum':
      return 'Wachenrother Maibaum';
    case 'sau':
      return 'Rosi, die Sau';
    case 'brand':
      return 'Brandnest';
    case 'wasser':
      return 'Bach: Eimer füllen';
    case 'buggyteil':
      return 'Buggyteil';
    case 'festzeug':
      return 'Festzeug';
    case 'lichterkette':
      return 'Lichterkette';
    case 'lautsprecher':
      return 'Lautsprecher vom Toxicity';
    case 'christbaum':
      return 'Christbaum mit Kuvert';
    default:
      return 'Weizengarbe';
  }
}

/**
 * A ring of bubbles where the carp are.
 * @return {!THREE.Group}
 */
function bubbles() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#5a7a8a', flatShading: true});
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + (i % 3) * 0.05, 0), mat);
    b.position.set(Math.cos(i) * 0.6, 0.4, Math.sin(i * 1.7) * 0.6);
    g.add(b);
  }
  return g;
}

// Harmless life: where the critters live, how many, and how close the hero
// may come before they run off.
const CRITTER_DENS = [
  {kind: 'rabbit', x: 1150, y: 1200, r: 160, n: 10, shy: 7},
  {kind: 'rabbit', x: 2100, y: 1000, r: 120, n: 6, shy: 7},
  {kind: 'crow', x: 950, y: 1040, r: 70, n: 6, shy: 6},
  {kind: 'crow', x: 1500, y: 600, r: 120, n: 5, shy: 6},
  {kind: 'frog', x: 1153, y: 1561, r: 30, n: 6, shy: 2},
  {kind: 'deer', x: 1700, y: 300, r: 80, n: 4, shy: 16},
  {kind: 'deer', x: 1950, y: 1150, r: 60, n: 3, shy: 16},
  {kind: 'sheep', x: 2150, y: 900, r: 40, n: 10, shy: 3},
];
const critters = [];
for (const den of CRITTER_DENS) {
  for (let i = 0; i < den.n; i++) {
    const [x, y] = inDen(den);
    const model = makeCritter(den.kind);
    scene.add(model.root);
    critters.push({den, model, x, y, tx: x, ty: y, face: Math.random() * TAU, wait: Math.random() * 5, flee: 0, speed: 0});
  }
}

// Beyond this many metres from the hero, beasts, critters and villagers are
// not drawn at all.
const SHOW = 150;

/**
 * Shows a model only near the hero, and cheaper the further it is from the
 * camera.
 * @param {!Object} model
 * @param {number} x
 * @param {number} y
 * @param {number} d From the hero.
 * @return {boolean} Whether it shows.
 */
function seen(model, x, y, d) {
  const show = d < SHOW;
  model.root.visible = show;
  if (show) {
    lod(model, Math.hypot(x - camera.position.x, y - camera.position.z));
  }
  return show;
}

/**
 * A hidden model (a beast or villager far off, with all its bones) stops
 * working out its matrices until it shows again: three.js would otherwise
 * do it for every part of it every frame.
 */
function freezeHidden() {
  for (const o of scene.children) {
    if (o.userData.still) {
      continue;
    }
    const frozen = !o.visible;
    if (frozen !== !!o.userData.frozen) {
      o.userData.frozen = frozen;
      o.traverse(c => (c.matrixAutoUpdate = !frozen));
    }
  }
}

/**
 * Critters wander about their den and run off when the hero comes close.
 * @param {number} dt
 */
function moveCritters(dt) {
  for (const c of critters) {
    const d = distTo(c);
    if (!seen(c.model, c.x, c.y, d)) {
      continue;
    }
    c.speed = 0;
    if (d < c.den.shy && !me.dead) {
      // run straight away from the hero for a while
      const a = Math.atan2(c.x - me.x, c.y - me.y) + (Math.random() - 0.5) * 0.6;
      c.tx = c.x + Math.sin(a) * 12;
      c.ty = c.y + Math.cos(a) * 12;
      c.flee = 1.5;
    }
    if (c.flee > 0) {
      c.flee -= dt;
      walk(c, c.tx, c.ty, c.den.kind === 'crow' ? 7 : c.den.kind === 'frog' ? 2.5 : 6, dt);
    } else if ((c.wait -= dt) <= 0) {
      if (Math.hypot(c.tx - c.x, c.ty - c.y) < 0.3) {
        const a = Math.random() * TAU;
        const far = Math.random() * c.den.r;
        c.tx = c.den.x + Math.sin(a) * far;
        c.ty = c.den.y + Math.cos(a) * far;
        c.wait = 2 + Math.random() * 6;
      } else {
        walk(c, c.tx, c.ty, c.den.kind === 'frog' ? 0.8 : 1.2, dt);
      }
    }
    c.model.root.position.set(c.x, groundAt(c.x, c.y), c.y);
    c.model.root.rotation.y = c.face;
    animate(c.model, dt, c.speed);
  }
}

// Who runs from the hero: how near he may come before it darts off (`shy`),
// how far it strays from its spot (`leash`; the server allows for it:
// HEN_RANGE, SOW_RANGE), how long it then has to catch its breath (`puff`),
// how fast it runs, how fast its legs go at most (a hen faster than 2.5
// would fly), and how far it turns to get away along a wall (`slip`: more
// than 1.2 and a hero who only runs after the sow hardly ever gets her).
const RUNNERS = {
  henne: {shy: 5, leash: 12, puff: 3, speed: 9, gait: 2},
  // the sow never tires: she stands only where she cannot get on
  sau: {shy: 6, leash: 35, puff: 0, speed: 10.5, gait: 10.5, slip: 1.2},
};

/**
 * Michi's hens peck about, dart off when the hero comes close and then have
 * to catch their breath: that is the moment to grab one. The butcher's sow
 * runs on and on, and is caught only up against a wall, a fence or a tree.
 * ponytail: each game moves its own runners, so two players see them in
 * different spots; the server would have to move them to change that.
 * @param {number} dt
 */
function moveRunners(dt) {
  for (const h of items) {
    const r = RUNNERS[h.what];
    if (!r) {
      continue;
    }
    if (h.away || !wanted(h.what)) {
      // caught or not looked for: back on its spot
      Object.assign(h, {x: h.hx, y: h.hy, tx: h.hx, ty: h.hy, flee: 0, puff: 0});
      continue;
    }
    const [x, y] = [h.x, h.y];
    const d = distTo(h);
    h.speed = 0;
    if (h.flee > 0) {
      walk(h, h.tx, h.ty, r.speed, dt);
      if ((h.flee -= dt) <= 0) {
        h.puff = r.puff;
      }
    } else if (h.puff > 0) {
      h.puff -= dt;
    } else if (d < r.shy && !me.dead) {
      // away from the hero; where its leash ends, across its patch instead
      const turn = Math.random() - 0.5;
      let a = Math.atan2(x - me.x, y - me.y) + turn;
      [h.tx, h.ty] = [x + Math.sin(a) * 10, y + Math.cos(a) * 10];
      if (Math.hypot(h.tx - h.hx, h.ty - h.hy) > r.leash) {
        a = Math.atan2(h.hx - me.x, h.hy - me.y) + turn;
        [h.tx, h.ty] = [h.hx + Math.sin(a) * r.leash, h.hy + Math.cos(a) * r.leash];
      }
      h.flee = 1.2;
    } else if ((h.wait -= dt) <= 0) {
      if (Math.hypot(h.tx - x, h.ty - y) < 0.3) {
        const a = Math.random() * TAU;
        [h.tx, h.ty] = [h.hx + Math.sin(a) * 4, h.hy + Math.cos(a) * 4];
        h.wait = 2 + Math.random() * 4;
      } else {
        walk(h, h.tx, h.ty, 1.2, dt);
      }
    }
    if (world.blocked(h.x, h.y, 0.5)) {
      // against a wall: cornered, unless it can slip away along it
      Object.assign(h, {x, y, tx: x, ty: y});
      const side = Math.random() < 0.5 ? r.slip : -r.slip;
      for (const a of r.slip ? [h.face + side, h.face - side] : []) {
        if (!world.blocked(x + Math.sin(a) * 1.5, y + Math.cos(a) * 1.5, 0.5) && Math.hypot(x + Math.sin(a) * 8 - h.hx, y + Math.cos(a) * 8 - h.hy) < r.leash) {
          [h.tx, h.ty] = [x + Math.sin(a) * 8, y + Math.cos(a) * 8];
          break;
        }
      }
    }
    if (me.cast?.item === h && d > r.shy) {
      me.cast = null;
      hud.warn('Entwischt!', true);
    }
    h.model.position.set(h.x, groundAt(h.x, h.y), h.y);
    h.model.rotation.y = h.face;
    animate(h.model.userData.rig, dt, Math.min(h.speed, r.gait));
  }
}

/**
 * Something to gather, in the scene with its name plate.
 * @param {string} what
 * @param {number} x
 * @param {number} y
 * @return {!Object}
 */
function makeItem(what, x, y) {
  const model = itemModel(what);
  const item = {what, x, y, model, away: 0, name: itemName(what)};
  if (RUNNERS[what]) {
    Object.assign(item, {hx: x, hy: y, tx: x, ty: y, face: Math.random() * TAU, speed: 0, wait: 0, flee: 0, puff: 0});
  }
  model.position.set(x, groundAt(x, y), y);
  model.rotation.y = Math.random() * TAU;
  model.userData.owner = item;
  item.plate = hud.plate(item.name, 'item');
  scene.add(model);
  return item;
}

// The things to gather in play: our own offline, the server's (and our own
// sword) online.
const items = [];
for (const den of ITEM_DENS) {
  for (let i = 0; i < den.n; i++) {
    let x;
    let y;
    if (den.what === 'carp') {
      // spread over the pond
      const a = (i / den.n) * TAU;
      [x, y] = [den.x + Math.cos(a) * 18, den.y + Math.sin(a) * 9];
    } else {
      [x, y] = inDen(den);
    }
    const it = makeItem(den.what, x, y);
    it.den = den;
    items.push(it);
  }
}
const ownItems = [...items];
// How near a herb shows on the minimap.
const HERB_SEEN = 90;
// what a quest under way wants found, and what its finds take (goal.with)
const wanted = what =>
  L.ITEMS[what]?.kind === 'herb' ||
  Object.keys(log.active).some(id => {
    const q = Q.quest(id);
    return (q.goal.what === what || q.goal.with === what) && !Q.isReady(log, q);
  });
/** @return {string|undefined} What a find takes to deal with: water for a fire. */
const takes = what => Object.keys(log.active).map(id => Q.quest(id).goal).find(g => g.what === what)?.with;

// ----------------------------------------------------------------- camera

const view = {yaw: 0, pitch: 0.35, dist: 11};

/** Puts the camera behind the hero and the sun's shadows around them. */
function placeCamera() {
  const head = new THREE.Vector3(me.x, groundAt(me.x, me.y) + me.lift + 2.2, me.y);
  const back = Math.cos(view.pitch) * view.dist;
  const pos = new THREE.Vector3(
    head.x - Math.sin(view.yaw) * back,
    head.y + Math.sin(view.pitch) * view.dist,
    head.z - Math.cos(view.yaw) * back
  );
  // pull the camera in front of walls and roofs; the title's fly-over
  // circles high above them
  for (let t = 1; running && t < view.dist; t += 0.5) {
    const k = t / view.dist;
    if (world.indoors(head.x + (pos.x - head.x) * k, head.z + (pos.z - head.z) * k, head.y + (pos.y - head.y) * k)) {
      pos.lerpVectors(head, pos, Math.max(0.3, t - 0.6) / view.dist);
      break;
    }
  }
  if (running) {
    houses.clampCamera(head, pos);
    homes.clampCamera(head, pos);
    village.clampCamera(head, pos);
    murk.clampCamera(head, pos);
  }
  pos.y = Math.max(pos.y, groundAt(pos.x, pos.z) + 0.8);
  camera.position.copy(pos);
  // too close to see past: look through your own head
  me.model.root.visible = pos.distanceTo(head) > 2;
  camera.lookAt(head);
  sky.position.copy(pos);
  aimShadows(head);
}

const shadeAt = new THREE.Vector3();
const lastShadowTarget = new THREE.Vector3();
const lastShadowEye = new THREE.Vector3();
const SHADOW_PERIOD = 1000 / 30;
const SHADOW_JUMP_SQUARED = 4 ** 2;
let nextShadow = 0;

/**
 * Centres the sun's shadows ahead of the hero, moved only in whole texels of
 * the shadow map so their edges do not crawl as the hero walks.
 * @param {!THREE.Vector3} head
 */
function aimShadows(head) {
  shadeAt.set(head.x + Math.sin(view.yaw) * SHADE_AHEAD, head.y, head.z + Math.cos(view.yaw) * SHADE_AHEAD);
  const texel = (2 * SHADE) / sun.shadow.mapSize.x;
  const x = shadeAt.dot(SUN_X);
  const y = shadeAt.dot(SUN_Y);
  shadeAt.addScaledVector(SUN_X, Math.round(x / texel) * texel - x);
  shadeAt.addScaledVector(SUN_Y, Math.round(y / texel) * texel - y);
  sun.target.position.copy(shadeAt);
  sun.position.copy(shadeAt).add(SUN);
}

/**
 * Reuses the shadow map between updates, unless the view jumps.
 * @param {number} now
 */
function refreshShadows(now) {
  const shadow = renderer.shadowMap;
  if (!shadow.enabled || shadow.autoUpdate) {
    return;
  }
  const due = now + FRAME_SLACK >= nextShadow;
  if (
    !due && !shadow.needsUpdate &&
    lastShadowTarget.distanceToSquared(shadeAt) < SHADOW_JUMP_SQUARED &&
    lastShadowEye.distanceToSquared(camera.position) < SHADOW_JUMP_SQUARED
  ) {
    return;
  }
  nextShadow = due ? advanceDeadline(now, nextShadow, SHADOW_PERIOD) : now + SHADOW_PERIOD;
  lastShadowTarget.copy(shadeAt);
  lastShadowEye.copy(camera.position);
  shadow.needsUpdate = true;
}

/**
 * Where a point of the world shows on the screen, or null when behind.
 * @param {number} x
 * @param {number} y
 * @param {number} up Height above the ground.
 * @return {?Array<number>}
 */
function screenAt(x, y, up) {
  const v = new THREE.Vector3(x, groundAt(x, y) + up, y).project(camera);
  if (v.z > 1) {
    return null;
  }
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}

// ------------------------------------------------------------------ input

const keys = new Set();
let drag = null;
// mouse buttons held over the world: 1 left, 2 right
let buttons = 0;

/** Num Lock or mouse button 4: the hero runs on by himself. */
function toggleAutorun() {
  if (running && !me.dead) {
    me.autorun = !me.autorun;
  }
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') {
    return;
  }
  const code = binds.codeOf(e);
  keys.add(code);
  if (!running) {
    return;
  }
  // the action the player gave the key, else the key itself
  const act = binds.action(code) || code;
  if (act.startsWith('slot')) {
    useBar(Number(act.slice(4)) - 1);
    return;
  }
  switch (act) {
    case 'autorun':
      toggleAutorun();
      break;
    case 'walk':
      me.walk = !me.walk;
      hud.warn(me.walk ? 'Gehen' : 'Laufen');
      break;
    case 'forward':
    case 'back':
    case 'ArrowUp':
    case 'ArrowDown':
      me.autorun = false;
      break;
    case 'character':
      character();
      break;
    case 'spellbook':
      spellbook();
      break;
    case 'target':
      e.preventDefault();
      targetNearest();
      break;
    case 'guild':
      hud.roster(inGuild() ? Q.GUILD : null);
      break;
    case 'map':
      hud.bigMap();
      break;
    case 'quests':
      questLog();
      break;
    case 'bag':
      hud.bag(bag, copper, false, useSlot);
      break;
    case 'who':
      hud.who(net.online() ? [me, ...net.players.values()].map(p => ({name: p.name, level: p.level, guild: p === me ? (inGuild() ? Q.GUILD.name : '') : p.guild})) : null);
      break;
    case 'interact':
      interactNearest();
      break;
    case 'Enter':
    case 'NumpadEnter':
      // Enter on a dialog button is that button's
      if (net.online() && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        hud.typing(true);
      }
      break;
    case 'Escape':
      // closes what is open, drops the target, and with nothing to do
      // opens the settings
      if (!document.getElementById('dialog').hidden) {
        hud.dialog(null);
      } else if (hud.closeWindows()) {
        break;
      } else if (me.target) {
        select(null);
      } else {
        hud.settings();
      }
      break;
  }
});
addEventListener('keyup', e => keys.delete(binds.codeOf(e)));
// a click on the action bar does what its key does
hud.onBarClick(i => running && useBar(i));
hud.onDropped((what, where) => running && putDown(what, where));

/**
 * Uses what lies in a slot of the action bar.
 * @param {number} i
 */
function useBar(i) {
  const s = bar[i];
  if (!s) {
    return;
  }
  const [kind, id] = s;
  switch (kind) {
    case 'skill':
      useSkill(id);
      break;
    case 'spell':
      castSpell(id);
      break;
    default:
      useItem(id);
  }
}

/**
 * One of the hero's own moves.
 * @param {string} id
 */
function useSkill(id) {
  switch (id) {
    case 'attack':
      attack();
      break;
    case 'heavy':
      heavyBlow();
      break;
    case 'heim':
      homeStone();
      break;
    default:
      bandage();
  }
}

/**
 * The stone every hero has: after standing still for its cast, home at the
 * inn. A step or a bite breaks it off, like gathering.
 * ponytail: the cooldown is forgotten when the page loads anew; keep when
 * it is over in the save if that gets used to cheat.
 */
function homeStone() {
  if (me.dead || me.cast?.home) {
    return;
  }
  if (me.cds.heim > 0) {
    hud.warn(`Noch nicht bereit: ${Math.ceil(me.cds.heim / 60)} min`, true);
    return;
  }
  dismount();
  me.auto = false;
  const stone = SP.SKILLS.find(k => k.id === 'heim');
  me.cast = {home: stone, t: 0, total: stone.cast, label: stone.name};
}

/**
 * The stone's cast is through: the hero stands at the inn.
 * @param {!Object} stone The skill.
 */
function goHome(stone) {
  const inn = npcs.find(n => n.id === 'wirtin');
  // within the server's HOME_R of the inn, or it takes the jump for a cheat
  [me.x, me.y] = world.freeSpot(inn.x + 3, inn.y + 3, 0.7);
  me.cds.heim = stone.cd;
  select(null);
  sfx.play('quest-take');
  hud.log('Du bist daheim im Grünen Baum.', 'system');
}

/**
 * Uses the first of an item in the bag, as a click on it would.
 * @param {string} id
 */
function useItem(id) {
  const i = bag.findIndex(s => s && s[0] === id);
  if (i < 0) {
    hud.warn(`Kein ${L.ITEMS[id].name} im Rucksack`, true);
    return;
  }
  useSlot(i);
}

/**
 * Something dragged was dropped: on the action bar, in the bag, on the
 * body, or nowhere (off the bar, it leaves it).
 * @param {!Object} what From hud.js: from 'bar', 'bag', 'gear' or 'book'.
 * @param {?Object} where To 'bar', 'bag' or 'gear', or null.
 */
function putDown(what, where) {
  if (!where) {
    if (what.from === 'bar') {
      bar[what.slot] = null;
    }
    if (what.from === 'bag') {
      discard(what.slot);
    }
  } else if (where.to === 'bar') {
    toBar(what, where.slot);
  } else if (where.to === 'bag') {
    toBag(what, where.slot);
  } else if (what.from === 'bag') {
    if (L.ITEMS[what.id].slot !== where.where) {
      hud.warn('Das passt da nicht hin', true);
      return;
    }
    useSlot(what.slot);
  }
  hud.bag(bag, copper, true, useSlot);
  character(true);
  save();
}

/**
 * Out of the bag and onto the ground: thrown away for good, after asking.
 * @param {number} i Bag slot.
 */
function discard(i) {
  const s = bag[i];
  if (!s) {
    return;
  }
  if (L.kindOf(s[0]) === 'quest') {
    hud.warn('Das brauchst du noch', true);
    return;
  }
  const name = `[${L.ITEMS[s[0]].name}]${s[1] > 1 ? ` ×${s[1]}` : ''}`;
  hud.dialog({
    title: 'Wegwerfen?',
    text: `${name} ist dann für immer weg.`,
    // keeping comes first: a key meant for the game presses the first button
    buttons: [
      {label: 'Behalten'},
      {
        label: 'Wegwerfen',
        act: () => {
          hud.dialog(null);
          // wherever the stack lies by now, if it is still there
          const at = bag.indexOf(s);
          if (at < 0) {
            return;
          }
          bag[at] = null;
          hud.log(`Weggeworfen: ${name}.`, 'system');
          hud.bag(bag, copper, true, useSlot);
          save();
        },
      },
    ],
  });
}

/** Says the bag is full, and the first time what to do about it. */
function bagFull() {
  hud.warn('Dein Rucksack ist voll', true);
  tip('full');
}

/**
 * Onto a slot of the action bar: from the bar it swaps, from the book or
 * the bag it takes the slot.
 * @param {!Object} what
 * @param {number} i
 */
function toBar(what, i) {
  switch (what.from) {
    case 'bar':
      [bar[i], bar[what.slot]] = [bar[what.slot], bar[i]];
      break;
    case 'book':
      bar[i] = [what.kind, what.id];
      break;
    default:
      bar[i] = ['item', what.id];
  }
}

/**
 * Into a slot of the bag: from the bag it swaps, from the body it is taken
 * off there (or put on in its place, if that fits the same spot).
 * @param {!Object} what
 * @param {number} i
 */
function toBag(what, i) {
  if (what.from === 'bag') {
    [bag[i], bag[what.slot]] = [bag[what.slot], bag[i]];
    return;
  }
  if (what.from !== 'gear') {
    return;
  }
  if (!bag[i]) {
    bag[i] = [gear[what.where], 1];
    delete gear[what.where];
  } else if (L.ITEMS[bag[i][0]].slot === what.where) {
    const why = L.equip(bag, gear, i, me.level);
    if (why) {
      hud.warn(why, true);
    }
  } else if (!L.unequip(bag, gear, what.where)) {
    bagFull();
  }
  fitPools();
}
document.getElementById('gear').addEventListener('mousedown', e => e.preventDefault());
document.getElementById('gear').addEventListener('click', hud.settings);
const canvas = renderer.domElement;
// A menu or another window takes the mouse and keys, and their releases go
// there: let go of everything rather than run on (index.html keeps the
// browser's menu away but in text fields).
function letGo() {
  keys.clear();
  buttons = 0;
  drag = null;
}
addEventListener('blur', letGo);
addEventListener('contextmenu', e => e.defaultPrevented || letGo());
// a button let go of where we did not hear it
addEventListener('pointermove', e => {
  if (!e.buttons && (buttons || drag)) {
    buttons = 0;
    drag = null;
  }
});
// The mouse as in the old game: the left button turns the camera round the
// hero, the right one turns the hero with it, both run forward; mouse button
// 4 runs by itself.
canvas.addEventListener('pointerdown', e => {
  if (e.button === 3 || e.button === 4) {
    e.preventDefault();
    toggleAutorun();
    return;
  }
  drag = {x: e.clientX, y: e.clientY, moved: 0, button: e.button};
  canvas.setPointerCapture(e.pointerId);
  buttons = e.buttons;
});
canvas.addEventListener('pointermove', e => {
  buttons = e.buttons;
  if (!drag) {
    return;
  }
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
  view.yaw -= dx * 0.006;
  view.pitch = clamp(view.pitch + dy * 0.005, -0.2, 1.35);
});
canvas.addEventListener('pointerup', e => {
  if (drag && drag.moved < 6) {
    click(e.clientX, e.clientY, drag.button === 2);
  }
  drag = null;
  buttons = e.buttons;
});
// the side buttons would go back a page in the browser
addEventListener('mouseup', e => (e.button === 3 || e.button === 4) && e.preventDefault());
canvas.addEventListener('wheel', e => {
  view.dist = clamp(view.dist * (e.deltaY > 0 ? 1.1 : 0.9), 4, 40);
});

const ray = new THREE.Raycaster();
/**
 * What was clicked: a beast, a villager or something to gather.
 * @param {number} x
 * @param {number} y
 * @param {boolean} right Right click acts at once: attack, talk, gather.
 */
function click(x, y, right) {
  ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  const roots = [...npcs, ...net.players.values(), ...mobs.filter(m => !m.dead || m.loot), ...items.filter(i => !i.away && wanted(i.what))]
    .map(o => o.model.root || o.model)
    .filter(root => root.visible);
  const hit = ray.intersectObjects(roots, true)[0];
  let o = hit && hit.object;
  while (o && !o.userData.owner) {
    o = o.parent;
  }
  const owner = o && o.userData.owner;
  if (!owner) {
    if (!right) {
      select(null);
    }
    return;
  }
  if (owner.what) {
    gather(owner);
    return;
  }
  if (owner.player) {
    select(owner);
    return;
  }
  if (owner.dead) {
    plunder(owner);
    return;
  }
  select(owner);
  if (owner.poi) {
    talk(owner);
  } else if (right) {
    attack();
  }
}

// -------------------------------------------------------------- targeting

/**
 * Picks a target, or none.
 * @param {?Object} o
 */
function select(o) {
  if (me.target !== o) {
    me.auto = false;
    me.chase = false;
  }
  me.target = o;
  if (o && !o.poi && !taught) {
    taught = true;
    const k = id => binds.label(binds.code(id));
    hud.log(
      `Kampf: Rechtsklick auf den Gegner oder ${k('attack')}, dann läuft dein Held hin und schlägt von selbst zu. ` +
        `${k('bolt')}: Blitzschlag aus der Ferne. ${k('heavy')}: Wuchtschlag, wenn du 20 Wut hast. ${k('bandage')}: Verband.`,
      'quest'
    );
  }
}
// whether this session has heard how fighting works
let taught = false;

/** Targets the nearest living beast in front, as Tab does. */
function targetNearest() {
  let best = null;
  let score = Infinity;
  for (const m of mobs) {
    const d = Math.hypot(m.x - me.x, m.y - me.y);
    if (m.dead || m.out || d > 40 || m === me.target) {
      continue;
    }
    const ahead = Math.cos(Math.atan2(m.x - me.x, m.y - me.y) - view.yaw);
    const s = d * (2 - ahead);
    if (s < score) {
      score = s;
      best = m;
    }
  }
  if (best) {
    select(best);
  }
}

// How far the axe reaches (about the five yards of the old game), and the
// lightning.
const reach = m => 3.6 + m.size;
// How fast A and D turn: half a turn a second, as in the old game.
const TURN = Math.PI;
const BOLT_RANGE = 30;
const distTo = o => Math.hypot(o.x - me.x, o.y - me.y);
// The pack in the north sounds like the wolves they are.
const voiceOf = kind =>
  ['alpha', 'fuerst', 'wolpertinger'].includes(kind) ? 'wolf' : ['dieb', 'waschbaer', 'bursche', 'geist'].includes(kind) ? 'buck' : kind;

/**
 * Starts the fight with the target: the hero runs up to it by himself and
 * swings whenever it is in reach, until told otherwise.
 */
function attack() {
  if (!me.target || me.target.poi || me.target.dead) {
    targetNearest();
  }
  if (!me.target || me.target.poi || me.target.dead) {
    hud.warn('Kein Ziel', true);
    return;
  }
  dismount();
  me.auto = true;
  me.chase = true;
  me.stuck = 0;
}

/** Wuchtschlag: a heavy blow for 20 rage. */
function heavyBlow() {
  const t = me.target;
  if (me.dead || !t || t.poi || t.dead) {
    hud.warn('Kein Ziel', true);
    return;
  }
  if (me.gcd > 0 || me.strikeCd > 0) {
    hud.warn('Noch nicht bereit', true);
    return;
  }
  if (me.rage < 20) {
    hud.warn('Nicht genug Wut', true);
    return;
  }
  if (distTo(t) > reach(t)) {
    hud.warn('Zu weit entfernt', true);
    attack();
    return;
  }
  dismount();
  me.rage -= 20;
  me.gcd = 1.5;
  me.strikeCd = 4;
  me.auto = true;
  sfx.play('swing');
  strike(me.model);
  hurt(t, Math.round(roll(weapon()) * 1.6 + 6), true);
}

/**
 * Casts a spell the hero knows: checks mana, cooldown, target and range,
 * then casts it, at once or after its cast time.
 * @param {string} id
 */
function castSpell(id) {
  const sp = SP.spell(id);
  if (!spells.includes(id)) {
    hud.warn('Diesen Zauber kennst du noch nicht', true);
    return;
  }
  if (me.dead || me.gcd > 0 || (me.cds[id] || 0) > 0 || me.cast) {
    hud.warn('Noch nicht bereit', true);
    return;
  }
  if (me.mana < sp.mana) {
    hud.warn('Nicht genug Mana', true);
    return;
  }
  let t = null;
  if (sp.friendly) {
    // another player in the target and near enough, else the hero
    t = me.target && me.target.player && !me.target.dead && distTo(me.target) <= sp.range ? me.target : null;
    if (me.target && me.target.player && !t) {
      hud.warn('Zu weit entfernt', true);
      return;
    }
  } else if (sp.range) {
    if (!me.target || me.target.poi || me.target.dead) {
      targetNearest();
    }
    t = me.target;
    if (!t || t.poi || t.dead) {
      hud.warn('Kein Ziel', true);
      return;
    }
    if (distTo(t) > sp.range) {
      hud.warn('Zu weit entfernt', true);
      return;
    }
    me.face = Math.atan2(t.x - me.x, t.y - me.y);
  }
  dismount();
  me.chase = false;
  if (sp.cast) {
    me.cast = {spell: id, at: t, t: 0, total: sp.cast, label: sp.name};
    return;
  }
  release(id, t);
}

/**
 * A spell takes effect: mana and cooldown are spent now.
 * @param {string} id
 * @param {?Object} t Its target, for those that need one.
 */
function release(id, t) {
  const sp = SP.spell(id);
  if (t && (t.dead || distTo(t) > sp.range + 5 || (t.player && !net.players.has(t.id)))) {
    hud.warn('Ziel verloren', true);
    return;
  }
  if (me.mana < sp.mana) {
    hud.warn('Nicht genug Mana', true);
    return;
  }
  me.mana -= sp.mana;
  me.gcd = 1.5;
  me.cds[id] = sp.cd;
  tip('mana');
  if (sp.friendly && t) {
    // the other player's game heals or strengthens them; the server carries it
    net.send({t: 'cast', target: t.id, spell: id});
    sfx.play('bandage');
    hud.log(`${sp.name} auf ${t.name}.`, 'combat');
    return;
  }
  switch (id) {
    case 'heal':
    case 'regen':
    case 'might':
    case 'stone':
      takeSpell(id);
      break;
    case 'chain':
      chainLightning(sp, t);
      break;
    default:
      // Blitzschlag and Flammenschock: one blow from afar
      zap(sp, t);
  }
}

/**
 * Lightning or fire on one beast; it comes running, so meet it with the axe.
 * @param {!Object} sp
 * @param {!Object} t
 */
function zap(sp, t) {
  me.auto = me.target === t;
  flashT = 0.25;
  flashAt = t;
  flash.material.color.set(sp.id === 'flame' ? '#ff9a3a' : '#cfeaff');
  sfx.play('bolt', t.x, t.y);
  hurt(t, Math.round(roll(spellPower()) * sp.hit + 4), true, true);
}

/**
 * Kettenblitz: the target, then up to `jumps` beasts near it, each a little
 * weaker.
 * @param {!Object} sp
 * @param {!Object} t
 */
function chainLightning(sp, t) {
  zap(sp, t);
  const near = mobs
    .filter(m => m !== t && !m.dead && Math.hypot(m.x - t.x, m.y - t.y) < 10)
    .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y));
  near.slice(0, sp.jumps).forEach((m, k) => {
    setTimeout(() => !m.dead && hurt(m, Math.round(roll(spellPower()) * sp.hit * (0.7 - 0.15 * k) + 2), true, true), 200 * (k + 1));
  });
}

/**
 * A friendly spell lands on the hero, theirs or another player's: a heal at
 * once, or a buff for a while.
 * @param {string} id
 * @param {string=} from Who cast it, if not the hero.
 */
function takeSpell(id, from = '') {
  const sp = SP.spell(id);
  if (!sp || me.dead) {
    return;
  }
  if (sp.heal) {
    const h = Math.round(me.maxHp * sp.heal);
    me.hp = Math.min(me.maxHp, me.hp + h);
    const at = screenAt(me.x, me.y, 2.4);
    if (at) {
      hud.float(at[0], at[1], `+${h}`, 'heal');
    }
  }
  if (sp.buff) {
    me.buffs[id] = sp.buff;
    fitPools();
  }
  sfx.play(sp.armor ? 'crit' : 'bandage');
  if (from) {
    hud.log(`${from} wirkt ${sp.name} auf dich.`, 'combat');
  }
}

/** Blitzschlag: lightning from afar, after standing still for a moment. */
const bolt = () => castSpell('bolt');

/**
 * Drinks the first potion of a kind in the bag.
 * @param {string} id 'heiltrank' or 'manatrank'
 */
function drink(id) {
  if (me.dead || me.potionCd > 0) {
    hud.warn('Noch nicht bereit', true);
    return;
  }
  if (!L.take(bag, id)) {
    hud.warn(`Du hast keinen ${L.ITEMS[id].name}`, true);
    return;
  }
  const it = L.ITEMS[id];
  me.potionCd = 60;
  if (it.heal) {
    me.hp = Math.min(me.maxHp, me.hp + me.maxHp * it.heal);
  }
  if (it.mana) {
    me.mana = Math.min(me.maxMana, me.mana + me.maxMana * it.mana);
  }
  sfx.play('gathered');
  hud.log(`Du trinkst einen ${it.name}.`, 'combat');
  hud.bag(bag, copper, true, useSlot);
  save();
}

// The lightning: three jagged strands from the hero's hand to what it
// strikes, drawn anew every frame for a quarter of a second.
// ponytail: only the caster sees it; the others see the number.
const STRANDS = 3;
const JAGS = 8;
const flash = new THREE.LineSegments(
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRANDS * JAGS * 6), 3)),
  new THREE.LineBasicMaterial({color: '#cfeaff', fog: false})
);
flash.frustumCulled = false;
flash.visible = false;
scene.add(flash);
let flashT = 0;
let flashAt = null;

/**
 * Draws the lightning while it lasts.
 * @param {number} dt
 */
function drawFlash(dt) {
  flashT -= dt;
  flash.visible = flashT > 0;
  if (!flash.visible) {
    return;
  }
  const a = new THREE.Vector3(me.x, groundAt(me.x, me.y) + me.lift + 2.3, me.y);
  const b = new THREE.Vector3(flashAt.x, groundAt(flashAt.x, flashAt.y) + flashAt.model.height * 0.6, flashAt.y);
  const p = flash.geometry.attributes.position;
  const jag = k => (k % JAGS ? (Math.random() - 0.5) * 1.2 : 0);
  for (let s = 0, i = 0; s < STRANDS; s++) {
    let from = a;
    for (let k = 1; k <= JAGS; k++) {
      const to = a.clone().lerp(b, k / JAGS).add(new THREE.Vector3(jag(k), jag(k), jag(k)));
      p.setXYZ(i++, from.x, from.y, from.z);
      p.setXYZ(i++, to.x, to.y, to.z);
      from = to;
    }
  }
  p.needsUpdate = true;
}

/** Verband: heals 40 % over six seconds. */
function bandage() {
  if (me.dead || me.bandageCd > 0) {
    hud.warn('Noch nicht bereit', true);
    return;
  }
  dismount();
  me.bandageCd = 40;
  me.heal = me.maxHp * 0.4;
  sfx.play('bandage');
  hud.log('Du legst einen Verband an.', 'combat');
}

let hitAt = -1e9; // when the last hit went to the server

/**
 * Hits a beast.
 * @param {!Object} m
 * @param {number} dmg
 * @param {boolean=} special
 * @param {boolean=} spell From afar: the server lets it reach farther.
 */
function hurt(m, dmg, special = false, spell = false) {
  if (m.dead || m.state === 'home') {
    sfx.play('miss', m.x, m.y);
    hud.warn('Ausgewichen');
    return;
  }
  const crit = Math.random() < 0.1;
  sfx.play(crit || special ? 'crit' : 'hit', m.x, m.y);
  const n = crit ? dmg * 2 : dmg;
  me.calm = 0;
  if (m.id) {
    // The server's beast: the number shows when the server took the hit. It
    // takes one hit per 0.7 s, so a blow right after a swing waits a little.
    m.blow = special;
    const wait = Math.max(0, hitAt + 750 - performance.now());
    hitAt = performance.now() + wait;
    setTimeout(() => net.send({t: 'hit', mob: m.id, dmg: n, crit, spell}), wait);
    return;
  }
  m.hp -= n;
  m.state = 'fight';
  const at = screenAt(m.x, m.y, m.model.height);
  if (at) {
    hud.float(at[0], at[1], crit ? `${n}!` : `${n}`, crit || special ? 'crit' : 'hit');
  }
  if (m.hp <= 0) {
    die(m);
  }
}

// Each thief has Claudia's goods; most raccoons a bale of Murk's linen.
const QUEST_DROPS = {dieb: ['diebesgut', 1], waschbaer: ['leinen', 0.6]};

// The Graue Fürst's spells (server/src/world.rs HOWL_* and FROST_* alike):
// every 12 s he stands and howls for 2.5 s, then hits everyone within 12 m
// for 1.8 times his hardest bite; every 8 s his frost bites one who stands
// 8 to 35 m off for his hardest bite. A group spreads out and runs in.
const FURY = {howlEvery: 12, howlCast: 2.5, howlR: 12, howlHit: 1.8, frostEvery: 8, frostNear: 8, frostFar: 35};
const SPELL_NAMES = {heulen: 'Heulen des Grauen Fürsten', frost: 'Frostbiss des Grauen Fürsten'};

// The ring on the ground while he howls: out of it, or be hit.
const howlRing = new THREE.Mesh(
  new THREE.RingGeometry(FURY.howlR - 0.6, FURY.howlR, 48),
  // drawn over leaves and bushes: the Fürst lives deep in the wood
  new THREE.MeshBasicMaterial({color: '#7ab8ff', transparent: true, opacity: 0.6, depthTest: false, depthWrite: false, side: THREE.DoubleSide}),
);
howlRing.renderOrder = 10;
howlRing.rotation.x = -Math.PI / 2;
howlRing.visible = false;
howlRing.name = 'howlRing';
scene.add(howlRing);

/**
 * The Fürst starts to howl: a ring round him and a warning.
 * @param {!Object} m
 * @param {number} secs
 */
function howl(m, secs) {
  // assign, not replace: freezeHidden keeps its own flag in userData
  Object.assign(howlRing.userData, {m, until: performance.now() + secs * 1000});
  sfx.play('wolf-aggro', m.x, m.y);
  if (distTo(m) < 60) {
    hud.warn(`${m.name} holt Luft zum Heulen: raus aus dem Kreis!`, true);
  }
}

/** Keeps the howl's ring under the Fürst while it lasts. */
function drawHowl() {
  const {m, until} = howlRing.userData;
  howlRing.visible = !!m && !m.dead && performance.now() < until;
  if (howlRing.visible) {
    howlRing.position.set(m.x, groundAt(m.x, m.y) + 0.15, m.y);
  }
}

/**
 * A spell of the Fürst hits the hero.
 * @param {!Object} m
 * @param {number} dmg
 * @param {string} spell
 */
function spellHit(m, dmg, spell) {
  hud.log(`${SPELL_NAMES[spell]} trifft dich.`, 'combat');
  sfx.play('crit');
  hitMe(m, dmg);
}

/**
 * The Fürst's spells while he fights the hero offline.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} d How far the hero is.
 * @return {boolean} Whether he is howling (and does nothing else).
 */
function fury(m, dt, d) {
  if (m.casting > 0) {
    m.casting -= dt;
    m.speed = 0;
    if (m.casting <= 0 && d <= FURY.howlR && !me.dead) {
      spellHit(m, Math.round(m.hit[1] * FURY.howlHit), 'heulen');
    }
    return true;
  }
  m.howl = (m.howl ?? FURY.howlEvery / 2) - dt;
  m.frost = (m.frost ?? FURY.frostEvery / 2) - dt;
  if (m.howl <= 0) {
    [m.howl, m.casting] = [FURY.howlEvery, FURY.howlCast];
    howl(m, FURY.howlCast);
    return true;
  }
  if (m.frost <= 0) {
    m.frost = FURY.frostEvery;
    if (d >= FURY.frostNear && d <= FURY.frostFar && !me.dead) {
      spellHit(m, m.hit[1], 'frost');
    }
  }
  return false;
}

/**
 * A beast falls: experience, quest credit, and back to its den later.
 * @param {!Object} m
 */
function die(m) {
  m.dead = true;
  m.state = 'dead';
  sfx.play(`${voiceOf(m.kind)}-die`, m.x, m.y);
  m.hp = 0;
  me.auto = false;
  const gain = m.level <= me.level - 5 ? 0 : Math.round((20 + 12 * m.level) * (m.boss ? 8 : m.elite ? 3 : 1));
  hud.log(`${m.name} stirbt.${gain ? ` Du erhältst ${gain} Erfahrung.` : ''}`, 'xp');
  for (const q of Q.credit(log, m.kind)) {
    progressed(q);
  }
  gainXp(gain);
  const l = L.roll(m.kind, m.level);
  // what a quest wants a beast to carry, and how often it does
  const [what, chance] = QUEST_DROPS[m.kind] || [];
  if (what && wanted(what) && Math.random() < chance) {
    l.items.push(what);
  }
  m.loot = l.copper || l.items.length ? {name: m.name, ...l} : null;
  if (m.loot) {
    tip('loot');
  }
}

/**
 * Tells how far a quest has come.
 * @param {!Object} q
 */
function progressed(q) {
  const n = Q.done(log, q);
  hud.warn(`${q.goal.label}: ${n}/${q.goal.n}`);
  if (n >= q.goal.n) {
    hud.log(`${q.title} abgeschlossen. Zurück zu ${Q.NPCS.find(p => p.id === q.ender).name}!`, 'quest');
  }
  refresh();
}

/**
 * Experience, and maybe a new level.
 * @param {number} n
 */
function gainXp(n) {
  if (!n) {
    return;
  }
  me.xp += n;
  const at = screenAt(me.x, me.y, 3);
  if (at) {
    hud.float(at[0], at[1] - 30, `+${n} EP`, 'xp');
  }
  while (me.xp >= Q.xpToLevel(me.level) && me.level < 20) {
    me.xp -= Q.xpToLevel(me.level);
    me.level++;
    net.send({t: 'level', level: me.level});
    fitPools();
    me.hp = me.maxHp;
    me.mana = me.maxMana;
    sfx.play('levelup');
    if (me.level === 3) {
      tip('spells');
    }
    if (me.level === 10) {
      tip('group');
    }
    hud.banner(`Stufe ${me.level}`, 'Du bist stärker geworden!');
    if (inGuild()) {
      setTimeout(() => guildSay(['Gratz!', 'GZ! Des gibt a Runde!', 'Perkele, scho wieder a Stufe!'][(Math.random() * 3) | 0]), 1500 + Math.random() * 2000);
    }
    hud.log(`Glückwunsch, du hast Stufe ${me.level} erreicht!`, 'quest');
    glow = 1.2;
  }
  save();
}

/**
 * A beast hits the hero.
 * @param {!Object} m
 * @param {number=} dmg Rolled here offline, by the server online.
 */
function hitMe(m, dmg = roll(m.hit)) {
  dmg = Math.max(1, Math.round(dmg * (1 - L.armorCut(stats().armor, m.level))));
  me.hp -= dmg;
  me.rage = Math.min(100, me.rage + 5);
  me.calm = 0;
  // a bite spoils gathering, not a spell
  if (me.cast && !me.cast.bolt) {
    me.cast = null;
  }
  // hits back by himself, as long as he is not riding away
  if (!me.auto && !me.mount) {
    if (!me.target || me.target.poi || me.target.dead) {
      select(m);
    }
    me.auto = me.target === m;
  }
  strike(m.model);
  sfx.play(`${voiceOf(m.kind)}-bite`, m.x, m.y);
  sfx.play('hurt');
  const at = screenAt(me.x, me.y, 2.6);
  if (at) {
    hud.float(at[0], at[1], `-${dmg}`, 'hurt');
  }
  if (me.hp <= 0) {
    me.hp = 0;
    me.dead = true;
    dismount();
    sfx.play('die');
    me.auto = false;
    me.model.fallen = 1;
    hud.dead(true);
    for (const b of mobs) {
      if (b.state === 'fight') {
        b.state = 'home';
      }
    }
  }
}

document.querySelector('#dead button').onclick = () => {
  // back at the churchyard, a bit shaky
  [me.x, me.y] = world.freeSpot(...POI.cemetery, 0.7);
  me.dead = false;
  me.hp = Math.round(me.maxHp * 0.6);
  me.rage = 0;
  me.model.fallen = 0;
  hud.dead(false);
  hud.log('Du erwachst am Friedhof.', 'system');
};

// ----------------------------------------------------------------- quests

/**
 * Talks to a villager: hand in, take or ask about a quest.
 * @param {!Object} npc
 */
function talk(npc) {
  if (distTo(npc) > 7) {
    hud.warn('Zu weit entfernt', true);
    return;
  }
  dismount();
  talking = npc;
  // somebody waiting for a delivery gets it first
  const handed = Q.deliver(log, npc.id);
  if (handed.length) {
    const q = handed[0];
    L.take(bag, q.goal.what);
    sfx.play('gathered');
    progressed(q);
    hud.bag(bag, copper, true, useSlot);
    save();
    hud.dialog({title: q.title, text: (q.thanks && q.thanks[npc.id]) || 'Danke!', buttons: [{label: 'Gern geschehen', act: () => talk(npc)}]});
    return;
  }
  const o = Q.offers(log, npc.id);
  // a trader also offers to deal, whatever else they say
  const extra = [...(npc.vendor ? [{label: 'Handeln', act: () => trade(npc)}] : []), ...(npc.brewer ? [{label: 'Tränke brauen', act: () => brewing(npc)}] : [])];
  const dialog = d => hud.dialog({...d, buttons: [...d.buttons, ...extra]});
  if (o.ready.length) {
    const q = o.ready[0];
    dialog({
      title: q.title,
      text: q.done,
      xp: q.xp,
      copper: q.copper,
      buttons: [{label: 'Quest abschließen', act: () => handIn(npc, q)}],
    });
  } else if (o.take.length) {
    const q = o.take[0];
    dialog({
      title: q.title,
      text: q.text,
      goal: q.task,
      xp: q.xp,
      copper: q.copper,
      buttons: [{label: 'Annehmen', act: () => take(npc, q)}, {label: 'Ablehnen'}],
    });
  } else if (o.busy.length) {
    const q = o.busy[0];
    dialog({title: q.title, text: `Und, wie läuft’s? ${q.task}`, buttons: [{label: 'Bin dran'}]});
  } else {
    dialog({title: npc.name, text: npc.chat, buttons: [{label: 'Servus'}]});
  }
}
let talking = null;

/**
 * Opens what a slain beast carries, if the hero stands by it.
 * @param {!Object} m
 */
function plunder(m) {
  if (distTo(m) > 5) {
    hud.warn('Zu weit entfernt', true);
    return;
  }
  dismount();
  looting = m;
  hud.loot(m.loot, i => takeLoot(m, i), () => {
    for (let i = m.loot.items.length - 1; m.loot && i >= -1; i--) {
      takeLoot(m, i);
    }
  });
}
let looting = null;

/**
 * Takes one thing from a corpse: the coins (-1) or an item.
 * @param {!Object} m
 * @param {number} i
 */
function takeLoot(m, i) {
  const l = m.loot;
  if (!l) {
    return;
  }
  if (i < 0) {
    if (!l.copper) {
      return;
    }
    copper += l.copper;
    net.send({t: 'loot', copper: l.copper, items: []});
    hud.log(`Du erhältst ${L.moneyText(l.copper)}.`, 'xp');
    sfx.play('clink');
    l.copper = 0;
  } else {
    if (!L.stow(bag, l.items[i])) {
      bagFull();
      return;
    }
    net.send({t: 'loot', copper: 0, items: [l.items[i]]});
    hud.log(`Du erhältst Beute: [${L.ITEMS[l.items[i]].name}].`, 'xp');
    // a quest's thing taken from a body counts for it
    for (const q of Q.credit(log, l.items[i])) {
      progressed(q);
    }
    sfx.play('gathered');
    tip(L.kindOf(l.items[i]) === 'gear' ? 'gear' : 'bag');
    l.items.splice(i, 1);
  }
  if (!l.copper && !l.items.length) {
    m.loot = null;
    looting = null;
    hud.loot(null);
  } else if (looting === m) {
    plunder(m);
  }
  hud.bag(bag, copper, true, useSlot);
  save();
}

/**
 * Deals with a trader: they buy what is in the bag.
 * @param {!Object} npc
 */
function trade(npc) {
  hud.dialog(null);
  trading = npc;
  const sold = slot => {
    const s = bag[slot];
    // a quest's things stay
    if (!s || L.kindOf(s[0]) === 'quest') {
      return 0;
    }
    const paid = L.sell(bag, slot);
    if (paid) {
      copper += paid;
      net.send({t: 'sold', copper: paid, items: s[1]});
      hud.log(`Verkauft: [${L.ITEMS[s[0]].name}]${s[1] > 1 ? ` ×${s[1]}` : ''} für ${L.moneyText(paid)}.`, 'xp');
    }
    return paid;
  };
  const stock = () => (L.SHOPS[npc.id] || []).filter(id => L.kindOf(id) !== 'quest' || wanted(id));
  // the bag opens with the trader, and a click in it sells
  selling = i => sellSlot(i);
  if (document.getElementById('bag').hidden) {
    hud.bag(bag, copper, false, useSlot);
  }
  const redraw = () => {
    hud.vendor({name: npc.name, bag, copper, stock: stock(), level: me.level}, sellSlot, sellJunk, buy);
    hud.bag(bag, copper, true, useSlot);
    save();
  };
  const buy = id => {
    const price = L.buyPrice(id);
    if (copper < price) {
      hud.warn('Nicht genug Geld', true);
      return;
    }
    if (L.kindOf(id) === 'bag') {
      if (!L.grow(bag, id)) {
        hud.warn('Mehr Taschen kannst du nicht tragen', true);
        return;
      }
      hud.log(`Dein Rucksack hat jetzt ${bag.length} Plätze.`, 'xp');
    } else if (!L.stow(bag, id)) {
      bagFull();
      return;
    }
    copper -= price;
    net.send({t: 'bought', copper: price, items: 1});
    sfx.play('clink');
    hud.log(`Gekauft: [${L.ITEMS[id].name}] für ${L.moneyText(price)}.`, 'xp');
    for (const q of Q.credit(log, id)) {
      progressed(q);
    }
    tip(L.kindOf(id) === 'scroll' ? 'scroll' : L.kindOf(id) === 'gear' ? 'gear' : 'bag');
    redraw();
  };
  const sellSlot = slot => {
    if (sold(slot)) {
      sfx.play('clink');
    }
    redraw();
  };
  const sellJunk = () => {
    let paid = 0;
    bag.forEach((s, i) => {
      if (s && L.ITEMS[s[0]].quality === 'poor') {
        paid += sold(i);
      }
    });
    if (paid) {
      sfx.play('clink');
    }
    redraw();
  };
  redraw();
}
let trading = null;
// While a trader's window is open: sells a bag slot.
let selling = null;

/**
 * The inn brews potions from herbs, for a small fee.
 * @param {!Object} npc
 */
function brewing(npc) {
  hud.dialog(null);
  trading = npc;
  selling = null;
  const redraw = () =>
    hud.brew({name: npc.name, copper, recipes: L.RECIPES.map(r => ({...r, have: r.needs.map(([id, n]) => [id, n, L.count(bag, id)])}))}, make);
  const make = i => {
    const r = L.RECIPES[i];
    if (copper < r.fee) {
      hud.warn('Nicht genug Geld', true);
      return;
    }
    if (!L.brew(bag, r)) {
      hud.warn(r.needs.every(([id, n]) => L.count(bag, id) >= n) ? 'Dein Rucksack ist voll' : 'Dir fehlen Kräuter', true);
      return;
    }
    copper -= r.fee;
    net.send({t: 'bought', copper: r.fee, items: 0});
    sfx.play('gathered');
    hud.log(`${npc.name} braut dir einen [${L.ITEMS[r.make].name}].`, 'xp');
    hud.bag(bag, copper, true, useSlot);
    redraw();
    save();
  };
  redraw();
}

/**
 * Puts something into the bag, or says it does not fit.
 * @param {string} id
 * @return {boolean}
 */
function give(id) {
  if (!L.stow(bag, id)) {
    bagFull();
    hud.log(`Kein Platz für [${L.ITEMS[id].name}]. Mach Platz im Rucksack!`, 'system');
    return false;
  }
  hud.log(`Du erhältst [${L.ITEMS[id].name}].`, 'xp');
  hud.bag(bag, copper, true, useSlot);
  return true;
}

/**
 * A click on something in the bag: gear is put on, a potion drunk, a scroll
 * read.
 * @param {number} i
 */
function useSlot(i) {
  const s = bag[i];
  if (!s || me.dead) {
    return;
  }
  if (selling && !document.getElementById('vendor').hidden) {
    selling(i);
    return;
  }
  switch (L.kindOf(s[0])) {
    case 'gear': {
      const why = L.equip(bag, gear, i, me.level);
      if (why) {
        hud.warn(why, true);
        return;
      }
      sfx.play('open');
      fitPools();
      hud.log(`Angelegt: [${L.ITEMS[s[0]].name}].`, 'system');
      break;
    }
    case 'potion':
      drink(s[0]);
      return;
    case 'scroll':
      if (!learn(i)) {
        return;
      }
      break;
    default:
      hud.warn(L.kindOf(s[0]) === 'quest' ? 'Das gehört zu einer Quest' : 'Das kauft dir ein Händler ab', true);
      return;
  }
  hud.bag(bag, copper, true, useSlot);
  character(true);
  save();
}

/**
 * Reads a scroll: its spell is the hero's from now on.
 * @param {number} i Bag slot.
 * @return {boolean} Whether it was learnt.
 */
function learn(i) {
  const it = L.ITEMS[bag[i][0]];
  const sp = SP.spell(it.spell);
  if (spells.includes(sp.id)) {
    hud.warn('Diesen Zauber kennst du schon', true);
    return false;
  }
  if (me.level < it.lvl) {
    hud.warn(`Erst ab Stufe ${it.lvl}`, true);
    return false;
  }
  L.take(bag, bag[i][0]);
  spells = SP.spellsFrom([...spells, sp.id]);
  SP.placeSpell(bar, sp.id);
  sfx.play('quest-done');
  const at = bar.findIndex(b => b && b[0] === 'spell' && b[1] === sp.id);
  hud.banner(sp.name, at < 0 ? 'Neuer Zauber! Zieh ihn aus dem Zauberbuch (P) auf die Leiste.' : `Neuer Zauber! Taste ${binds.label(binds.code(`slot${at + 1}`))}`);
  hud.log(`Du hast ${sp.name} gelernt.`, 'quest');
  return true;
}

/**
 * The character window: what is worn and what it makes of the hero.
 * @param {boolean=} redraw Only if it is open.
 */
function character(redraw = false) {
  const s = stats();
  const dmg = weapon();
  const magic = spellPower();
  hud.character(
    {
      name: me.name,
      level: me.level,
      gear,
      rows: [
        ['Schaden', `${dmg[0]}–${dmg[1]}`],
        ['Zauberschaden', `${magic[0]}–${magic[1]}`],
        ['Gesundheit', `${me.maxHp}`],
        ['Mana', `${me.maxMana}`],
        ...L.STATS.map(([k, name]) => [name, `${s[k]}`]),
        ['Schutz gegen Stufe ' + me.level, `${Math.round(100 * L.armorCut(s.armor, me.level))} %`],
      ],
    },
    where => {
      if (!L.unequip(bag, gear, where)) {
        bagFull();
        return;
      }
      fitPools();
      hud.bag(bag, copper, true, useSlot);
      character(true);
      save();
    },
    redraw
  );
}

/** The spellbook: every spell, known or where to learn it. */
function spellbook() {
  const key = (kind, id) => {
    const at = bar.findIndex(b => b && b[0] === kind && b[1] === id);
    return at < 0 ? '' : binds.label(binds.code(`slot${at + 1}`));
  };
  hud.spellbook(
    [
      ...SP.SKILLS.map(sk => ({...sk, kind: 'skill', known: true, key: key('skill', sk.id)})),
      ...SP.SPELLS.map(sp => ({...sp, kind: 'spell', known: spells.includes(sp.id), key: key('spell', sp.id), from: Object.values(L.ITEMS).find(it => it.spell === sp.id)})),
    ],
    (kind, id) => (kind === 'skill' ? useSkill(id) : castSpell(id))
  );
}

// What the tips say, the first time it matters.
const TIPS = {
  start:
    'Willkommen! Wer ein gelbes ! über dem Kopf trägt, hat Arbeit für dich: Rechtsklick oder F. ' +
    'W und S laufen, A und D drehen, Q und E seitwärts. Mit der rechten Maustaste lenkst du.',
  loot: 'Glitzert ein besiegter Gegner, trägt er Beute. Rechtsklick auf ihn oder F, und nimm sie dir.',
  bag: 'B öffnet deinen Rucksack. Graues Zeug kaufen dir Claudia im Edeka und der Grönert im Lagerhaus ab.',
  gear: 'Ausrüstung! Klick sie im Rucksack (B) an, um sie anzulegen. C zeigt, was du trägst und wie stark du bist.',
  herb: 'Kräuter und Pilze braut dir die Wirtin im Grünen Baum zu Heil- und Manatränken. Trinken: 9 und 0.',
  mana: 'Zauber kosten Mana, den blauen Balken. Es kommt von selbst zurück, schneller, wenn du nicht kämpfst.',
  spells: 'Zul’mok, der Schamane im Hordenlager südwestlich vom Dorf, verkauft Schriftrollen mit neuen Zaubern. P öffnet dein Zauberbuch.',
  scroll: 'Klick die Schriftrolle im Rucksack an, um den Zauber zu lernen. Heilen und Stärken geht auch auf andere Spieler: klick sie erst an.',
  full:
    'Rucksack voll? Zieh etwas mit der Maus aus dem Rucksack heraus, um es wegzuwerfen. ' +
    'Waltraud vom Murk näht dir für 5 Silber einen Leinenbeutel an: 4 Plätze mehr.',
  group:
    'Im Norden, tief im Steigerwald, hausen Leitwölfe und der Graue Fürst. Allein schaffst du die kaum: geht zu mehreren. ' +
    'Wer mitkämpft, bekommt Erfahrung und Beute.',
};

hud.onTipsBack(() => {
  tips = {off: false, seen: []};
  save();
});

/**
 * Shows a tip once, unless the player turned them off.
 * @param {string} id
 */
function tip(id) {
  if (tips.off || tips.seen.includes(id)) {
    return;
  }
  tips.seen.push(id);
  hud.tip(TIPS[id], () => {
    tips.off = true;
    hud.log('Keine Tipps mehr. In den Einstellungen (Esc) kannst du sie wieder einschalten.', 'system');
    save();
  });
  save();
}

/**
 * Takes a quest. A talk quest to the same person ends at once.
 * @param {!Object} npc
 * @param {!Object} q
 */
function take(npc, q) {
  Q.accept(log, q.id);
  phase();
  sfx.play('quest-take');
  hud.log(`Quest angenommen: ${q.title}`, 'quest');
  // a delivery: one of the things for each who waits for it
  if (q.goal.kind === 'deliver') {
    q.goal.to.forEach(() => L.stow(bag, q.goal.what));
    hud.log(`Du erhältst ${q.goal.to.length}× [${L.ITEMS[q.goal.what].name}].`, 'xp');
    hud.bag(bag, copper, true, useSlot);
  }
  refresh();
  hud.dialog(null);
  save();
}

/**
 * Hands a quest in, then shows what else the villager has.
 * @param {!Object} npc
 * @param {!Object} q
 */
function handIn(npc, q) {
  if (!Q.finish(log, q.id)) {
    return;
  }
  phase();
  sfx.play('quest-done');
  hud.log(`Quest abgeschlossen: ${q.title}`, 'quest');
  // the quest's things go back to who asked for them
  if (q.goal.kind === 'collect' && L.ITEMS[q.goal.what]?.kind === 'quest') {
    L.take(bag, q.goal.what, Math.min(q.goal.n, L.count(bag, q.goal.what)));
    hud.bag(bag, copper, true, useSlot);
  }
  if (q.goal.with) {
    L.take(bag, q.goal.with, L.count(bag, q.goal.with));
    hud.bag(bag, copper, true, useSlot);
  }
  gainXp(q.xp);
  if (q.copper) {
    copper += q.copper;
    net.send({t: 'loot', copper: q.copper, items: []});
    hud.log(`Du erhältst ${L.moneyText(q.copper)}.`, 'xp');
    sfx.play('clink');
    hud.bag(bag, copper, true, useSlot);
  }
  if (q.sword) {
    give('schwert');
    hud.banner('Schwert der tausend Wahrheiten', 'Klick es im Rucksack an, um es anzulegen!');
  }
  if (q.guild) {
    joinGuild();
  } else if (inGuild() && Math.random() < 0.5) {
    guildSay(['GZ zur Quest!', 'Sauber!', 'Des hast fei gut g’macht.'][(Math.random() * 3) | 0]);
  }
  refresh();
  if (Q.mark(log, npc.id) === 'take' || Q.mark(log, npc.id) === 'ready') {
    talk(npc);
  } else {
    hud.dialog(null);
  }
  if (!Object.keys(log.active).length && log.done.length === Q.QUESTS.length) {
    hud.banner('Held von Wachenroth', 'Alle Quests erledigt. Danke fürs Spielen!');
  }
}

// The maypole on the square is gone, stolen, until the hero has brought it
// home: till then only its foot is left.
const [poleX, poleY] = SPOTS.maypole[0];
const poleFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.6, 0.7, 8), new THREE.MeshLambertMaterial({color: '#b8a888', flatShading: true}));
poleFoot.position.set(poleX, groundAt(poleX, poleY) + 0.35, poleY);
poleFoot.name = 'poleFoot';
poleFoot.castShadow = true;
poleFoot.visible = false;
scene.add(poleFoot);

/** Redraws the quest tracker, and the square with or without its maypole. */
function refresh() {
  hud.tracker(underWay());
  questLog(true);
  const home = log.done.includes('maibaum');
  showProp('maypole', home);
  poleFoot.visible = !home;
}

/**
 * The quests under way, as the tracker and the quest log show them.
 * @return {!Array<!Object>}
 */
function underWay() {
  return Object.keys(log.active).map(id => {
    const q = Q.quest(id);
    const ready = Q.isReady(log, q);
    const end = Q.NPCS.find(n => n.id === q.ender).name;
    return {
      title: q.title,
      text: q.text,
      xp: q.xp,
      ready,
      line: ready ? `Zurück zu ${end}` : q.goal.kind === 'talk' ? q.task : `${q.goal.label}: ${Q.done(log, q)}/${q.goal.n}`,
    };
  });
}

/**
 * Opens or closes the quest log; with `redraw` only brings an open one up
 * to date.
 * @param {boolean=} redraw
 */
function questLog(redraw = false) {
  hud.questLog(underWay(), log.done.map(id => Q.quest(id).title), redraw);
}

/**
 * Starts gathering something, with a cast bar.
 * @param {!Object} item
 */
function gather(item) {
  if (!wanted(item.what) || item.away) {
    return;
  }
  if (L.ITEMS[item.what] && !bag.includes(null) && !bag.some(s => s && s[0] === item.what && s[1] < L.STACK)) {
    bagFull();
    return;
  }
  if (distTo(item) > (item.what === 'carp' ? 7 : 4)) {
    hud.warn('Zu weit entfernt', true);
    return;
  }
  const tool = takes(item.what);
  if (tool && !L.count(bag, tool)) {
    hud.warn(`Dazu brauchst du: ${L.ITEMS[tool].name}`, true);
    return;
  }
  if (L.count(bag, item.what) >= L.ITEMS[item.what]?.max) {
    hud.warn('Mehr kannst du nicht tragen', true);
    return;
  }
  dismount();
  me.cast = {item, t: 0, total: castTime(item.what), label: castLabel(item.what)};
}

/**
 * How long gathering takes.
 * @param {string} what
 * @return {number} Seconds.
 */
function castTime(what) {
  switch (what) {
    case 'carp':
      return 2.5;
    case 'sword':
    case 'fass':
    case 'maibaum':
      return 3;
    default:
      return 1.5;
  }
}

/**
 * What the cast bar says while gathering.
 * @param {string} what
 * @return {string}
 */
function castLabel(what) {
  switch (what) {
    case 'carp':
      return 'Angeln';
    case 'kraut':
    case 'pilz':
      return 'Pflücken';
    case 'unkraut':
      return 'Jäten';
    case 'zwerg':
      return 'Aufheben';
    case 'laub':
      return 'Zusammenrechen';
    case 'sword':
      return 'Herausziehen';
    case 'henne':
    case 'sau':
      return 'Einfangen';
    case 'fass':
      return 'Ausgraben';
    case 'maibaum':
      return 'Aufladen';
    case 'brand':
      return 'Löschen';
    case 'wasser':
      return 'Eimer füllen';
    case 'buggyteil':
      return 'Aufheben';
    case 'festzeug':
    case 'lautsprecher':
      return 'Aufladen';
    case 'lichterkette':
      return 'Aufrollen';
    case 'christbaum':
      return 'Aufladen';
    default:
      return 'Sammeln';
  }
}

/** F: get off, or talk to, gather or get into whatever is closest. */
function interactNearest() {
  if (me.mount) {
    dismount();
    return;
  }
  const parked = vehicles.VEHICLES.filter(v => v.m.seat && !v.route && !v.rider && distTo(v) < 5);
  const near = [...npcs, ...items.filter(i => !i.away && wanted(i.what)), ...mobs.filter(m => m.dead && m.loot && !m.out), ...parked]
    .map(o => [o, distTo(o)])
    .sort((a, b) => a[1] - b[1])[0];
  if (!near || near[1] > 7) {
    hud.warn('Niemand in der Nähe', true);
    return;
  }
  if (near[0].m) {
    mount(near[0]);
  } else if (near[0].loot) {
    plunder(near[0]);
  } else if (near[0].what) {
    gather(near[0]);
  } else {
    select(near[0]);
    talk(near[0]);
  }
}

/**
 * Gets into a parked machine: a mount, a bit faster than sprinting. The
 * other players see it too (net.js sends which one).
 * @param {!Object} v
 */
function mount(v) {
  if (me.dead) {
    return;
  }
  vehicles.unpark(v);
  v.rider = me;
  me.mount = v;
  me.auto = false;
  me.cast = null;
  me.model.act = 'sit';
  [me.x, me.y, me.face] = [v.x, v.y, Math.PI / 2 - v.a];
  hud.log('Aufgesessen. F: absteigen.', 'system');
}

/**
 * Gets off, to the machine's left; it stays where it is and blocks the way
 * again.
 * ponytail: the drivers do not see a machine left on the road and drive
 * through it; push it to vehicles.BLOCKERS if that shows.
 */
function dismount() {
  const v = me.mount;
  if (!v) {
    return;
  }
  me.mount = null;
  me.model.act = '';
  v.rider = null;
  vehicles.settle(v);
  const off = v.m.wid / 2 + 0.8;
  [me.x, me.y] = world.pushOut(v.x + Math.sin(v.a) * off, v.y - Math.cos(v.a) * off, 0.6);
}

// ------------------------------------------------------------ save & load

// ------------------------------------------------------------------ guild

// What the Schwallclub says in guild chat now and then.
const GUILD_TALK = [
  ['Pasi', 'Wer kommt heut Abend auf a K1 vorbei?'],
  ['Mara', 'In der Marktschänke is des Fass grad frisch o’gstochen.'],
  ['Michi', 'Hat irgendwer meine Hühner g’sehn? Scho wieder ausgebüxt.'],
  ['Bernhard', 'Wer an Dampfbuggy kaputt hat: ab in die Werkstatt.'],
  ['Josef', 'Brauch no zwei Mann für’n Maibaum. Freiwillige?'],
  ['Flo', 'Die Wildsäu werden immer frecher. Haltet die Augen offen.'],
  ['Pasi', 'Perkele! Der Keiler hat mir mei Seidla umg’schmissen.'],
  ['Mara', 'Kerwa is nimmer weit. Wer hilft beim Zelt?'],
  ['Michi', 'Mama Doris fragt, wer ihr Kuchenblech hat.'],
  ['Bernhard', 'Der Röckelein-Mischer qualmt scho wieder wie a Drache.'],
];
let guildClock = 30;

/** @return {boolean} Whether the hero is in the Schwallclub. */
const inGuild = () => log.done.includes('schwallclub');

/**
 * A line in guild chat, from a member (random if not given).
 * @param {string} text
 * @param {string=} who
 */
function guildSay(text, who) {
  const name = who || Q.GUILD.members[(Math.random() * Q.GUILD.members.length) | 0][0];
  hud.log(`[Gilde] [${name}]: ${text}`, 'guild');
}

/** The hero joins the Schwallclub. */
function joinGuild() {
  sfx.play('guild');
  hud.log(`Du bist der Gilde <${Q.GUILD.name}> beigetreten.`, 'guild');
  hud.banner(`<${Q.GUILD.name}>`, `Willkommen in der Gilde! (${binds.label(binds.code('guild'))}: Mitglieder)`);
  setTimeout(() => guildSay(`Servus ${me.name}! Willkommen im Club!`, 'Mara'), 2000);
  setTimeout(() => guildSay('Perkele! Die erste Runde geht auf dich.', 'Pasi'), 4500);
}

/**
 * Guild chat now and then.
 * @param {number} dt
 */
function guildChat(dt) {
  if (!inGuild() || (guildClock -= dt) > 0) {
    return;
  }
  guildClock = 60 + Math.random() * 90;
  const [who, text] = GUILD_TALK[(Math.random() * GUILD_TALK.length) | 0];
  guildSay(text, who);
}

/** @return {!Object} The hero as the browser and the server keep it. */
const hero = () => ({name: me.name, level: me.level, xp: me.xp, x: me.x, y: me.y, log, bag, copper, gear, spells, tips, bar});

/** Keeps the hero in the browser, and on the server while online. */
function save() {
  const h = hero();
  net.send({t: 'save', hero: h});
  try {
    localStorage.setItem(SAVE, JSON.stringify(h));
  } catch {
    // private window: play on without saving
  }
}

/**
 * The saved hero, if any.
 * @return {?Object}
 */
function load() {
  try {
    return JSON.parse(localStorage.getItem(SAVE));
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------- loop

let running = false;
let glow = 0;
const ring = new THREE.Mesh(
  new THREE.TorusGeometry(1, 0.08, 4, 24),
  new THREE.MeshBasicMaterial({color: '#ffd24a', transparent: true})
);
ring.rotation.x = Math.PI / 2;
scene.add(ring);

// Golden glints over every corpse that still has loot, as in the old days:
// each rises a little and twinkles out, then starts again elsewhere on it.
const GLINTS = 12;
const LOOT_SHOWN = 8;
const glints = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 14);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  // the four rays of a star
  g.fillStyle = 'rgba(255,240,190,0.9)';
  g.beginPath();
  g.moveTo(32, 0);
  g.lineTo(35, 29);
  g.lineTo(64, 32);
  g.lineTo(35, 35);
  g.lineTo(32, 64);
  g.lineTo(29, 35);
  g.lineTo(0, 32);
  g.lineTo(29, 29);
  g.fill();
  const n = GLINTS * LOOT_SHOWN;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(c),
    size: 0.45,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  p.userData.seeds = Array.from({length: n}, () => [Math.random(), Math.random() * TAU, Math.random()]);
  scene.add(p);
  return p;
})();

/**
 * Sparkles the corpses near the hero that still have loot.
 * @param {number} now
 */
function sparkle(now) {
  const near = mobs.filter(m => m.dead && m.loot && m.model.root.visible && distTo(m) < 60).slice(0, LOOT_SHOWN);
  const pos = glints.geometry.attributes.position;
  const col = glints.geometry.attributes.color;
  const seeds = glints.userData.seeds;
  for (let i = 0; i < seeds.length; i++) {
    const m = near[Math.floor(i / GLINTS)];
    const [phase, a, r] = seeds[i];
    const t = (now / 1400 + phase) % 1;
    if (!m) {
      col.setXYZ(i, 0, 0, 0);
      continue;
    }
    const spread = m.model.height * 0.5 + 0.3;
    const d = spread * Math.sqrt(r);
    // a new spot each round, so it never looks like a ring
    const turn = a + Math.floor(now / 1400 + phase) * 2.4;
    pos.setXYZ(i, m.x + Math.cos(turn) * d, groundAt(m.x, m.y) + 0.15 + t * 0.9, m.y + Math.sin(turn) * d);
    const glow = Math.sin(t * Math.PI) ** 2;
    col.setXYZ(i, glow, glow * 0.85, glow * 0.45);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}

/**
 * Walks, jumps and bumps into things.
 * @param {number} dt
 */
function moveHero(dt) {
  if (me.dead) {
    me.speed = 0;
    return;
  }
  const held = action => keys.has(binds.code(action));
  const orbit = (buttons & 1) !== 0;
  // the right mouse button steers: the hero faces where the camera looks,
  // and A and D step sideways
  const steer = (buttons & 2) !== 0;
  if (steer) {
    me.heading = view.yaw;
    me.face = me.heading;
  }
  const turn = (held('turnLeft') && !steer) - (held('turnRight') && !steer) + keys.has('ArrowLeft') - keys.has('ArrowRight');
  if (turn) {
    me.heading += TURN * turn * dt;
    me.face = me.heading;
    // the camera turns along, unless the left button holds it
    if (!orbit) {
      view.yaw += TURN * turn * dt;
    }
  }
  const forward = held('forward') || keys.has('ArrowUp') || (buttons & 3) === 3 || me.autorun;
  const ahead = (forward ? 1 : 0) - (held('back') || keys.has('ArrowDown') ? 1 : 0);
  const side = (held('right') || (steer && held('turnRight')) ? 1 : 0) - (held('left') || (steer && held('turnLeft')) ? 1 : 0);
  const fx = Math.sin(me.heading);
  const fy = Math.cos(me.heading);
  let dx = fx * ahead - fy * side;
  let dy = fy * ahead + fx * side;
  let len = Math.hypot(dx, dy);
  const t = me.target;
  const far = t && distTo(t);
  if (len > 0) {
    // his own steps: he stops running after the beast
    me.chase = false;
  } else if (me.chase && me.auto && t && !t.dead && far > reach(t) - 0.8) {
    [dx, dy, len] = [t.x - me.x, t.y - me.y, far];
    me.heading = Math.atan2(dx, dy);
  }
  me.speed = 0;
  if (len > 0) {
    me.cast = null;
    // Shift sprints, but only forwards
    const sprint = ahead > 0 && held('sprint');
    const speed = me.walk && !me.mount ? 2.5 : ahead < 0 && !side ? 4.5 : me.mount ? 15 : sprint ? 12 : 8;
    dx /= len;
    dy /= len;
    me.face = ahead < 0 && !side ? me.heading : Math.atan2(dx, dy);
    // on the move the camera swings back behind the hero, unless the left button holds it
    if (!orbit) {
      view.yaw += Math.atan2(Math.sin(me.heading - view.yaw), Math.cos(me.heading - view.yaw)) * Math.min(1, dt * 3);
    }
    // ponytail: a ridden machine is one circle as wide as it is, so its nose
    // pokes into walls; push out each of its circles if that shows
    [me.x, me.y] = world.pushOut(me.x + dx * speed * dt, me.y + dy * speed * dt, me.mount ? me.mount.m.wid / 2 : 0.6, me.lift);
    me.x = clamp(me.x, 15, W - 15);
    me.y = clamp(me.y, 15, H - 15);
    me.speed = speed;
    if (me.chase) {
      // a wall or a fence in the way: he does not run against it for ever
      me.stuck = far - distTo(t) < speed * dt * 0.2 ? me.stuck + dt : 0;
      if (me.stuck > 1) {
        me.chase = false;
        hud.warn('Kein Weg zum Ziel', true);
      }
    }
  } else if (me.target && me.auto && !me.target.dead) {
    me.face = Math.atan2(me.target.x - me.x, me.target.y - me.y);
  }
  if (held('jump') && me.lift === 0 && !me.mount) {
    me.climb = 7;
  }
  me.lift = Math.max(0, me.lift + me.climb * dt);
  me.climb = me.lift > 0 ? me.climb - 20 * dt : 0;
}

/**
 * Swings, rage, healing and gathering.
 * @param {number} dt
 */
function fightHero(dt) {
  me.swing -= dt;
  me.gcd -= dt;
  me.strikeCd -= dt;
  me.bandageCd -= dt;
  me.potionCd -= dt;
  for (const id of Object.keys(me.cds)) {
    me.cds[id] -= dt;
  }
  for (const id of Object.keys(me.buffs)) {
    const hot = SP.spell(id).hot;
    if (hot && !me.dead) {
      me.hp = Math.min(me.maxHp, me.hp + me.maxHp * hot * Math.min(dt, me.buffs[id]));
    }
    if ((me.buffs[id] -= dt) <= 0) {
      delete me.buffs[id];
      fitPools();
    }
  }
  me.calm += dt;
  if (me.dead) {
    return;
  }
  if (me.heal > 0) {
    const h = Math.min(me.heal, me.maxHp * 0.4 * (dt / 6));
    me.heal -= h;
    me.hp = Math.min(me.maxHp, me.hp + h);
  }
  if (me.calm > 5) {
    me.hp = Math.min(me.maxHp, me.hp + me.maxHp * 0.05 * dt);
    me.rage = Math.max(0, me.rage - 4 * dt);
  }
  // mana comes back slowly, faster at rest
  me.mana = Math.min(me.maxMana, me.mana + me.maxMana * (me.calm > 5 ? 0.04 : 0.012) * dt);
  const t = me.target;
  if (me.auto && t && !t.dead && me.swing <= 0 && distTo(t) <= reach(t)) {
    me.swing = 2.2;
    me.rage = Math.min(100, me.rage + 9);
    sfx.play('swing');
    strike(me.model);
    hurt(t, roll(weapon()));
  }
  if (me.cast) {
    me.cast.t += dt;
    if (me.cast.t >= me.cast.total) {
      const {item: it, spell: sp, at, home} = me.cast;
      me.cast = null;
      if (home) {
        goHome(home);
      } else if (sp) {
        release(sp, at);
      } else if (wanted(it.what) && !it.away && it.id) {
        // the server's: credit when it says yes
        net.send({t: 'gather', item: it.id});
      } else if (wanted(it.what) && !it.away) {
        it.away = 30;
        collect(it);
        if (it.den?.roam) {
          // it grows again somewhere else in its patch
          [it.x, it.y] = inDen(it.den);
          it.model.position.set(it.x, groundAt(it.x, it.y), it.y);
        }
      }
    }
  }
}

/**
 * Quest credit for something gathered.
 * @param {!Object} it
 */
function collect(it) {
  sfx.play('gathered');
  const thing = L.ITEMS[it.what];
  if (thing?.kind === 'herb') {
    give(it.what);
    net.send({t: 'loot', copper: 0, items: [it.what]});
    tip('herb');
  }
  // buckets: as many as he can carry
  for (let n = thing?.max - L.count(bag, it.what); n > 0; n--) {
    give(it.what);
  }
  const tool = takes(it.what);
  if (tool) {
    L.take(bag, tool);
    hud.bag(bag, copper, true, useSlot);
  }
  for (const q of Q.credit(log, it.what)) {
    progressed(q);
  }
  save();
}

/**
 * The beasts: graze, notice the hero, chase, bite, give up and go home.
 * @param {number} dt
 */
function moveBeasts(dt) {
  for (const m of mobs) {
    m.speed = 0;
    // a quest's beasts are away while the quest is not under way
    if (m.den?.quest && !(m.den.quest in log.active)) {
      if (!m.asleep) {
        Object.assign(m, {asleep: true, dead: true, state: 'dead', deadFor: 99, loot: null});
        m.model.root.visible = false;
        if (me.target === m) {
          select(null);
        }
      }
      continue;
    }
    if (m.asleep) {
      m.asleep = false;
      spawn(m);
    }
    const d = distTo(m);
    if (m.dead) {
      m.deadFor += dt;
      m.model.fallen = Math.min(1, m.model.fallen + dt * 3);
      m.model.root.visible = m.deadFor < 10 || !!m.loot;
      if (m.deadFor > m.respawn) {
        if (me.target === m) {
          select(null);
        }
        spawn(m);
      }
    } else if (m.state === 'idle') {
      m.wait -= dt;
      if (m.wait <= 0) {
        const step = Math.hypot(m.tx - m.x, m.ty - m.y);
        if (step < 0.5) {
          const a = Math.random() * TAU;
          m.tx = m.hx + Math.cos(a) * Math.random() * m.roam;
          m.ty = m.hy + Math.sin(a) * Math.random() * m.roam;
          m.wait = 2 + Math.random() * 5;
        } else {
          walk(m, m.tx, m.ty, 1.6, dt);
        }
      }
      // a quest's beasts go for the hero however high he is
      if (!me.dead && d < m.aggro && (me.level <= m.level + 4 || m.den.quest)) {
        m.state = 'fight';
        sfx.play(`${voiceOf(m.kind)}-aggro`, m.x, m.y);
        hud.log(`${m.name} greift dich an!`, 'combat');
      }
    } else if (m.state === 'fight') {
      me.calm = Math.min(me.calm, 0);
      if (me.dead || Math.hypot(m.x - m.hx, m.y - m.hy) > 55) {
        m.state = 'home';
      } else if (m.boss && fury(m, dt, d)) {
        // howling
      } else if (d > reach(m) - 0.4) {
        walk(m, me.x, me.y, m.run, dt);
        m.swing = Math.max(m.swing, 0.6);
      } else {
        m.face = Math.atan2(me.x - m.x, me.y - m.y);
        m.swing -= dt;
        if (m.swing <= 0) {
          m.swing = 2;
          hitMe(m);
        }
      }
    } else if (m.state === 'home') {
      [m.hp, m.casting, m.howl, m.frost] = [m.maxHp, 0, undefined, undefined];
      walk(m, m.hx, m.hy, 11, dt);
      if (Math.hypot(m.x - m.hx, m.y - m.hy) < 1) {
        m.state = 'idle';
        m.tx = m.x;
        m.ty = m.y;
      }
    }
    drawBeast(m, d, dt);
  }
}

/**
 * Online: the server's beasts glide to where it says they are.
 * @param {number} dt
 */
function followBeasts(dt) {
  for (const m of mobs) {
    net.follow(m);
    if (m.dead) {
      m.speed = 0;
      m.deadFor += dt;
      m.model.fallen = Math.min(1, m.model.fallen + dt * 3);
    }
    drawBeast(m, distTo(m), dt);
  }
}

/**
 * Places and poses a beast near the hero.
 * @param {!Object} m
 * @param {number} d From the hero.
 * @param {number} dt
 */
function drawBeast(m, d, dt) {
  if (m.out || !seen(m.model, m.x, m.y, d)) {
    return;
  }
  m.model.root.visible = !m.dead || m.deadFor < 10 || !!m.loot;
  m.model.root.position.set(m.x, groundAt(m.x, m.y), m.y);
  m.model.root.rotation.y = m.face;
  animate(m.model, dt, m.speed);
}

/**
 * Walks a beast towards a point.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} speed
 * @param {number} dt
 */
function walk(m, x, y, speed, dt) {
  const dx = x - m.x;
  const dy = y - m.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) {
    return;
  }
  const s = Math.min(d, speed * dt);
  m.x += (dx / d) * s;
  m.y += (dy / d) * s;
  m.face = Math.atan2(dx, dy);
  m.speed = speed;
}

/**
 * What a slot of the action bar shows: icon, cooldown, whether it can be used.
 * @param {!Array<string>} slot [kind, id]
 * @param {?Object} t The target.
 * @param {boolean} hasTarget A beast to fight.
 * @param {number} away How far it is.
 * @return {!Object}
 */
function slotState([kind, id], t, hasTarget, away) {
  if (kind === 'skill') {
    const sk = SP.SKILLS.find(k => k.id === id);
    const far = hasTarget && away > reach(t);
    switch (id) {
      case 'attack':
        return {...sk, left: 0, total: 1, ok: hasTarget, active: me.auto, far};
      case 'heavy':
        return {...sk, left: Math.max(me.gcd, me.strikeCd), total: 4, ok: hasTarget && me.rage >= 20, far};
      case 'heim':
        return {...sk, left: me.cds.heim || 0, total: sk.cd, ok: !me.dead, active: !!me.cast?.home};
      default:
        return {...sk, left: me.bandageCd, total: 40, ok: me.hp < me.maxHp};
    }
  }
  if (kind === 'spell') {
    const sp = SP.spell(id);
    const on = sp.friendly ? (me.target && me.target.player ? me.target : me) : t;
    return {
      ...sp,
      left: Math.max(me.gcd, me.cds[id] || 0),
      total: sp.cd || 1.5,
      ok: me.mana >= sp.mana && (!sp.range || sp.friendly || hasTarget),
      far: !!sp.range && !!on && on !== me && distTo(on) > sp.range,
      mana: me.mana < sp.mana,
    };
  }
  const it = L.ITEMS[id];
  const n = L.count(bag, id);
  return {item: id, icon: it.icon, name: it.name, text: 'Aus dem Rucksack', left: it.kind === 'potion' ? me.potionCd : 0, total: 60, ok: n > 0, count: n};
}

/**
 * Name plates, unit frames, action bar, minimap.
 * @param {number} now
 */
function drawHud(now) {
  hud.frame('unit', {name: me.name, guild: inGuild() ? Q.GUILD.name : '', level: me.level, hp: me.hp, maxHp: me.maxHp, rage: me.rage, mana: me.mana, maxMana: me.maxMana, icon: '🪓'});
  const t = me.target;
  hud.frame(
    'target',
    t && {
      name: t.name,
      level: t.player ? t.level : t.poi ? '' : t.level,
      hp: t.poi || t.player ? 100 : t.hp,
      maxHp: t.poi || t.player ? 100 : t.maxHp,
      hostile: !t.poi && !t.player,
      elite: t.elite,
      icon: t.player ? '🧌' : t.poi ? '🧑' : t.kind === 'dieb' ? '🦹' : t.kind === 'bursche' ? '🍺' : t.kind === 'geist' ? '👻' : t.kind === 'wolpertinger' ? '🐇' : t.kind === 'waschbaer' ? '🦝' : t.kind === 'wolf' || t.kind === 'alpha' || t.kind === 'fuerst' ? '🐺' : t.kind === 'maggot' ? '🐛' : t.kind === 'buck' ? '🦌' : '🐗',
    }
  );
  hud.xp(me.xp, Q.xpToLevel(me.level), me.level);
  const hasTarget = t && !t.poi && !t.dead;
  const away = hasTarget ? distTo(t) : 0;
  hud.actions(bar.map(slot => slot && slotState(slot, t, hasTarget, away)));
  hud.freeSlots(bag.filter(s => !s).length);
  hud.buffs(Object.entries(me.buffs).map(([id, left]) => ({icon: SP.spell(id).icon, name: SP.spell(id).name, left})));
  hud.cast(me.cast && {label: me.cast.label, t: me.cast.t, total: me.cast.total});
  for (const n of npcs) {
    const d = distTo(n);
    hud.place(n.plate, d < 70 ? screenAt(n.x, n.y, n.model.height) : null, {
      mark: Q.mark(log, n.id),
      selected: t === n,
    });
  }
  for (const m of mobs) {
    const d = distTo(m);
    hud.place(m.plate, !m.dead && !m.out && d < 45 ? screenAt(m.x, m.y, m.model.height * (m.elite ? 1.8 : 1)) : null, {
      hp: m.hp / m.maxHp,
      selected: t === m,
      tapped: !!m.tag && m.tag !== net.id(),
    });
  }
  for (const it of items) {
    // the stolen maypole lies with the lads till it is home, to be found by;
    // picked up only with its quest (gather asks wanted())
    const show = !it.away && (wanted(it.what) || (it.what === 'maibaum' && !log.done.includes('maibaum')));
    it.model.visible = show;
    hud.place(it.plate, show && distTo(it) < 25 ? screenAt(it.x, it.y, 1.6) : null);
    // a little turn catches the eye; not for 18 m of maypole
    it.model.rotation.y += it.what === 'maibaum' ? 0 : 0.01;
    it.model.position.y = groundAt(it.x, it.y) + (it.what === 'carp' ? 0.1 + Math.sin(now / 300) * 0.1 : 0);
  }
  hud.minimap(
    me.x,
    me.y,
    me.face,
    [
      // quest things wherever they are; herbs only near enough, in their colour
      ...items
        .filter(it => it.model.visible && (L.ITEMS[it.what]?.kind !== 'herb' || distTo(it) < HERB_SEEN))
        .map(it => ({x: it.x, y: it.y, mark: L.ITEMS[it.what]?.kind === 'herb' ? it.what : 'item'})), ...npcs.map(n => ({x: n.x, y: n.y, mark: Q.mark(log, n.id)})), ...[...net.players.values()].filter(p => p.snaps.length).map(p => ({x: p.x, y: p.y, mark: 'player'}))]
  );
}

let last;
let lastCap;
let nextFrame = 0;
let saved = 0;
let sampleTime = 0;
let sampledFrames = 0;

/**
 * Advances a due deadline, keeping its cadence even if some frames were skipped.
 * @param {number} now
 * @param {number} deadline
 * @param {number} period
 * @return {number}
 */
function advanceDeadline(now, deadline, period) {
  return deadline + (1 + Math.floor((now + FRAME_SLACK - deadline) / period)) * period;
}

/**
 * Applies the chosen resolution or reduces the automatic scale when the
 * game misses its frame budget over a sustained period.
 * @param {number} ms Since the last frame.
 * @param {number} cap Frames per second, or 0 for no limit.
 */
function sharpness(ms, cap) {
  const choice = hud.renderScale();
  if (choice !== renderScale) {
    renderScale = choice;
    sampleTime = sampledFrames = 0;
    ratio = choice || Math.min(devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    return;
  }
  if (!running || choice || ratio <= 0.75 || ms > FRAME_PAUSE) {
    return;
  }
  sampleTime += ms;
  if (++sampledFrames < 90) {
    return;
  }
  if (sampleTime / sampledFrames > 1300 / (cap || 60)) {
    ratio = Math.max(0.75, ratio - 0.25);
    renderer.setPixelRatio(ratio);
  }
  sampleTime = sampledFrames = 0;
}
/**
 * One frame.
 * @param {number} now
 */
function frame(now) {
  const cap = hud.fpsCap();
  const ms = now - (last ?? now);
  // Start a new cadence when the cap changes or the browser resumes.
  if (cap !== lastCap || ms > FRAME_PAUSE) {
    nextFrame = now;
    lastCap = cap;
    sampleTime = sampledFrames = 0;
  }
  if (cap && now + FRAME_SLACK < nextFrame) {
    requestAnimationFrame(frame);
    return;
  }
  if (cap) {
    nextFrame = advanceDeadline(now, nextFrame, 1000 / cap);
  }
  const dt = Math.min(0.05, ms / 1000);
  sharpness(ms, cap);
  last = now;
  shimmer(now / 1000);
  if (running) {
    moveHero(dt);
    fightHero(dt);
    if (net.online()) {
      followBeasts(dt);
    } else {
      moveBeasts(dt);
    }
    net.update(dt, me, camera);
    moveCritters(dt);
    moveRunners(dt);
    // Zul'mok's brew shows the ghosts: where they are, the world turns violet
    drawHowl();
    document.body.classList.toggle('spirit', 'gebraeu' in log.active && Math.hypot(me.x - SPIRITS.x, me.y - SPIRITS.y) < 70);
    guildChat(dt);
    for (const it of items) {
      it.away = Math.max(0, it.away - dt);
    }
    for (const n of npcs) {
      const d = distTo(n);
      if (!seen(n.model, n.x, n.y, d)) {
        continue;
      }
      if (d < 12) {
        n.face += Math.atan2(Math.sin(Math.atan2(me.x - n.x, me.y - n.y) - n.face), Math.cos(Math.atan2(me.x - n.x, me.y - n.y) - n.face)) * Math.min(1, dt * 4);
      }
      n.model.root.position.set(n.x, groundAt(n.x, n.y), n.y);
      n.model.root.rotation.y = n.face;
      animate(n.model, dt, 0);
    }
    if (talking && distTo(talking) > 9) {
      hud.dialog(null);
      talking = null;
    }
    if (trading && distTo(trading) > 9) {
      hud.vendor(null);
      trading = null;
    }
    if (looting && (distTo(looting) > 6 || !looting.loot)) {
      hud.loot(null);
      looting = null;
    }
    sparkle(performance.now());
    me.model.root.position.set(me.x, groundAt(me.x, me.y) + me.lift, me.y);
    if (me.mount) {
      // on its seat: sitting, he is 0.45 above his feet (actors.js act())
      me.model.root.position.copy(vehicles.ride(me.mount, me.x, me.y, Math.PI / 2 - me.face, me.speed));
      me.model.root.position.y -= 0.45;
    }
    me.model.root.rotation.y = me.face;
    // sitting, the legs keep still
    animate(me.model, dt, me.mount ? 0 : me.speed);
    for (const f of flames) {
      f.scale.set(1, 0.8 + Math.random() * 0.5, 1);
      f.rotation.y += dt * 3;
    }
    glow = Math.max(0, glow - dt);
    drawFlash(dt);
    ring.visible = glow > 0;
    ring.position.set(me.x, groundAt(me.x, me.y) + 0.3 + (1.2 - glow) * 2, me.y);
    ring.scale.setScalar(1 + (1.2 - glow) * 2);
    ring.material.opacity = glow;
    // the village sounds warmer than the woods and fields around it
    music.setMood(Math.hypot(me.x - POI.church[0], me.y - POI.church[1]) < 380 ? 'village' : 'wild');
    worksYard.update(dt);
    vehicles.update(dt);
    ambient.update(dt);
    soundscape.update(dt);
    placeCamera();
    drawHud(now);
    saved += dt;
    if (saved > 5) {
      saved = 0;
      save();
    }
  } else {
    // The fly-over turns at the same speed at every frame rate.
    view.yaw += dt * 0.09;
    placeCamera();
  }
  // also behind the title: without it every level of detail is drawn at once
  houses.update(me.x, me.y);
  homes.update(me.x, me.y);
  village.update(me.x, me.y);
  murk.update(me.x, me.y);
  world.update(dt);
  freezeHidden();
  refreshShadows(now);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ----------------------------------------------------------------- server

// The server everybody plays on; ?server= names another one, for testing.
// A copy on this machine (development, the tools) stays off the public one.
const ADDRESS =
  new URLSearchParams(location.search).get('server') ||
  (['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'wss://realm.world-of-wachenroth.de/ws');
let reachable = false; // whether it answered: the title's button joins it then
let playing = null; // how many play on it, as it said; null if it did not
let server = ''; // where we play online, '' offline
let refused = ''; // why the server sent us away

/**
 * Says what happens with the server on the title screen.
 * @param {string} text
 */
function status(text) {
  document.getElementById('status').textContent = text;
}

/**
 * The hello for the server: the hero as playing, or as saved.
 * @return {!Object}
 */
function greeting() {
  const s = running ? hero() : load();
  const guild = s && s.log.done.includes('schwallclub');
  // the browser's hero goes along: a name new to the server takes it over
  return {
    t: 'hello',
    name: running ? me.name : heroName(),
    guild: guild ? Q.GUILD.name : '',
    level: s ? Math.min(20, s.level) : 1,
    version: 1,
    password: document.getElementById('password').value,
    save: s,
  };
}

/** Title screen: join the server. */
function join() {
  server = ADDRESS;
  refused = '';
  document.getElementById('offline').hidden = true;
  status('Verbinde …');
  net.connect(server, greeting(), onNet, dropped);
}

// The server's build this game was made for (BUILD in server/src/world.rs).
const BUILD = 4;
// How often in a row the server did not let us back in, and the timer of
// the next try.
let tries = 0;
let retry = 0;

/**
 * Tries the server again after the connection was lost: after 2, 4, 8 ...
 * 60 s, a fifth more or less so that not everybody knocks at once.
 * @param {boolean=} now Try at once, e.g. back from sleep.
 */
function rejoin(now = false) {
  clearTimeout(retry);
  if (!server || !running || net.online()) {
    return;
  }
  const wait = now ? 0 : Math.min(60, 2 ** ++tries) * (0.8 + Math.random() * 0.4) * 1000;
  retry = setTimeout(() => net.connect(server, greeting(), onNet, dropped), wait);
}
addEventListener('online', () => rejoin(true));
document.addEventListener('visibilitychange', () => !document.hidden && rejoin(true));

/**
 * The server is newer than this game: loads the page anew for the new game,
 * after a warning. Once in five minutes at most, so a page that stays old
 * (a cache, a server deployed before the game) does not reload for ever.
 */
function renew() {
  const KEY = 'wow-renewed';
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 5 * 60000) {
      hud.log('Der Server ist neuer als dein Spiel. Lade die Seite später neu, wenn etwas fehlt.', 'system');
      return;
    }
    sessionStorage.setItem(KEY, Date.now());
  } catch {
    // nowhere to remember the reload: better none than one after the other
    return;
  }
  hud.warn('Neue Version: das Spiel lädt gleich neu');
  hud.log('Der Server hat eine neue Version. Das Spiel lädt in 10 Sekunden neu, dein Held bleibt gespeichert.', 'system');
  setTimeout(() => {
    save();
    location.reload();
  }, 10000);
}

/**
 * The connection is gone or never came: play on with our own beasts.
 * @param {boolean} was Whether we were online.
 */
function dropped(was) {
  if (!running) {
    status(refused ? `Server: ${refused}` : 'Server nicht erreichbar.');
    document.getElementById('offline').hidden = false;
    return;
  }
  if (was) {
    clearServer();
    mobs.splice(0, mobs.length, ...ownMobs);
    items.splice(0, items.length, ...ownItems);
    ownMobs.forEach(spawn);
    if (me.target && !me.target.poi) {
      select(null);
    }
    if (me.cast && me.cast.item?.id) {
      me.cast = null;
    }
    hud.typing(false);
    hud.warn('Verbindung verloren', true);
    hud.log('Verbindung zum Server verloren. Du spielst offline weiter.', 'system');
  }
  rejoin();
}

/** Takes the server's beasts and things to gather out of the scene. */
function clearServer() {
  for (const o of [...mobs, ...items]) {
    if (o.id) {
      (o.model.root || o.model).removeFromParent();
      o.plate.remove();
    }
  }
}

/**
 * What the server says about the beasts and the things to gather.
 * @param {!Object} msg
 */
function onNet(msg) {
  switch (msg.t) {
    case 'buff':
      takeSpell(msg.spell, msg.name);
      break;
    case 'welcome':
      welcome(msg);
      return;
    case 'mobs':
      for (const [id, x, y, face, speed, hp, state, tag] of msg.list) {
        const m = mobById(id);
        if (m) {
          moved(m, x, y, face, speed, hp, state, tag);
        }
      }
      // out of the server's sight: hidden till it tells of them again
      for (const id of msg.out || []) {
        const m = mobById(id);
        if (m) {
          m.out = true;
          m.model.root.visible = false;
          if (me.target === m) {
            select(null);
          }
        }
      }
      return;
    case 'spawn':
      netMob(msg.mob);
      return;
    case 'mobcast': {
      const m = mobById(msg.mob);
      if (m) {
        howl(m, msg.time);
      }
      return;
    }
    case 'mobhit':
      mobHit(msg);
      return;
    case 'bite':
      bite(msg);
      return;
    case 'kill':
      kill(msg);
      return;
    case 'item': {
      const it = items.find(i => i.id === msg.id);
      if (it) {
        it.away = msg.away ? Infinity : 0;
        // a herb grows again where the server says
        if (msg.x !== undefined) {
          [it.x, it.y] = [msg.x, msg.y];
          it.model.position.set(it.x, groundAt(it.x, it.y), it.y);
        }
      }
      return;
    }
    case 'gathered': {
      const it = items.find(i => i.id === msg.item);
      if (it) {
        collect(it);
      }
      return;
    }
    case 'error':
      refused = msg.text;
      hud.log(`Server: ${msg.text}`, 'system');
      return;
  }
}

const mobById = id => mobs.find(m => m.id === id);

/**
 * In on the server: its beasts and things to gather instead of our own.
 * @param {!Object} msg
 */
function welcome(msg) {
  tries = 0;
  if (msg.build > BUILD) {
    renew();
  }
  clearServer();
  for (const m of ownMobs) {
    m.model.root.visible = false;
    hud.place(m.plate, null);
  }
  mobs.length = 0;
  msg.mobs.forEach(netMob);
  const sword = ownItems.filter(it => it.what === 'sword');
  for (const it of ownItems) {
    if (it.what !== 'sword') {
      it.model.visible = false;
      hud.place(it.plate, null);
    }
  }
  items.splice(0, items.length, ...sword, ...msg.items.map(netItem));
  if (me.target && !me.target.poi) {
    select(null);
  }
  me.cast = null;
  status(`Verbunden: ${net.count()} Spieler`);
  // the quests under way that call beasts: the server brings them; and what
  // the hero wears, for the others to see
  setTimeout(phase);
  setTimeout(look);
  if (!running) {
    // the server keeps the hero (null: a new one); an older server keeps none
    if ('hero' in msg) {
      start(!msg.hero, msg.hero);
    } else {
      start(false);
    }
  } else {
    // back after a drop: what was played meanwhile counts
    save();
  }
  hud.log(`Verbunden mit dem Server: ${net.count()} Spieler online.`, 'system');
  if (msg.motd) {
    hud.log(msg.motd, 'system');
  }
}

/**
 * A beast of the server, new or back from the dead.
 * @param {!Object} o Mob object.
 */
function netMob(o) {
  let m = mobById(o.id);
  if (!m) {
    m = beast(o.kind);
    m.id = o.id;
    mobs.push(m);
  }
  if (me.target === m) {
    select(null);
  }
  const dead = o.state === 'dead';
  Object.assign(m, beastStats(o.kind, o.level), {level: o.level, maxHp: o.maxHp, hp: o.hp, state: o.state, tag: o.tag});
  Object.assign(m, {x: o.x, y: o.y, face: o.face, speed: 0, dead, deadFor: dead ? 10 : 0, snaps: []});
  m.model.fallen = dead ? 1 : 0;
  net.track(m, o.x, o.y, o.face, 0);
  label(m);
}

/**
 * A server beast's tick: where it is, its health, state and tag.
 * @param {!Object} m
 * @param {number} x
 * @param {number} y
 * @param {number} face
 * @param {number} speed
 * @param {number} hp
 * @param {string} state
 * @param {number} tag
 */
function moved(m, x, y, face, speed, hp, state, tag) {
  m.out = false;
  net.track(m, x, y, face, speed);
  const dead = state === 'dead';
  if (dead !== m.dead) {
    m.deadFor = 0;
    m.model.fallen = 0;
  }
  if (state === 'fight' && m.state !== 'fight' && !dead) {
    sfx.play(`${voiceOf(m.kind)}-aggro`, x, y);
  }
  Object.assign(m, {hp, state, tag, dead});
  if (!dead) {
    m.loot = null;
  }
}

/**
 * A thing to gather of the server.
 * @param {!Object} o Item object.
 * @return {!Object}
 */
function netItem(o) {
  const it = makeItem(o.what, o.x, o.y);
  it.id = o.id;
  it.away = o.away ? Infinity : 0;
  return it;
}

/**
 * The server took a hit: the number shows for the hero's own.
 * @param {!Object} msg
 */
function mobHit(msg) {
  const m = mobById(msg.mob);
  if (!m) {
    return;
  }
  m.hp = msg.hp;
  if (msg.by !== net.id()) {
    // somebody else's blow; the hero's own sounded when swung
    sfx.play(msg.crit ? 'crit' : 'hit', m.x, m.y);
  }
  const at = msg.by === net.id() && screenAt(m.x, m.y, m.model.height);
  if (at) {
    hud.float(at[0], at[1], msg.crit ? `${msg.dmg}!` : `${msg.dmg}`, msg.crit || m.blow ? 'crit' : 'hit');
  }
}

/**
 * A server beast bites: the hero, or somebody else.
 * @param {!Object} msg
 */
function bite(msg) {
  const m = mobById(msg.mob);
  if (!m) {
    return;
  }
  if (msg.target === net.id() && !me.dead) {
    msg.spell ? spellHit(m, msg.dmg, msg.spell) : hitMe(m, msg.dmg);
  } else {
    strike(m.model);
    sfx.play(`${voiceOf(m.kind)}-bite`, m.x, m.y);
  }
}

/**
 * A server beast dies: experience and quest credit for who tagged it.
 * @param {!Object} msg
 */
function kill(msg) {
  const m = mobById(msg.mob);
  if (!m) {
    return;
  }
  if (!m.dead) {
    m.deadFor = 0;
    m.model.fallen = 0;
  }
  if (msg.by === net.id() || (msg.with || []).includes(net.id())) {
    die(m);
    return;
  }
  if (!m.dead) {
    sfx.play(`${voiceOf(m.kind)}-die`, m.x, m.y);
  }
  Object.assign(m, {dead: true, state: 'dead', hp: 0});
  if (me.target === m) {
    me.auto = false;
  }
}

// ------------------------------------------------------------------ start

/** @return {string} The name typed on the title screen. */
const heroName = () => document.getElementById('name').value.trim().slice(0, 16);

/**
 * A title button that only works once the hero has a name: without one the
 * browser points at the empty field.
 * @param {function()} go
 * @return {function()}
 */
const named = go => () => {
  const input = document.getElementById('name');
  input.value = input.value.trim();
  if (input.reportValidity()) {
    go();
  }
};

/**
 * Leaves the title screen and puts the hero into the world.
 * @param {boolean} fresh Start over instead of loading the saved hero.
 */
function start(fresh, kept = null) {
  const s = kept || (!fresh && load());
  me.name = heroName();
  if (s) {
    Object.assign(me, {level: s.level, xp: s.xp, x: s.x, y: s.y});
    // quests that are no more drop out of an old save
    log = Q.cleanLog(s.log);
    bag = L.bagFrom(s.bag);
    copper = Number.isInteger(s.copper) && s.copper > 0 ? s.copper : 0;
    // a hero from before gear came wears the old axe
    gear = s.gear ? L.gearFrom(s.gear) : {weapon: 'axt'};
    spells = SP.spellsFrom(s.spells);
    bar = SP.barFrom(s.bar, spells, id => id in L.ITEMS);
    tips = {off: !!s.tips?.off, seen: Array.isArray(s.tips?.seen) ? s.tips.seen.filter(id => id in TIPS) : []};
    // the sword was a quest's reward before it was a thing to carry
    if (log.done.includes('schwert') && gear.weapon !== 'schwert' && !L.count(bag, 'schwert')) {
      gear.weapon = 'schwert';
    }
  } else {
    log = Q.newLog();
    bag = L.newBag();
    copper = 0;
    gear = {weapon: 'axt'};
    spells = ['bolt'];
    bar = SP.defaultBar(spells);
    tips = {off: false, seen: []};
  }
  if (!s || !Number.isFinite(me.x) || !Number.isFinite(me.y)) {
    const flo = npcs.find(n => n.id === 'flo');
    [me.x, me.y] = world.freeSpot(flo.x + 6, flo.y + 4, 0.7);
    me.face = Math.atan2(flo.x - me.x, flo.y - me.y);
  }
  view.yaw = me.face;
  if (!running) {
    view.dist = 11;
    view.pitch = 0.35;
  }
  me.heading = me.face;
  fitPools();
  me.hp = me.maxHp;
  me.mana = me.maxMana;
  document.getElementById('title').hidden = true;
  document.getElementById('hud').hidden = false;
  running = true;
  refresh();
  save();
  music.start();
  hud.volumePanel(volume.slider, volume.set);
  hud.banner('Wachenroth', 'Steigerwald');
  hud.log(`Willkommen in Wachenroth, ${me.name}!`, 'system');
  if (!s) {
    hud.log(`Flo hat Arbeit für dich: Rechtsklick auf ihn oder ${binds.label(binds.code('interact'))} drücken.`, 'quest');
  }
  setTimeout(() => tip('start'), 3000);
}

const saveGame = load();
if (saveGame) {
  document.getElementById('name').value = saveGame.name;
  document.getElementById('fresh').hidden = false;
}

/**
 * Names the title's button after what it does, join the server or play
 * alone, and says how many play on the server.
 */
function nameButton() {
  document.getElementById('play').textContent = `${reachable ? 'Beitreten' : 'Lokal spielen'}${saveGame ? ` (Stufe ${saveGame.level})` : ''}`;
  document.getElementById('chatKey').hidden = !reachable;
  document.getElementById('password').hidden = !reachable;
  document.getElementById('passwordHint').hidden = !reachable;
  document.getElementById('online').textContent = playing === null ? '' : playing ? `${playing} Spieler online` : 'Gerade ist niemand online';
}
nameButton();

/** Asks the server whether it is there and how many play on it. */
function ask() {
  if (running) {
    clearInterval(asking);
    return;
  }
  net.reach(ADDRESS, info => {
    reachable = true;
    playing = info ? info.players : null;
    nameButton();
  });
}
// again every quarter of a minute while the title shows, so the number is fresh
const asking = ADDRESS ? setInterval(ask, 15000) : 0;
if (ADDRESS) {
  ask();
}
document.getElementById('play').onclick = named(() => (reachable ? join() : start(false)));
document.getElementById('fresh').onclick = named(() => {
  if (!reachable) {
    start(true);
    return;
  }
  // joining starts the saved hero: forget them first
  try {
    localStorage.removeItem(SAVE);
  } catch {
    // private window: nothing was saved
  }
  join();
});
document.getElementById('offline').onclick = named(() => {
  server = '';
  net.close();
  start(false);
});
document.getElementById('loading').hidden = true;
document.getElementById('menu').hidden = false;
// the blurred picture gives way to the real fly-over
const backdrop = document.getElementById('backdrop');
backdrop.classList.add('gone');
backdrop.addEventListener('transitionend', () => backdrop.remove());
// a slow fly-over behind the title screen
me.x = POI.church[0];
me.y = POI.church[1];
view.dist = 160;
view.pitch = 0.45;
placeCamera();
requestAnimationFrame(frame);

// for testing from the console
window.wow = {renderer, scene, camera, me, mobs, npcs, items, critters, view, get log() {
  return log;
}, get bag() {
  return bag;
}, get copper() {
  return copper;
}, set copper(v) {
  copper = v;
}, get gear() {
  return gear;
}, get spells() {
  return spells;
}, get bar() {
  return bar;
}, start, Q, gainXp, net, DENS, ITEM_DENS, inDen, moveRunners};

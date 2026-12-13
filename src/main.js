/**
 * @fileoverview World of Wachenroth: the scene, the hero, the villagers, the
 * beasts, fighting, quests and the game loop.
 */

import * as THREE from 'three';
import {dress, makeCritter, makeOrc, makeVillager, shimmer} from './actors.js';
import * as ambient from './ambient.js';
import * as binds from './binds.js';
import {bindControls} from './controls.js';
import {gatherable} from './data/gatherables.js';
import {CRITTER_DENS, DENS, ITEM_DENS} from './data/spawns.js';
import {TIPS} from './data/tips.js';
import {FURY, advanceBeast, pickDenSpot, spawnBeast} from './game/beasts.js';
import {HEAVY, distance, nearestTarget, revive} from './game/combat.js';
import {advanceCritter} from './game/critters.js';
import {nearestInteraction} from './game/interaction.js';
import {dismountPlayer, mountPlayer, movePlayer} from './game/movement.js';
import {heroSave, readLocalHero, restorePlayer, writeLocalHero} from './game/persistence.js';
import {createPlayer} from './game/player.js';
import {awardExperience} from './game/progression.js';
import {isGatherableVisible, wantsItem} from './game/gathering.js';
import {advanceRunner} from './game/runners.js';
import * as homes from './buildings/landmark-homes.js';
import * as houses from './buildings/houses.js';
import * as murk from './buildings/landmark-murk.js';
import * as music from './audio/music.js';
import * as sfx from './audio/sfx.js';
import * as soundscape from './audio/soundscape.js';
import * as volume from './audio/volume.js';
import * as worksYard from './buildings/works-yard.js';
import * as village from './buildings/landmark-village.js';
import * as vehicles from './vehicles/vehicles.js';
import * as hud from './hud.js';
import * as L from './loot.js';
import * as SP from './spells.js';
import {createCombat, playAggro} from './interactions/combat.js';
import {createConversation} from './interactions/conversation.js';
import {createGathering} from './interactions/gathering.js';
import {createGuild} from './interactions/guild.js';
import {createInventory} from './interactions/inventory.js';
import {createLootWindow} from './interactions/loot.js';
import {createShortcuts} from './interactions/shortcuts.js';
import {createGameHandler} from './multiplayer/messages.js';
import {createSession} from './multiplayer/session.js';
import {createServerWorld} from './multiplayer/world.js';
import * as net from './net.js';
import {SPOTS, banner, brazier, build as buildProps, show as showProp, standAt as groundAt} from './props/props.js';
import * as Q from './quests.js';
import {beastModel} from './rendering/beast-models.js';
import {createCamera} from './rendering/camera.js';
import {drawBeast, drawGroundActor, drawHero, drawVillagers, updateVisibility} from './rendering/characters.js';
import {createEffects} from './rendering/effects.js';
import {drawRunner, itemModel, updateItemModel} from './rendering/gatherable-models.js';
import {drawPlayerHud, drawWorldHud} from './rendering/hud-update.js';
import {createLighting} from './rendering/lighting.js';
import {createFrameClock} from './rendering/timing.js';
import {heroName, showTitle} from './title.js';
import * as trees from './trees/trees.js';
import * as world from './world.js';

const {POI} = world;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ scene

const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
const frameTime = createFrameClock({
  renderScale: hud.renderScale,
  deviceRatio: () => devicePixelRatio,
  setPixelRatio: ratio => renderer.setPixelRatio(ratio),
});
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
const {camera, view, follow, screenAt, pick} = createCamera();
const lighting = createLighting(scene, renderer, camera);
// Once a second keeps the sun's movement small without making shadows shimmer.
setInterval(lighting.updateDaylight, 1000);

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

const me = createPlayer();
me.model = makeOrc();
scene.add(me.model.root);

/** Tells the server what the hero wears. */
function look(gear = equippedIds()) {
  net.send({t: 'look', gear});
}

const equippedIds = () => L.SLOTS.map(([slot]) => me.gear[slot]).filter(Boolean);
let worn = '';
/** Shows on the hero what they wear, here and to the others. */
function showGear() {
  const ids = equippedIds();
  if (ids.join() === worn) {
    return;
  }
  worn = ids.join();
  dress(me.model, ids);
  look(ids);
}

// ------------------------------------------------------------ villagers

const flames = [];
// Around a quest giver: where their banner and brazier may stand.
const BESIDE = [
  [2.5, 1],
  [-2.5, -1.5],
  [1, 2.5],
  [-1.5, 2.5],
  [2.5, -1.5],
  [-2.5, 1],
  [1, -2.5],
  [-1, -2.5],
];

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

// Critters, gathering spots and the spawn exporter use the same map.
const inDen = den => pickDenSpot(den, world);

function spawn(m) {
  spawnBeast(m, world);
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

const SPIRITS = DENS.find(d => d.kind === 'geist');
// The quests that have beasts of their own (a den's `quest`).
const PHASED = DENS.filter(d => d.quest).map(d => d.quest);

/** Tells the server which of those quests are under way. */
function phase() {
  net.send({t: 'phase', quests: PHASED.filter(id => id in me.log.active)});
}

/**
 * A new beast in the scene, with its name plate, not yet placed.
 * @param {string} kind
 * @return {!Object}
 */
function beast(kind) {
  const model = beastModel(kind);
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

// ------------------------------------------------------- critters

const critters = [];
for (const den of CRITTER_DENS) {
  for (let i = 0; i < den.n; i++) {
    const [x, y] = inDen(den);
    const model = makeCritter(den.kind);
    scene.add(model.root);
    critters.push({den, model, x, y, tx: x, ty: y, face: Math.random() * TAU, wait: Math.random() * 5, flee: 0, speed: 0});
  }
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
    if (!updateVisibility(c, d, camera)) {
      continue;
    }
    advanceCritter(c, me, dt, d);
    drawGroundActor(c, dt, c.speed);
  }
}

// ------------------------------------------------------- things to gather

// Even in multiplayer, each client moves its own hens and sow.
function moveRunners(dt) {
  for (const item of items) {
    if (!item.runner) {
      continue;
    }
    const result = advanceRunner(item, me, dt, world.blocked);
    if (result === 'inactive') {
      continue;
    }
    if (result === 'escaped') {
      hud.warn('Entwischt!', true);
    }
    drawRunner(item, dt);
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
  const {name, runner} = gatherable(what);
  const item = {what, x, y, model, away: 0, name, runner};
  if (runner) {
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
const wanted = what => wantsItem(me.log, what);

// ----------------------------------------------------------------- camera

function placeCamera() {
  const head = follow(me, running);
  lighting.followCamera(head, view.yaw);
}

// ------------------------------------------------------------------ input

/** Num Lock or mouse button 4: the hero runs on by himself. */
function toggleAutorun() {
  if (running && !me.dead) {
    me.autorun = !me.autorun;
  }
}

const guild = createGuild(me);
const shortcuts = createShortcuts(me, {useSkill, castSpell: id => combat.castSpell(id), save});
const inventory = createInventory(me, {shortcuts, save, showGear, showQuestProgress, tip});
const {bagFull, redrawBag, tradeWindow} = inventory;

const actions = {
  click,
  running: () => running,
  useBar,
  autorun: toggleAutorun,
  stopAutorun() {
    me.autorun = false;
  },
  walk() {
    me.walk = !me.walk;
    hud.warn(me.walk ? 'Gehen' : 'Laufen');
  },
  target: targetNearest,
  interact: interactNearest,
  character: inventory.character,
  spellbook: shortcuts.spellbook,
  guild: guild.roster,
  map: hud.bigMap,
  quests: questLog,
  bag: inventory.toggleBag,
  who: showPlayers,
  openChat() {
    if (!net.online()) {
      return false;
    }
    hud.typing(true);
    return true;
  },
  escape() {
    if (hud.dismiss()) {
      return;
    }
    if (me.target) {
      select(null);
    } else {
      hud.settings();
    }
  },
};

const readMovement = bindControls(window, renderer.domElement, view, actions);
hud.onMenuClick(action => running && actions[action]());

function showPlayers() {
  if (!net.online()) {
    hud.who(null);
    return;
  }
  hud.who(
    [me, ...net.players.values()].map(p => ({
      name: p.name,
      level: p.level,
      guild: p === me ? guild.name() : p.guild,
    })),
  );
}

// a click on the action bar does what its key does
hud.onBarClick(i => running && useBar(i));
hud.onDropped((what, where) => running && inventory.drop(what, where));

function useBar(i) {
  const slot = me.bar[i];
  if (!slot) {
    return;
  }
  const [kind, id] = slot;
  if (kind === 'item') {
    inventory.useItem(id);
  } else {
    shortcuts.useAbility(kind, id);
  }
}

/**
 * One of the hero's own moves.
 * @param {string} id
 */
function useSkill(id) {
  switch (id) {
    case 'attack':
      combat.attack();
      break;
    case 'heavy':
      combat.heavyBlow();
      break;
    case 'heim':
      homeStone();
      break;
    default:
      combat.bandage();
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
 * Select or interact with the object under the pointer.
 * @param {number} x
 * @param {number} y
 * @param {boolean} right Right click acts at once: attack, talk, gather.
 */
function click(x, y, right) {
  const owner = pick(x, y, [
    ...npcs,
    ...net.players.values(),
    ...mobs.filter(m => !m.dead || m.loot),
    ...items.filter(i => !i.away && wanted(i.what)),
  ]);
  if (!owner) {
    if (!right) {
      select(null);
    }
    return;
  }
  if (owner.what) {
    gathering.start(owner);
    return;
  }
  if (owner.player) {
    select(owner);
    return;
  }
  if (owner.dead) {
    lootWindow.open(owner);
    return;
  }
  select(owner);
  if (owner.poi) {
    conversation.talk(owner);
  } else if (right) {
    combat.attack();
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
    const attackKey = shortcuts.actionKey('skill', 'attack');
    const bolt = shortcuts.actionKey('spell', 'bolt');
    const heavy = shortcuts.actionKey('skill', 'heavy');
    const bandage = shortcuts.actionKey('skill', 'bandage');
    hud.log(
      [
        `Kampf: Rechtsklick auf den Gegner${attackKey ? ' oder ' + attackKey : ''}, dann läuft dein Held hin und schlägt von selbst zu.`,
        bolt && `${bolt}: Blitzschlag aus der Ferne.`,
        heavy && `${heavy}: Wuchtschlag, wenn du ${HEAVY.rage} Wut hast.`,
        bandage && `${bandage}: Verband.`,
      ]
        .filter(Boolean)
        .join(' '),
      'quest',
    );
  }
}
// whether this session has heard how fighting works
let taught = false;

/** Targets the nearest living beast in front, as Tab does. */
function targetNearest() {
  const best = nearestTarget(me, mobs, view.yaw);
  if (best) {
    select(best);
  }
}

const distTo = o => distance(me, o);

/**
 * Experience, and maybe a new level.
 * @param {number} n
 */
function gainXp(n) {
  if (!n) {
    return;
  }
  showExperience(n);
  awardExperience(me, n, onLevelUp);
  save();
}

function showExperience(n) {
  const at = screenAt(me.x, me.y, 3);
  if (at) {
    hud.float(at[0], at[1] - 30, `+${n} EP`, 'xp');
  }
}

function onLevelUp(level) {
  net.send({t: 'level', level});
  sfx.play('levelup');
  if (level === 3) {
    tip('spells');
  }
  if (level === 10) {
    tip('group');
  }
  hud.banner(`Stufe ${level}`, 'Du bist stärker geworden!');
  guild.celebrateLevel();
  hud.log(`Glückwunsch, du hast Stufe ${level} erreicht!`, 'quest');
  effects.levelUp();
}

document.querySelector('#dead button').onclick = () => {
  // back at the churchyard, a bit shaky
  [me.x, me.y] = world.freeSpot(...POI.cemetery, 0.7);
  revive(me);
  me.model.fallen = 0;
  hud.dead(false);
  hud.log('Du erwachst am Friedhof.', 'system');
};

// ----------------------------------------------------------------- quests

// One action can advance several quests. Redraw the tracker once for all of them.
function showQuestProgress(quests) {
  if (!quests.length) {
    return;
  }
  for (const q of quests) {
    const n = Q.done(me.log, q);
    hud.warn(`${q.goal.label}: ${n}/${q.goal.n}`);
    if (n >= q.goal.n) {
      hud.log(`${q.title} abgeschlossen. Zurück zu ${Q.NPCS.find(p => p.id === q.ender).name}!`, 'quest');
    }
  }
  refreshQuests();
}

const interactionActions = {bagFull, showQuestProgress, redrawBag, save};
const gathering = createGathering(me, {
  ...interactionActions,
  dismount,
  tip,
  relocate(item) {
    [item.x, item.y] = inDen(item.den);
    item.model.position.set(item.x, groundAt(item.x, item.y), item.y);
  },
});
const lootWindow = createLootWindow(me, {...interactionActions, dismount, tip});
const conversation = createConversation(me, tradeWindow, {
  ...interactionActions,
  dismount,
  phase,
  refreshQuests,
  showExperience,
  onLevelUp,
  celebrateQuest: guild.celebrateQuest,
});

hud.onTipsBack(() => {
  me.tips = {off: false, seen: []};
  save();
});

/**
 * Shows a tip once, unless the player turned them off.
 * @param {string} id
 */
function tip(id) {
  if (me.tips.off || me.tips.seen.includes(id)) {
    return;
  }
  me.tips.seen.push(id);
  hud.tip(TIPS[id], () => {
    me.tips.off = true;
    hud.log('Keine Tipps mehr. In den Einstellungen (Esc) kannst du sie wieder einschalten.', 'system');
    save();
  });
  save();
}

// The maypole on the square is gone, stolen, until the hero has brought it
// home: till then only its foot is left.
const [poleX, poleY] = SPOTS.maypole[0];
const poleFoot = new THREE.Mesh(
  new THREE.CylinderGeometry(0.34, 0.6, 0.7, 8),
  new THREE.MeshLambertMaterial({color: '#b8a888', flatShading: true}),
);
poleFoot.position.set(poleX, groundAt(poleX, poleY) + 0.35, poleY);
poleFoot.name = 'poleFoot';
poleFoot.castShadow = true;
poleFoot.visible = false;
scene.add(poleFoot);

/** Redraws the quest tracker, and the square with or without its maypole. */
function refreshQuests() {
  const active = underWay();
  hud.tracker(active);
  questLog(active, true);
  const home = me.log.done.includes('maibaum');
  showProp('maypole', home);
  poleFoot.visible = !home;
}

/**
 * The quests under way, as the tracker and the quest log show them.
 * @return {!Array<!Object>}
 */
function underWay() {
  return Object.keys(me.log.active).map(id => {
    const q = Q.quest(id);
    const ready = Q.isReady(me.log, q);
    const end = Q.NPCS.find(n => n.id === q.ender).name;
    return {
      title: q.title,
      text: q.text,
      xp: q.xp,
      ready,
      line: ready ? `Zurück zu ${end}` : q.goal.kind === 'talk' ? q.task : `${q.goal.label}: ${Q.done(me.log, q)}/${q.goal.n}`,
    };
  });
}

/**
 * Toggles the quest log or refreshes an already open log.
 * @param {!Array<!Object>=} active
 * @param {boolean=} redraw
 */
function questLog(active = underWay(), redraw = false) {
  hud.questLog(
    active,
    me.log.done.map(id => Q.quest(id).title),
    redraw,
  );
}

/** F: dismount or interact with the closest available target. */
function interactNearest() {
  if (me.mount) {
    dismount();
    return;
  }
  const rides = vehicles.VEHICLES.filter(vehicles.canRide);
  const near = nearestInteraction(me, {npcs, items, mobs, rides});
  if (!near) {
    hud.warn('Niemand in der Nähe', true);
    return;
  }
  const {action, target} = near;
  if (action === 'mount') {
    mount(target);
  } else if (action === 'loot') {
    lootWindow.open(target);
  } else if (action === 'gather') {
    gathering.start(target);
  } else if (action === 'talk') {
    select(target);
    conversation.talk(target);
  }
}

function mount(v) {
  if (mountPlayer(me, v, vehicles)) {
    me.model.act = 'sit';
    hud.log('Aufgesessen. F: absteigen.', 'system');
  }
}

function dismount() {
  if (dismountPlayer(me, vehicles, world)) {
    me.model.act = '';
  }
}

/** Keeps the hero in the browser, and on the server while online. */
function save() {
  const hero = heroSave(me);
  net.send({t: 'save', hero});
  writeLocalHero(hero);
}

// ------------------------------------------------------------------- loop

let running = false;
const effects = createEffects(scene, FURY.howlR);
const combat = createCombat(me, mobs, {
  select,
  targetNearest,
  dismount,
  screenAt,
  effects,
  tip,
  gainXp,
  showQuestProgress,
  goHome,
  finishGathering: gathering.finish,
});

function moveHero(dt) {
  if (movePlayer(me, readMovement(), view, world, dt) === 'blocked') {
    hud.warn('Kein Weg zum Ziel', true);
  }
}

const beastEvents = {
  spawn,
  howl: combat.events.howl,
  spellHit: combat.events.spellHit,
  bite: combat.events.hitMe,
  deselect(m) {
    if (me.target === m) {
      select(null);
    }
  },
  aggro(m) {
    playAggro(m, m.x, m.y);
    hud.log(`${m.name} greift dich an!`, 'combat');
  },
};

function moveBeasts(dt) {
  for (const m of mobs) {
    const d = advanceBeast(m, me, dt, beastEvents);
    if (m.asleep) {
      m.model.root.visible = false;
      continue;
    }
    drawBeast(m, d, camera, dt);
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
    }
    drawBeast(m, distTo(m), camera, dt);
  }
}

let saved = 0;

function frame(now) {
  const dt = frameTime(now, hud.fpsCap(), running);
  if (dt === null) {
    requestAnimationFrame(frame);
    return;
  }
  shimmer(now / 1000);
  if (running) {
    moveHero(dt);
    combat.update(dt);
    if (net.online()) {
      followBeasts(dt);
    } else {
      moveBeasts(dt);
    }
    net.update(dt, me, camera);
    moveCritters(dt);
    moveRunners(dt);
    // Zul'mok's brew shows the ghosts: where they are, the world turns violet
    document.body.classList.toggle('spirit', 'gebraeu' in me.log.active && Math.hypot(me.x - SPIRITS.x, me.y - SPIRITS.y) < 70);
    guild.update(dt);
    for (const it of items) {
      it.away = Math.max(0, it.away - dt);
      updateItemModel(it, isGatherableVisible(me.log, it), now);
    }
    drawVillagers(npcs, me, camera, dt);
    conversation.closeIfDistant();
    tradeWindow.closeIfDistant();
    lootWindow.closeIfDistant();
    drawHero(me, dt);
    effects.update(dt, me, mobs, flames);
    // the village sounds warmer than the woods and fields around it
    music.setMood(Math.hypot(me.x - POI.church[0], me.y - POI.church[1]) < 380 ? 'village' : 'wild');
    worksYard.update(dt);
    vehicles.update(dt, me);
    ambient.update(dt, {me, npcs, camera, renderer});
    soundscape.update(dt, {me, view, mobs, critters});
    placeCamera();
    drawPlayerHud(hud, me, guild.name());
    drawWorldHud(hud, me, screenAt, {npcs, mobs, items, players: net.players.values(), playerId: net.id()});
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
  world.update(dt, camera);
  freezeHidden();
  lighting.refreshShadows(now);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ----------------------------------------------------------------- server

const sharedWorld = createServerWorld(mobs, items, {
  beast,
  spawn,
  label,
  makeItem,
  groundAt,
  place: hud.place,
  track: net.track,
  deselect: beastEvents.deselect,
  aggro: playAggro,
});

const handleGameMessage = createGameHandler(sharedWorld, me, {...combat.events, collect: gathering.collect});

// ------------------------------------------------------------------ start

const session = createSession(me, sharedWorld, {
  scene,
  running: () => running,
  heroName,
  start,
  select,
  save,
  phase,
  look,
  handleGameMessage,
  cancelCombat: combat.cancelPending,
});

const enterGame = showTitle(session, start);

/**
 * Leaves the title screen and puts the hero into the world.
 * @param {boolean} fresh Start over instead of loading the saved hero.
 */
function start(fresh, kept = null) {
  const saved = kept ?? (fresh ? null : readLocalHero());
  restorePlayer(me, saved, heroName(), {npcs, freeSpot: world.freeSpot});
  view.yaw = me.face;
  if (!running) {
    view.dist = 11;
    view.pitch = 0.35;
  }
  showGear();
  enterGame();
  running = true;
  refreshQuests();
  save();
  music.start();
  hud.volumePanel(volume.slider, volume.set);
  hud.banner('Wachenroth', 'Steigerwald');
  hud.log(`Willkommen in Wachenroth, ${me.name}!`, 'system');
  if (!saved) {
    hud.log(`Flo hat Arbeit für dich: Rechtsklick auf ihn oder ${binds.label(binds.code('interact'))} drücken.`, 'quest');
  }
  setTimeout(() => tip('start'), 3000);
}

// a slow fly-over behind the title screen
me.x = POI.church[0];
me.y = POI.church[1];
view.dist = 160;
view.pitch = 0.45;
placeCamera();
requestAnimationFrame(frame);

// for testing from the console
window.wow = {
  renderer,
  scene,
  camera,
  me,
  mobs,
  npcs,
  items,
  critters,
  view,
  get log() {
    return me.log;
  },
  get bag() {
    return me.bag;
  },
  get copper() {
    return me.copper;
  },
  set copper(v) {
    me.copper = v;
  },
  get gear() {
    return me.gear;
  },
  get spells() {
    return me.spells;
  },
  get bar() {
    return me.bar;
  },
  start,
  Q,
  gainXp,
  net,
  DENS,
  ITEM_DENS,
  inDen,
  moveRunners,
};

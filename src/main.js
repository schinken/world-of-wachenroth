/**
 * @fileoverview World of Wachenroth: the scene, the hero, the villagers, the
 * beasts, fighting, quests and the game loop.
 */

import {dress, makeOrc, shimmer} from './actors.js';
import * as binds from './binds.js';
import {bindControls} from './controls.js';
import {DENS, ITEM_DENS} from './data/spawns.js';
import {TIPS} from './data/tips.js';
import {FURY} from './game/beasts.js';
import {createEntityUpdates} from './entity-update.js';
import {dismountPlayer, mountPlayer, movePlayer} from './game/movement.js';
import {heroSave, restorePlayer} from './game/persistence.js';
import {readLocalHero, writeLocalHero} from './local-hero.js';
import {createPlayer} from './game/player.js';
import * as music from './audio/music.js';
import * as soundscape from './audio/soundscape.js';
import * as volume from './audio/volume.js';
import * as vehicles from './vehicles/vehicles.js';
import * as hud from './hud.js';
import * as L from './loot.js';
import {createCombat, playAggro, respawn} from './interactions/combat.js';
import {createConversation} from './interactions/conversation.js';
import {createGathering} from './interactions/gathering.js';
import {createGuild} from './interactions/guild.js';
import {createHomeTravel} from './interactions/home.js';
import {createInventory} from './interactions/inventory.js';
import {createLootWindow} from './interactions/loot.js';
import {createProgression} from './interactions/progression.js';
import {createQuestDisplay} from './interactions/quest-display.js';
import {createShortcuts} from './interactions/shortcuts.js';
import {createTargeting} from './interactions/targeting.js';
import {createGameHandler} from './multiplayer/messages.js';
import {createSession} from './multiplayer/session.js';
import {createServerWorld} from './multiplayer/world.js';
import * as net from './net.js';
import {standAt as groundAt} from './props/props.js';
import * as Q from './quests.js';
import {createEntities, inDen, label, spawn} from './rendering/entities.js';
import {createScene} from './rendering/scene.js';
import {drawHero, drawVillagers} from './rendering/characters.js';
import {createEffects} from './rendering/effects.js';
import {drawPlayerHud, drawWorldHud} from './rendering/hud-update.js';
import {heroName, showTitle} from './title.js';
import * as world from './world.js';

const {POI} = world;

const {scene, renderer, frameTime, camera, view, screenAt, pick, placeCamera, animateScenery, renderWorld} = await createScene(
  hud.renderScale,
);

// ------------------------------------------------------------------- hero

const me = createPlayer();
me.model = makeOrc();
scene.add(me.model.root);
const {npcs, flames, mobs, critters, items, beast, makeItem} = createEntities(scene);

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

// ----------------------------------------------------------------- beasts

// The quests that have beasts of their own (a den's `quest`).
const PHASED = DENS.filter(d => d.quest).map(d => d.quest);

/** Tells the server which of those quests are under way. */
function phase() {
  net.send({t: 'phase', quests: PHASED.filter(id => id in me.log.active)});
}

// ------------------------------------------------------------------ input

/** Num Lock or mouse button 4: the hero runs on by himself. */
function toggleAutorun() {
  if (running && !me.dead) {
    me.autorun = !me.autorun;
  }
}

const {showQuestProgress, refreshQuests, questLog, updateSpiritTint} = createQuestDisplay(me, scene);
const guild = createGuild(me);
const effects = createEffects(scene, FURY.howlR);
const {gainXp, showExperience, onLevelUp} = createProgression(me, {screenAt, tip, save, guild, effects});
const shortcuts = createShortcuts(me, {
  skills: {
    attack: () => combat.attack(),
    heavy: () => combat.heavyBlow(),
    bandage: () => combat.bandage(),
    heim: () => home.start(),
  },
  castSpell: id => combat.castSpell(id),
  useItem: id => inventory.useItem(id),
  save,
});
const inventory = createInventory(me, {shortcuts, save, showGear, showQuestProgress, tip});
const {bagFull, redrawBag, tradeWindow} = inventory;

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

const {click, select, targetNearest, interactNearest} = createTargeting(
  me,
  {npcs, mobs, items, players: net.players, view, pick},
  {
    actionKey: shortcuts.actionKey,
    attack: () => combat.attack(),
    gather: gathering.start,
    loot: lootWindow.open,
    talk: conversation.talk,
    mount,
    dismount,
  },
);

const home = createHomeTravel(me, npcs, {dismount, select, freeSpot: world.freeSpot});

const actions = {
  click,
  running: () => running,
  useBar: shortcuts.useBar,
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
  who: () => showPlayers(false),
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

function refreshPlayers() {
  if (hud.isOpen('who')) showPlayers(true);
}

function showPlayers(redraw) {
  if (!net.online()) {
    hud.who(null, redraw);
    return;
  }
  hud.who(
    [me, ...net.players.values()].map(p => ({
      name: p.name,
      level: p.level,
      guild: p === me ? guild.name() : p.guild,
    })),
    redraw,
  );
}

// a click on the action bar does what its key does
hud.onBarClick(i => running && shortcuts.useBar(i));
hud.onDropped((what, where) => running && inventory.drop(what, where));

hud.onRespawn(() => respawn(me, world));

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
  writeLocalHero(hero);
  net.send({t: 'save', hero});
  refreshPlayers();
}

// ------------------------------------------------------------------- loop

let running = false;

// Animation frames can stop as soon as the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (running && document.hidden) save();
});
window.addEventListener('pagehide', () => {
  if (running) save();
});

const combat = createCombat(me, mobs, {
  select,
  targetNearest,
  dismount,
  screenAt,
  effects,
  tip,
  gainXp,
  showQuestProgress,
  goHome: home.finish,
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

const {moveBeasts, moveCritters, moveRunners, updateGatherables} = createEntityUpdates(
  me,
  {mobs, critters, items},
  {camera, beastEvents, blocked: world.blocked, escaped: () => hud.warn('Entwischt!', true)},
);

function updateGameplay(dt, now) {
  moveHero(dt);
  combat.update(dt);
  moveBeasts(dt, net.online());
  // A disconnect here can replace server beasts and items with local ones.
  net.update(dt, me, camera);
  moveCritters(dt);
  moveRunners(dt);
  updateSpiritTint();
  guild.update(dt);
  updateGatherables(dt, now);
}

function updateScene(dt) {
  drawVillagers(npcs, me, camera, dt);
  conversation.closeIfDistant();
  tradeWindow.closeIfDistant();
  lootWindow.closeIfDistant();
  drawHero(me, dt);
  effects.update(dt, me, mobs, flames);
  // the village sounds warmer than the woods and fields around it
  music.setMood(Math.hypot(me.x - POI.church[0], me.y - POI.church[1]) < 380 ? 'village' : 'wild');
  animateScenery(me, npcs, dt);
  soundscape.update(dt, {me, view, mobs, critters});
}

function updateHud() {
  drawPlayerHud(hud, me, guild.name());
  drawWorldHud(hud, me, screenAt, {npcs, mobs, items, players: net.players.values(), playerId: net.id()});
}

let autosaveElapsed = 0;

function autosave(dt) {
  autosaveElapsed += dt;
  if (autosaveElapsed > 5) {
    autosaveElapsed = 0;
    save();
  }
}

function frame(now) {
  const dt = frameTime(now, hud.fpsCap(), running);
  if (dt === null) {
    requestAnimationFrame(frame);
    return;
  }
  shimmer(now / 1000);
  if (running) {
    updateGameplay(dt, now);
    updateScene(dt);
  } else {
    // The title fly-over turns at the same speed at every frame rate.
    view.yaw += dt * 0.09;
  }

  // Project name plates with the same camera that draws the world.
  placeCamera(me, running);
  if (running) {
    updateHud();
    autosave(dt);
  }
  renderWorld(me, dt, now);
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
  refreshPlayers,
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
    hud.log(`Rainer hat Arbeit für dich: Rechtsklick auf ihn oder ${binds.label(binds.code('interact'))} drücken.`, 'quest');
  }
  setTimeout(() => tip('start'), 3000);
}

// a slow fly-over behind the title screen
me.x = POI.church[0];
me.y = POI.church[1];
view.dist = 160;
view.pitch = 0.45;
placeCamera(me, running);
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

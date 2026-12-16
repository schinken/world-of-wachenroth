// Browser session lifecycle. The transport owns its socket and player list.
import {heroSave, savedLevel} from '../game/persistence.js';
import {readLocalHero} from '../local-hero.js';
import {MAX_LEVEL} from '../game/progression.js';
import * as hud from '../hud.js';
import * as net from '../net.js';
import {GUILD} from '../data/npcs.js';

// The server's build this game was made for (BUILD in server/src/world.rs).
const BUILD = 4;

/**
 * Says what happens with the server on the title screen.
 * @param {string} text
 */
function status(text) {
  document.getElementById('status').textContent = text;
}

/**
 * The server is newer than this game: loads the page anew for the new game,
 * after a warning. Once in five minutes at most, so a page that stays old
 * (a cache, a server deployed before the game) does not reload for ever.
 */
function renew(save) {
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

export function createSession(
  me,
  sharedWorld,
  {scene, running, heroName, start, select, save, phase, look, handleGameMessage, cancelCombat},
) {
  let server = ''; // where we play online, '' offline
  let refused = ''; // why the server sent us away

  /**
   * The hello for the server: the hero as playing, or as saved.
   * @return {!Object}
   */
  function greeting() {
    const reconnecting = running();
    const s = reconnecting ? heroSave(me) : readLocalHero();
    const guild = Array.isArray(s?.log?.done) && s.log.done.includes('schwallclub');
    // the browser's hero goes along: a name new to the server takes it over
    return {
      t: 'hello',
      name: reconnecting ? me.name : heroName(),
      guild: guild ? GUILD.name : '',
      level: Math.min(MAX_LEVEL, savedLevel(s)),
      version: 1,
      password: document.getElementById('password').value,
      save: s,
    };
  }

  function connect() {
    net.connect(server, greeting(), {scene, onGame: onNet, onDrop: dropped});
  }

  /** Title screen: join the server. */
  function join(address) {
    server = address;
    refused = '';
    document.getElementById('offline').hidden = true;
    status('Verbinde …');
    connect();
  }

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
    if (!server || !running() || net.online()) {
      return;
    }
    const wait = now ? 0 : Math.min(60, 2 ** ++tries) * (0.8 + Math.random() * 0.4) * 1000;
    retry = setTimeout(connect, wait);
  }
  addEventListener('online', () => rejoin(true));
  document.addEventListener('visibilitychange', () => !document.hidden && rejoin(true));

  /**
   * The connection is gone or never came: play on with our own beasts.
   * @param {boolean} was Whether we were online.
   */
  function dropped(was) {
    if (!running()) {
      status(refused ? `Server: ${refused}` : 'Server nicht erreichbar.');
      document.getElementById('offline').hidden = false;
      return;
    }
    if (was) {
      cancelCombat();
      sharedWorld.leave();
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

  function onNet(msg) {
    if (msg.t === 'welcome') {
      welcome(msg);
    } else if (msg.t === 'error') {
      refused = msg.text;
      hud.log(`Server: ${msg.text}`, 'system');
    } else {
      handleGameMessage(msg, net.id());
    }
  }

  /**
   * In on the server: its beasts and things to gather instead of our own.
   * @param {!Object} msg
   */
  function welcome(msg) {
    tries = 0;
    if (msg.build > BUILD) {
      renew(save);
    }
    cancelCombat();
    sharedWorld.enter(msg);
    if (me.target && !me.target.poi) {
      select(null);
    }
    me.cast = null;
    status(`Verbunden: ${net.count()} Spieler`);
    // the quests under way that call beasts: the server brings them; and what
    // the hero wears, for the others to see
    setTimeout(phase);
    setTimeout(look);
    if (running()) {
      // Preserve progress made offline during a disconnect.
      save();
    } else if ('hero' in msg) {
      // A null hero means a new character on a server that stores saves.
      start(!msg.hero, msg.hero);
    } else {
      // Older servers omit the field. Load the local save.
      start(false);
    }
    hud.log(`Verbunden mit dem Server: ${net.count()} Spieler online.`, 'system');
    if (msg.motd) {
      hud.log(msg.motd, 'system');
    }
  }

  function disconnect() {
    clearTimeout(retry);
    server = '';
    cancelCombat();
    net.close();
  }

  return {join, disconnect};
}

import {savedLevel} from './game/persistence.js';
import {forgetLocalHero, readLocalHero} from './local-hero.js';
import {reach} from './net.js';

const input = document.getElementById('name');

/** @return {string} The name typed on the title screen. */
export const heroName = () => input.value.trim().slice(0, 16);

// The server everybody plays on; ?server= names another one, for testing.
// A copy on this machine (development, the tools) stays off the public one.
const ADDRESS =
  new URLSearchParams(location.search).get('server') ||
  (['localhost', '127.0.0.1'].includes(location.hostname) ? '' : 'wss://realm.world-of-wachenroth.de/ws');

// Validate the trimmed name before starting or joining.
const named = go => () => {
  input.value = input.value.trim();
  if (input.reportValidity()) {
    go();
  }
};

export function showTitle(session, start) {
  let reachable = false;
  const saveGame = readLocalHero();
  if (saveGame) {
    input.value = typeof saveGame.name === 'string' ? saveGame.name : '';
    document.getElementById('fresh').hidden = false;
  }

  // Older servers can answer without reporting a player count.
  function updateStatus(playing) {
    document.getElementById('play').textContent =
      `${reachable ? 'Beitreten' : 'Lokal spielen'}${saveGame ? ` (Stufe ${savedLevel(saveGame)})` : ''}`;
    document.getElementById('chatKey').hidden = !reachable;
    document.getElementById('password').hidden = !reachable;
    document.getElementById('passwordHint').hidden = !reachable;
    document.getElementById('online').textContent =
      playing === null ? '' : playing ? `${playing} Spieler online` : 'Gerade ist niemand online';
  }
  updateStatus(null);

  /** Asks the server whether it is there and how many play on it. */
  function checkServer() {
    reach(ADDRESS, info => {
      reachable = true;
      updateStatus(info ? info.players : null);
    });
  }

  const statusTimer = ADDRESS ? setInterval(checkServer, 15000) : 0;
  if (ADDRESS) {
    checkServer();
  }

  document.getElementById('play').onclick = named(() => (reachable ? session.join(ADDRESS) : start(false)));
  document.getElementById('fresh').onclick = named(() => {
    if (!reachable) {
      start(true);
      return;
    }
    // joining starts the saved hero: forget them first
    forgetLocalHero();
    session.join(ADDRESS);
  });
  // Enter in the name or password field plays
  document.getElementById('menu').onkeydown = e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      document.getElementById('play').click();
    }
  };
  document.getElementById('offline').onclick = named(() => {
    session.disconnect();
    start(false);
  });

  document.getElementById('loading').hidden = true;
  document.getElementById('menu').hidden = false;
  // the blurred picture gives way to the real fly-over
  const backdrop = document.getElementById('backdrop');
  backdrop.classList.add('gone');
  backdrop.addEventListener('transitionend', () => backdrop.remove());

  return function enterGame() {
    clearInterval(statusTimer);
    document.getElementById('title').hidden = true;
    document.getElementById('hud').hidden = false;
  };
}

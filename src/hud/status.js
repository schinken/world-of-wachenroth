import {$, setStyle, setText} from './elements.js';

/**
 * Fills a unit frame: name, level, health and rage.
 * @param {string} id 'unit' or 'target'
 * @param {?Object} u name, level, hp, maxHp, rage (optional), kind
 */
export function frame(id, u) {
  const el = $(id);
  if (el.hidden !== !u) {
    el.hidden = !u;
  }
  if (!u) {
    return;
  }
  const cls = `frame ${u.hostile ? 'hostile' : 'friendly'} ${u.elite ? 'elite' : ''}`;
  if (el.className !== cls) {
    el.className = cls;
  }
  setText(el.querySelector('.name'), u.name);
  const guild = el.querySelector('.guild');
  if (guild) {
    setText(guild, u.guild ? `<${u.guild}>` : '');
  }
  setText(el.querySelector('.lvl'), u.elite ? `${u.level}+` : `${u.level}`);
  setText(el.querySelector('.portrait'), u.icon);
  bar(el.querySelector('.hp'), u.hp, u.maxHp);
  const rage = el.querySelector('.rage');
  if (rage.hidden !== (u.rage === undefined)) {
    rage.hidden = u.rage === undefined;
  }
  if (u.rage !== undefined) {
    bar(rage, u.rage, 100);
  }
  const mana = el.querySelector('.mana');
  if (mana) {
    bar(mana, u.mana, Math.round(u.maxMana));
  }
}

/**
 * Sets a bar's fill and number.
 * @param {!Element} el
 * @param {number} v
 * @param {number} max
 */
function bar(el, v, max) {
  setStyle(el.firstElementChild, 'width', `${+((100 * Math.max(0, v)) / max).toFixed(1)}%`);
  setText(el.lastElementChild, `${Math.max(0, Math.ceil(v))} / ${max}`);
}

/**
 * The purple experience bar along the bottom.
 * @param {number} xp
 * @param {number} need
 * @param {number} level
 */
export function xp(xp, need, level) {
  bar($('xp'), xp, need);
  setText($('xp').lastElementChild, `Stufe ${level} · ${xp} / ${need} EP`);
}

/**
 * The buffs on the hero, under their frame: icon and seconds left.
 * @param {!Array<{icon: string, name: string, left: number}>} list
 */
export function buffs(list) {
  const el = $('buffs');
  const text = list.map(b => `${b.icon} ${Math.ceil(b.left)}`).join('  ');
  setText(el, text);
  el.title = list.map(b => b.name).join(', ');
}

/**
 * A name plate over somebody's head.
 * @param {string} name
 * @param {string} kind 'npc', 'hostile', 'item'
 * @param {string=} title
 * @return {!Element}
 */
export function plate(name, kind, title = '') {
  const el = document.createElement('div');
  el.className = `plate ${kind}`;
  el.innerHTML = '<i class="mark"></i><b></b><small></small><div class="hp"><i></i></div>';
  el.querySelector('b').textContent = name;
  el.querySelector('small').textContent = title ? `<${title}>` : '';
  $('plates').append(el);
  return el;
}

/**
 * Puts a name plate on the screen, or hides it.
 * @param {!Element} el
 * @param {?Array<number>} at Screen x, y, or null to hide.
 * @param {!Object=} o mark ('take', 'ready', 'busy'), hp fraction, selected,
 *     tapped (another player owns the kill)
 */
export function place(el, at, o = {}) {
  if (!at) {
    setStyle(el, 'display', 'none');
    return;
  }
  setStyle(el, 'display', '');
  el.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`;
  if (el.dataset.mark !== (o.mark || '')) {
    el.dataset.mark = o.mark || '';
  }
  el.classList.toggle('selected', !!o.selected);
  el.classList.toggle('tapped', !!o.tapped);
  el.classList.toggle('hurt', o.hp !== undefined && o.hp < 1);
  if (o.hp !== undefined) {
    setStyle(el.querySelector('.hp i'), 'width', `${+(o.hp * 100).toFixed(1)}%`);
  }
}

let casting = null;
let castEnd = 0;

/**
 * The cast bar while gathering or bandaging.
 * @param {?Object} c label, t (seconds done), total
 */
export function cast(c) {
  const el = $('cast');
  const now = performance.now();
  if (c) {
    casting = c;
    castEnd = 0;
    el.className = 'bar';
    el.hidden = false;
    setStyle(el.firstElementChild, 'width', `${+((100 * c.t) / c.total).toFixed(1)}%`);
    setText(el.lastElementChild, c.label);
    return;
  }
  if (casting) {
    // it ended: green if it went through, red if it was broken off
    const done = casting.t >= casting.total - 0.08;
    el.className = `bar ${done ? 'done' : 'broken'}`;
    setStyle(el.firstElementChild, 'width', '100%');
    setText(el.lastElementChild, done ? casting.label : 'Unterbrochen');
    casting = null;
    castEnd = now;
  }
  if (castEnd && now - castEnd > 600) {
    castEnd = 0;
    el.hidden = true;
  }
}

export function onRespawn(fn) {
  $('dead').querySelector('button').onclick = fn;
}

/**
 * The death screen.
 * @param {boolean} show
 */
export function dead(show) {
  $('dead').hidden = !show;
}

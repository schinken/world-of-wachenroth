import {$} from './elements.js';

// What is being dragged: from the action bar {from: 'bar', slot}, the bag
// {from: 'bag', slot, id}, the character {from: 'gear', where, id}, or the
// spellbook {from: 'book', kind, id}. The game says what a drop does.
let dragging = null;
let onDrop = () => {};

/**
 * Tells the HUD what to do when something is dropped.
 * @param {function(!Object, ?Object)} fn Gets what was dragged and where it
 *     went ({to: 'bar', slot}, {to: 'bag', slot}, {to: 'gear', where}), or
 *     null for nowhere.
 */
export function onDropped(fn) {
  onDrop = fn;
}

/**
 * Lets an element be picked up.
 * @param {!Element} el
 * @param {!Object} what
 */
export function draggable(el, what) {
  el.draggable = true;
  el.ondragstart = e => {
    dragging = what;
    e.dataTransfer.setData('text/plain', '');
    e.dataTransfer.effectAllowed = 'move';
  };
  el.ondragend = e => {
    // dropped where nothing takes it
    if (dragging && e.dataTransfer.dropEffect === 'none') {
      onDrop(dragging, null);
    }
    dragging = null;
  };
}

/**
 * Lets things be dropped on an element.
 * @param {!Element} el
 * @param {!Object} where
 */
export function droppable(el, where) {
  el.ondragover = e => {
    if (dragging) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    }
  };
  el.ondrop = e => {
    e.preventDefault();
    const what = dragging;
    dragging = null;
    if (what) {
      onDrop(what, where);
    }
  };
}

// ------------------------------------------------------------ tooltips

// Whatever the mouse is over tells about itself in a box by the pointer, as
// in the old game: an element's `tells` fills the box (`tip` is taken: the
// page's #tip is window.tip).
const tipBox = $('tooltip');
let tipOf = null;

/**
 * Shows the box of what the mouse moved onto beside the pointer; a click or
 * a drag puts it away, so it never tells of what is no longer there.
 * @param {!Event} e
 */
function hover(e) {
  const el = (e.type === 'mousemove' && !dragging && e.composedPath().find(n => n.tells)) || null;
  if (el !== tipOf) {
    tipOf = el;
    tipBox.hidden = !el;
    tipBox.innerHTML = '';
    el?.tells(tipBox);
  }
  if (!el) {
    return;
  }
  // above the pointer, or below it where there is no room; never off the page
  const {width, height} = tipBox.getBoundingClientRect();
  const top = e.clientY - height - 14;
  tipBox.style.left = `${Math.max(4, Math.min(e.clientX + 14, innerWidth - width - 4))}px`;
  tipBox.style.top = `${top < 4 ? Math.min(e.clientY + 22, innerHeight - height - 4) : top}px`;
}
for (const type of ['mousemove', 'mousedown', 'dragstart', 'keydown']) {
  addEventListener(type, hover, true);
}

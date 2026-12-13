import * as binds from './binds.js';
import {movementInput} from './game/movement.js';
import {clamp} from './world-math.js';

// Held keys drive movement each frame. Discrete actions fire on keydown,
// using the current bindings so changing a key takes effect immediately.
export function bindKeyboard(events, actions) {
  const keys = new Set();
  events.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') {
      return;
    }
    const code = binds.codeOf(e);
    keys.add(code);
    if (!actions.running()) {
      return;
    }
    const action = binds.action(code);
    if (action?.startsWith('slot')) {
      actions.useBar(Number(action.slice(4)) - 1);
      return;
    }
    switch (action || code) {
      case 'forward':
      case 'back':
      case 'ArrowUp':
      case 'ArrowDown':
        actions.stopAutorun();
        break;
      case 'target':
        e.preventDefault();
        actions.target();
        break;
      case 'Enter':
      case 'NumpadEnter':
        // Enter on a focused dialog button belongs to that button.
        if (e.target.tagName !== 'BUTTON' && actions.openChat()) {
          e.preventDefault();
        }
        break;
      case 'Escape':
        actions.escape();
        break;
      default:
        if (action) {
          actions[action]?.();
        }
    }
  });
  events.addEventListener('keyup', e => keys.delete(binds.codeOf(e)));
  return keys;
}

// Keep held keys and pointer state together so a lost release cannot leave
// the hero moving after the game loses focus.
export function bindControls(events, canvas, view, actions) {
  const keys = bindKeyboard(events, actions);
  let drag = null;
  // mouse buttons held over the world: 1 left, 2 right
  let buttons = 0;

  function releasePointer() {
    buttons = 0;
    drag = null;
  }
  function letGo() {
    keys.clear();
    releasePointer();
  }
  canvas.addEventListener('pointercancel', releasePointer);
  events.addEventListener('blur', letGo);
  // index.html suppresses the browser's context menu outside text fields.
  events.addEventListener('contextmenu', e => e.defaultPrevented || letGo());
  // Catch a missed release before the next move reaches the canvas.
  events.addEventListener(
    'pointermove',
    e => {
      if (!e.buttons) {
        releasePointer();
      }
    },
    true,
  );
  // Left orbits, right steers, both run forward. Side buttons toggle autorun.
  canvas.addEventListener('pointerdown', e => {
    if (e.button === 3 || e.button === 4) {
      e.preventDefault();
      actions.autorun();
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
      actions.click(e.clientX, e.clientY, drag.button === 2);
    }
    drag = null;
    buttons = e.buttons;
  });
  // the side buttons would go back a page in the browser
  events.addEventListener('mouseup', e => (e.button === 3 || e.button === 4) && e.preventDefault());
  canvas.addEventListener('wheel', e => {
    view.dist = clamp(view.dist * (e.deltaY > 0 ? 1.1 : 0.9), 4, 40);
  });

  return () => movementInput(keys, buttons, binds.code);
}

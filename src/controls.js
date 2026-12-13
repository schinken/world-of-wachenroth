import * as binds from './binds.js';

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

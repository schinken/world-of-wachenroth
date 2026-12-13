import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindControls, bindKeyboard} from '../../src/controls.js';
import * as binds from '../../src/binds.js';

test('keyboard events', () => {
  const events = new EventTarget();
  let running = false;
  let online = false;
  const calls = [];
  const keys = bindKeyboard(events, {
    running: () => running,
    useBar: slot => calls.push(slot),
    stopAutorun: () => calls.push('stop'),
    target: () => calls.push('target'),
    openChat() {
      if (online) {
        calls.push('chat');
      }
      return online;
    },
  });

  function key(code, tagName, type = 'keydown') {
    events.tagName = tagName;
    const event = new Event(type, {cancelable: true});
    event.code = code;
    events.dispatchEvent(event);
    return event.defaultPrevented;
  }

  key('Digit1');
  running = true;
  key('Digit2', 'INPUT');
  assert.ok(!keys.has('Digit2'));
  key('Digit1', 'INPUT', 'keyup');
  assert.equal(keys.size, 0, 'a key released inside a text field stops moving the hero');
  key('Digit1');
  key('Equal');
  binds.bind('slot4', 'KeyK');
  key('KeyK');
  key('Digit4');
  binds.reset();
  assert.deepEqual(calls.splice(0), [0, 11, 3], 'slots follow live bindings');

  key('KeyW');
  key('ArrowDown');
  assert.equal(key('Tab'), true, 'targeting keeps focus in the game');
  assert.deepEqual(calls.splice(0), ['stop', 'stop', 'target']);
  assert.equal(key('Enter'), false);
  online = true;
  assert.equal(key('Enter', 'BUTTON'), false);
  assert.equal(key('NumpadEnter'), true);
  assert.deepEqual(calls, ['chat']);
});

test('pointer events', () => {
  const windowEvents = new EventTarget();
  const canvas = new EventTarget();
  canvas.setPointerCapture = id => assert.equal(id, 1);
  const view = {yaw: 0, pitch: 0, dist: 11};
  const clicks = [];
  const readMovement = bindControls(windowEvents, canvas, view, {
    click: (...args) => clicks.push(args),
    autorun: () => clicks.push('autorun'),
  });
  function pointer(type, button, buttons, clientX = 0, clientY = 0) {
    const event = new Event(type, {cancelable: true});
    Object.assign(event, {pointerId: 1, button, buttons, clientX, clientY});
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  }

  pointer('pointerdown', 2, 2);
  assert.ok(readMovement().steer);
  pointer('pointerup', 2, 0, 3, 4);
  assert.deepEqual(clicks.pop(), [3, 4, true]);
  pointer('pointerdown', 0, 1);
  pointer('pointermove', -1, 3, 6);
  assert.ok(readMovement().forward);
  pointer('pointerup', 0, 0, 6);
  assert.equal(clicks.length, 0, 'six pixels of drag suppress a click');
  assert.ok(pointer('pointerdown', 3, 8));
  assert.equal(clicks.pop(), 'autorun');
  pointer('pointerdown', 2, 2);
  windowEvents.dispatchEvent(new Event('blur'));
  assert.equal(readMovement().steer, false);
  pointer('pointerup', 2, 0);
  assert.equal(clicks.length, 0, 'focus loss cancels a pending click');
  pointer('pointerdown', 2, 2);
  pointer('pointercancel', -1, 0);
  assert.equal(readMovement().steer, false, 'a cancelled pointer releases steering');
  const yaw = view.yaw;
  pointer('pointermove', -1, 0, 10);
  assert.equal(view.yaw, yaw, 'a cancelled drag cannot move the camera');
});

test('keys', async () => {
  // the keys: an action per key, a key per action, whatever is rebound
  const binds = await import('../../src/binds.js');
  assert.equal(binds.action('KeyW'), 'forward');
  assert.equal(binds.action('Digit4'), 'slot4');
  assert.equal(binds.codeOf({code: 'ShiftRight'}), 'Shift', 'both Shift keys are one');
  binds.bind('jump', 'KeyW');
  assert.deepEqual([binds.code('jump'), binds.code('forward')], ['KeyW', 'Space'], 'a taken key swaps');
  binds.bind('jump', 'Escape');
  assert.equal(binds.code('jump'), 'KeyW', 'Escape stays the way out');
  binds.bind('quests', 'KeyK');
  assert.deepEqual([binds.action('KeyK'), binds.action('KeyL')], ['quests', undefined]);
  assert.equal(new Set(binds.ACTIONS.map(([id]) => binds.code(id))).size, binds.ACTIONS.length, 'no key twice');
  binds.reset();
  assert.deepEqual([binds.code('jump'), binds.code('quests')], ['Space', 'KeyL']);
  assert.deepEqual(['Space', 'KeyF', 'Digit1', 'Shift'].map(binds.label), ['Leertaste', 'F', '1', 'Shift']);
});

import assert from 'node:assert/strict';
import {bindKeyboard} from '../src/controls.js';
import * as binds from '../src/binds.js';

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
console.log('keyboard events ok');

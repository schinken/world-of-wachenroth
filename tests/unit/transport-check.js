import assert from 'node:assert/strict';
import {test} from 'node:test';
import {checkConnection, close, connect} from '../../src/multiplayer/transport.js';

function setup(t) {
  t.mock.timers.enable({apis: ['setTimeout']});
  t.mock.method(performance, 'now', () => 1000);
  const original = globalThis.WebSocket;
  const events = [];
  const sockets = [];
  globalThis.WebSocket = class {
    constructor(url) {
      if (!url) throw new Error('Invalid URL');
      sockets.push(this);
    }
    send(data) {
      events.push(JSON.parse(data).t);
    }
    close() {
      this.closed = true;
    }
  };
  t.after(() => {
    close();
    globalThis.WebSocket = original;
  });
  function join(url) {
    connect(
      url,
      {t: 'hello'},
      {
        onMessage: msg => events.push(msg.t),
        onDrop: () => events.push('drop'),
      },
    );
    return sockets.at(-1);
  }
  return {events, join};
}

test('a replaced socket cannot send a greeting or forward late messages', t => {
  const {events, join} = setup(t);
  const old = join('first');
  close();
  const current = join('second');
  current.onopen();
  current.onmessage({data: '{"t":"welcome"}'});
  old.onopen();
  old.onmessage({data: '{"t":"players"}'});
  old.onclose();
  t.mock.timers.tick(5000);
  assert.deepEqual(events, ['hello', 'welcome']);
  assert.ok(!current.closed);
});

test('a failed connection only reports its deferred drop while still current', t => {
  const {events, join} = setup(t);
  join('');
  close();
  join('second');
  t.mock.timers.tick(1);
  assert.deepEqual(events, []);
  close();
  join('');
  t.mock.timers.tick(1);
  assert.deepEqual(events, ['drop']);
});

test('silence drops the connection once even when close arrives later', t => {
  const {events, join} = setup(t);
  const socket = join('server');
  socket.onmessage({data: '{"t":"welcome"}'});
  assert.equal(checkConnection(16000), true);
  assert.equal(checkConnection(16001), false);
  assert.ok(socket.closed);
  socket.onclose();
  assert.deepEqual(events, ['welcome', 'drop']);
});

// One game socket. Server list probes use their own short-lived connections.

// The server is taken for gone after this many milliseconds of silence (it
// sends every beast at least every 5 s).
const SILENCE = 15000;

// A connection attempt also owns its pending timeout, even if opening the
// socket failed. Only the current attempt may notify the game.
let current = null;

export function send(msg) {
  const socket = current?.socket;
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

export function connect(url, hello, {onMessage, onDrop}) {
  close();
  const attempt = {socket: null, timer: null, heard: 0, onDrop};
  current = attempt;
  function dropped() {
    if (current !== attempt) return;
    clearTimeout(attempt.timer);
    current = null;
    onDrop();
  }

  try {
    attempt.socket = new WebSocket(url);
  } catch {
    attempt.timer = setTimeout(dropped);
    return;
  }
  const ws = attempt.socket;
  // No welcome within 5 s: give up.
  attempt.timer = setTimeout(() => ws.close(), 5000);
  ws.onopen = () => {
    if (current === attempt) ws.send(JSON.stringify(hello));
  };
  ws.onmessage = e => {
    if (current !== attempt) return;
    attempt.heard = performance.now();
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    if (msg.t === 'welcome') {
      clearTimeout(attempt.timer);
    }
    onMessage(msg);
  };
  ws.onclose = dropped;
}

export function checkConnection(now) {
  if (!current?.socket) return false;
  if (now - current.heard > SILENCE) {
    // Notify the game immediately, even if the socket never reports its close.
    const {onDrop} = current;
    close();
    onDrop();
    return false;
  }
  return true;
}

/**
 * Tells whether a server answers at an address, without joining it.
 * @param {string} url
 * @param {function(?Object)} yes Called when it does, with what the server
 *     says of itself (`info`: players, max, build) or null from one too old
 *     to say anything.
 */
export function reach(url, yes) {
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    return;
  }
  let timer = 0;
  const done = info => {
    clearTimeout(timer);
    ws.onmessage = null;
    ws.close();
    yes(info);
  };
  // the info comes at once; an older server says nothing
  ws.onopen = () => (timer = setTimeout(done, 1500, null));
  ws.onmessage = e => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.t === 'info') {
        done(msg);
      }
    } catch {
      // not ours to read
    }
  };
}

/** Closes the connection without telling the game. */
export function close() {
  if (!current) return;
  const {socket, timer} = current;
  current = null;
  clearTimeout(timer);
  socket?.close();
}

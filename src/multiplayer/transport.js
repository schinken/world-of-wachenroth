// One game socket. Server list probes use their own short-lived connections.

// The server is taken for gone after this many milliseconds of silence (it
// sends every beast at least every 5 s).
const SILENCE = 15000;

let socket = null;

// when the server was last heard
let heard = 0;

/**
 * Sends a message, if connected.
 * @param {!Object} msg
 */
export function send(msg) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

export function connect(url, hello, {onMessage, onDrop}) {
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    setTimeout(onDrop);
    return;
  }
  socket = ws;
  // no welcome within 5 s: give up
  const timer = setTimeout(() => ws.close(), 5000);
  ws.onopen = () => ws.send(JSON.stringify(hello));
  ws.onmessage = e => {
    heard = performance.now();
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    if (msg.t === 'welcome') {
      clearTimeout(timer);
    }
    onMessage(msg);
  };
  ws.onclose = () => {
    clearTimeout(timer);
    if (socket !== ws) {
      return;
    }
    socket = null;
    onDrop();
  };
}

export function checkConnection(now) {
  if (!socket) return false;
  if (now - heard > SILENCE) {
    // a line gone dead does not always say so: hang up, so the game tries anew
    const ws = socket;
    ws.onclose();
    ws.close();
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
  const ws = socket;
  socket = null;
  if (ws) {
    ws.close();
  }
}

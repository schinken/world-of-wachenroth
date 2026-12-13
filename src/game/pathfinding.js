/**
 * The shortest way along the roads from one node to another (A*).
 * @param {ArrayLike<number>} nodes Flat x,y coordinates.
 * @param {number[][]} links Alternating neighbour and road width for each node.
 * @param {number} s
 * @param {number} t
 * @return {!Array<number>} Nodes, empty if there is no way.
 */
export function findPath(nodes, links, s, t) {
  const count = links.length;
  const g = new Float32Array(count).fill(Infinity);
  const from = new Int32Array(count).fill(-1);
  const done = new Uint8Array(count);
  const tx = nodes[t * 2];
  const ty = nodes[t * 2 + 1];
  const heap = [[0, s]];
  g[s] = 0;
  while (heap.length) {
    const n = pop(heap)[1];
    if (n === t) {
      break;
    }
    if (done[n]) {
      continue;
    }
    done[n] = 1;
    const l = links[n];
    for (let i = 0; i < l.length; i += 2) {
      const o = l[i];
      const d = g[n] + Math.hypot(nodes[o * 2] - nodes[n * 2], nodes[o * 2 + 1] - nodes[n * 2 + 1]);
      if (d < g[o]) {
        g[o] = d;
        from[o] = n;
        push(heap, [d + Math.hypot(nodes[o * 2] - tx, nodes[o * 2 + 1] - ty), o]);
      }
    }
  }
  if (s !== t && from[t] < 0) {
    return [];
  }
  const out = [t];
  while (out[out.length - 1] !== s) {
    out.push(from[out[out.length - 1]]);
  }
  return out.reverse();
}

/**
 * Adds to a binary heap of [cost, value].
 * @param {!Array<!Array<number>>} h
 * @param {!Array<number>} item
 */
function push(h, item) {
  h.push(item);
  let i = h.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (h[p][0] <= h[i][0]) {
      break;
    }
    [h[p], h[i]] = [h[i], h[p]];
    i = p;
  }
}

/**
 * Takes the cheapest item off a binary heap.
 * @param {!Array<!Array<number>>} h
 * @return {!Array<number>}
 */
function pop(h) {
  const top = h[0];
  const last = h.pop();
  if (h.length) {
    h[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < h.length && h[l][0] < h[m][0]) {
        m = l;
      }
      if (r < h.length && h[r][0] < h[m][0]) {
        m = r;
      }
      if (m === i) {
        break;
      }
      [h[m], h[i]] = [h[i], h[m]];
      i = m;
    }
  }
  return top;
}

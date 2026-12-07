// Measures frame cost in the running game. Use it from tools/shot.js:
//   --js "return (await import('/tools/bench.js')).bench('street')"
// It puts the hero at a view, waits, then reports the median rAF frame,
// the median time of a bare render with a fresh shadow map, the same without
// shadows, and what the renderer drew.

const VIEWS = {
  street: {at: [1440, 900], yaw: 0.8, pitch: 0.3, dist: 18},
  meadow: {at: [1250, 1300], yaw: 0, pitch: 0.35, dist: 22},
  above: {at: [1440, 900], yaw: 0.8, pitch: 1.0, dist: 40},
};

/**
 * @param {!Array<number>} a
 * @return {number}
 */
function median(a) {
  a.sort((x, y) => x - y);
  return +a[a.length >> 1].toFixed(2);
}

/**
 * Times n bare renders: the JavaScript side, and the GPU side with a timer
 * query.
 * @param {number} n
 * @return {!Promise<!Array<?number>>} median cpu and gpu ms if supported
 */
async function renders(n) {
  const {renderer, scene, camera} = window.wow;
  const gl = renderer.getContext();
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const cpu = [];
  const gpu = [];
  for (let i = 0; i < n; i++) {
    const q = ext && gl.createQuery();
    if (q) {
      gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    }
    renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
    const t0 = performance.now();
    renderer.render(scene, camera);
    cpu.push(performance.now() - t0);
    if (!q) {
      continue;
    }
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
      await new Promise(r => setTimeout(r, 1));
    }
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
    }
    gl.deleteQuery(q);
  }
  return [median(cpu), gpu.length ? median(gpu) : null];
}

/**
 * What one render draws, per pass (shadow or main) and part: draw calls and
 * triangles.
 * @return {!Object}
 */
export function passes() {
  const {renderer, scene, camera} = window.wow;
  const out = {};
  const plain = renderer.renderBufferDirect;
  renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, group) {
    let o = obj;
    while (o.parent && o.parent !== scene) {
      o = o.parent;
    }
    const part = o.userData.part || (obj.isSkinnedMesh ? 'actors' : 'other');
    const key = (cam === camera ? 'main.' : 'shadow.') + part;
    const r = (out[key] = out[key] || {calls: 0, tris: 0});
    const n = geo.index ? geo.index.count : geo.attributes.position.count;
    r.calls++;
    r.tris += Math.round((n / 3) * (obj.isInstancedMesh ? obj.count : 1));
    return plain.apply(this, arguments);
  };
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  renderer.renderBufferDirect = plain;
  return out;
}

/**
 * @param {string} name street, meadow or above
 * @return {!Promise<!Object>}
 */
export async function bench(name) {
  const world = await import('/src/world.js');
  const {me, view, renderer} = window.wow;
  const v = VIEWS[name];
  const [x, y] = name === 'meadow' ? v.at : world.freeSpot(v.at[0], v.at[1], 1);
  Object.assign(me, {x, y});
  Object.assign(view, {yaw: v.yaw, pitch: v.pitch, dist: v.dist});
  await new Promise(r => setTimeout(r, 1500));
  const frames = [];
  let last = performance.now();
  for (let i = 0; i < 120; i++) {
    await new Promise(r => requestAnimationFrame(r));
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  renderer.shadowMap.needsUpdate = true;
  renderer.render(window.wow.scene, window.wow.camera);
  const info = renderer.info.render;
  const out = {view: name, frame: median(frames), calls: info.calls, tris: info.triangles};
  [out.cpu, out.gpu] = await renders(40);
  renderer.shadowMap.enabled = false;
  [out.cpuNoShadow, out.gpuNoShadow] = await renders(40);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.needsUpdate = true;
  // what the shadow pass alone draws
  renderer.render(window.wow.scene, window.wow.camera);
  return out;
}

/**
 * Median GPU and CPU ms of a bare render, for comparing settings in place.
 * @param {number=} n
 * @return {!Promise<!Object>}
 */
export async function gpu(n = 30) {
  const [cpu, g] = await renders(n);
  return {cpu, gpu: g};
}

/**
 * Compares settings fairly while other work shares the GPU: renders each
 * variant in turn, many rounds, and reports the median per variant.
 * @param {!Array<string>} names
 * @param {function(string)} use Puts a variant in place.
 * @param {number=} rounds
 * @return {!Promise<!Object>} median gpu ms per variant
 */
export async function compare(names, use, rounds = 12) {
  const times = Object.fromEntries(names.map(n => [n, []]));
  for (let r = 0; r < rounds; r++) {
    for (const n of names) {
      use(n);
      await renders(2);
      const [, gpu] = await renders(5);
      if (gpu !== null) {
        times[n].push(gpu);
      }
    }
  }
  return Object.fromEntries(names.map(n => [n, times[n].length ? median(times[n]) : null]));
}

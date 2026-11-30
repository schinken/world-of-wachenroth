// Measures what the plants cost at the standard views. Use it from
// tools/shot.js, see tools/veg.sh. Prints triangles built for the plants and
// triangles and draw calls of a frame with and without them.

const VIEWS = {
  edge: [1640, 330, Math.PI, 0.2, 14],
  forest: [1620, 150, Math.PI, 0.2, 14],
  meadow: [1250, 1250, 3.6, 0.22, 14],
  street: [1440, 900, 0.8, 0.2, 14],
  above: [1640, 330, Math.PI, 1.0, 40],
};

const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * Moves to a view, waits, and counts with and without the plants.
 * @param {string} name
 * @return {!Promise<!Object>}
 */
export async function view(name) {
  const {wow} = window;
  const world = await import('/src/world.js');
  const [vx, vy, yaw, pitch, dist] = VIEWS[name];
  const [x, y] = world.freeSpot(vx, vy, 1);
  Object.assign(wow.me, {x, y});
  Object.assign(wow.view, {yaw, pitch, dist});
  await wait(1500);
  const info = wow.renderer.info.render;
  const all = [info.triangles, info.calls];
  // triangles and draws of the plants of one material, by hiding them
  const kids = window.plants.children;
  const cost = async test => {
    const vis = kids.map(m => m.visible);
    kids.forEach(m => (m.visible = m.visible && !test(m)));
    await wait(300);
    const out = [all[0] - info.triangles, all[1] - info.calls];
    kids.forEach((m, i) => (m.visible = vis[i]));
    return out;
  };
  const key = m => m.material.customProgramCacheKey?.();
  const veg = await cost(() => true);
  const split = {};
  for (const k of ['plant-near', 'plant-impostor', 'plant-billboard', 'plant-cover']) {
    split[k.slice(6)] = await cost(m => key(m) === k);
  }
  await wait(300);
  const {count} = await import('/tools/count.js');
  const built = count().parts.trees?.built;
  return {name, built, vegTris: veg[0], vegCalls: veg[1], split, allTris: all[0], allCalls: all[1], ms: window.plantStats?.ms};
}

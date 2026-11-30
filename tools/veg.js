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
  window.plants.visible = false;
  await wait(300);
  const rest = [info.triangles, info.calls];
  window.plants.visible = true;
  const {count} = await import('/tools/count.js');
  const built = count().parts.trees?.built;
  return {name, built, vegTris: all[0] - rest[0], vegCalls: all[1] - rest[1], allTris: all[0], allCalls: all[1], ms: window.plantStats?.ms};
}

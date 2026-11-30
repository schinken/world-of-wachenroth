// Puts the camera at a fixed view and counts what the houses alone draw.
// From tools/shot.js: --js "return (await import('/tools/house-count.js')).view('street')".

const VIEWS = {
  street: [0, 0, 0.8, 0.3, 18],
  townhall: [1505, 1005, 3.1, 0.25, 16],
  above: [1440, 950, 2.6, 0.8, 40],
};

const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * Moves to a named view, then counts triangles and draw calls of the whole
 * frame and of the houses alone (everything else hidden for one frame).
 * @param {string} name
 * @return {!Promise<!Object>}
 */
export async function view(name) {
  const {wow} = window;
  const world = await import('/src/world.js');
  const [x, y, yaw, pitch, dist] = VIEWS[name];
  [wow.me.x, wow.me.y] = name === 'street' ? world.freeSpot(1440, 900, 1) : [x, y];
  Object.assign(wow.view, {yaw, pitch, dist});
  await wait(1500);
  const info = wow.renderer.info.render;
  const all = {drawn: info.triangles, calls: info.calls};
  const others = wow.scene.children.filter(o => o.userData.part !== 'houses' && o.visible && !o.isLight);
  others.forEach(o => (o.visible = false));
  await wait(300);
  const houses = {drawn: info.triangles, calls: info.calls};
  others.forEach(o => (o.visible = true));
  let built = 0;
  for (const top of wow.scene.children.filter(o => o.userData.part === 'houses')) {
    top.traverse(o => o.isMesh && (built += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1)));
  }
  await wait(200);
  return {name, all, houses, built: Math.round(built)};
}

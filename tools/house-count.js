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
    top.traverse(
      o =>
        o.isMesh &&
        (built +=
          ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1)),
    );
  }
  await wait(200);
  return {name, all, houses, built: Math.round(built), split: await split()};
}

/**
 * Splits what the houses draw by kind of mesh: triangles and meshes seen by
 * the camera, and those casting into the sun's shadow map.
 * @return {!Promise<!Object>}
 */
export async function split() {
  const THREE = await import('three');
  const {wow} = window;
  const sun = wow.scene.children.find(o => o.isDirectionalLight && o.castShadow);
  const frustum = cam =>
    new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  const main = frustum(wow.camera);
  const shadow = frustum(sun.shadow.camera);
  const out = {};
  for (const top of wow.scene.children.filter(o => o.userData.part === 'houses')) {
    top.traverseVisible(o => {
      if (!o.isMesh) {
        return;
      }
      const k = (out[o.name] = out[o.name] || {seen: 0, seenTris: 0, cast: 0, castTris: 0});
      const tris = o.geometry.attributes.position.count / 3;
      if (main.intersectsObject(o)) {
        k.seen++;
        k.seenTris += tris;
      }
      if (o.castShadow && shadow.intersectsObject(o)) {
        k.cast++;
        k.castTris += tris;
      }
    });
  }
  return out;
}

// Counts what the props cost in the frame: renders once with them and once
// without, the difference is theirs. Use from tools/shot.js:
//   --js "return (await import('/tools/prop-count.js')).propCount()"

/**
 * @return {!Promise<!Object>} Triangles drawn and draw calls of the props,
 *     triangles built, meshes, and the build time.
 */
export async function propCount() {
  const {scene, renderer, camera} = window.wow;
  const {STATS} = await import('/src/props/props.js');
  // the per-part groups, and the banners and braziers main.js adds
  const mine = scene.children.filter(o => o.userData.part === 'props' || o.userData.prop);
  const frame = () => {
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    return {...renderer.info.render};
  };
  frame();
  const all = frame();
  mine.forEach(o => (o.visible = false));
  const none = frame();
  mine.forEach(o => (o.visible = true));
  renderer.shadowMap.needsUpdate = true;
  let built = 0;
  let meshes = 0;
  for (const o of mine) {
    o.traverse(m => {
      if (!m.isMesh) {
        return;
      }
      meshes++;
      const g = m.geometry;
      built += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
  }
  return {drawn: all.triangles - none.triangles, calls: all.calls - none.calls, built: Math.round(built), meshes, ms: STATS.ms};
}

// Triangles and draw calls of the land alone (terrain, water, sky): renders
// one frame with everything else hidden. Use from tools/shot.js:
// --js "return (await import('/tools/land-count.js')).landCount()".

/**
 * @return {!Object} {drawn, calls, built}
 */
export function landCount() {
  const {scene, renderer, camera} = window.wow;
  const hidden = scene.children.filter(o => o.visible && o.userData.part !== 'world' && !o.isLight);
  hidden.forEach(o => (o.visible = false));
  renderer.shadowMap.needsUpdate = true;
  renderer.render(scene, camera);
  const {triangles, calls} = renderer.info.render;
  hidden.forEach(o => (o.visible = true));
  renderer.shadowMap.needsUpdate = true;
  let built = 0;
  scene.traverse(o => {
    if (o.isMesh && o.visible && scene.children.some(t => t.userData.part === 'world' && (t === o || t.getObjectById(o.id)))) {
      built += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    }
  });
  return {drawn: triangles, calls, built: Math.round(built)};
}

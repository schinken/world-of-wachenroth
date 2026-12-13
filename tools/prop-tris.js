// Triangles the props draw, by name, for the current camera. From tools/shot.js:
//   --js "return (await import('/tools/prop-tris.js')).byName()"
export async function byName() {
  const {LODS} = await import('/src/props/props.js');
  const {scene, renderer, camera} = window.wow;
  renderer.render(scene, camera);
  let batch = null;
  scene.traverse(o => {
    if (o.isBatchedMesh && o.userData && !batch && o.parent && o.parent.userData.part === 'props') batch = o;
  });
  const out = {};
  for (const l of LODS) {
    if (l.state === 2) continue;
    const id = l.state ? l.low : l.full;
    const n = batch.getGeometryRangeAt(id).count / 3;
    out[l.name] = (out[l.name] || 0) + n;
  }
  return Object.entries(out)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([k, v]) => `${k}:${Math.round(v / 1000)}k`)
    .join(' ');
}

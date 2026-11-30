// Counts triangles and draw calls, per part of the game. Use it from
// tools/shot.js: --js "return (await import('/tools/count.js')).count()".
// `built` counts every triangle that exists (instances times their shape);
// `drawn` and `calls` are what the last rendered frame really drew.

/**
 * @return {!Object}
 */
export function count() {
  const {scene, renderer, me} = window.wow;
  const parts = {};
  const add = (part, tris) => {
    parts[part] = parts[part] || {meshes: 0, built: 0};
    parts[part].meshes++;
    parts[part].built += Math.round(tris);
  };
  for (const top of scene.children) {
    const part = top.userData.part || (top === me.model.root ? 'actors' : top.type);
    top.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) {
        return;
      }
      const g = o.geometry;
      const n = g.index ? g.index.count : g.attributes.position.count;
      add(o.isSkinnedMesh ? 'actors' : part, (n / 3) * (o.isInstancedMesh ? o.count : 1));
    });
  }
  const r = renderer.info.render;
  return {parts, drawn: r.triangles, calls: r.calls};
}

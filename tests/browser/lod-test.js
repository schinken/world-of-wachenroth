// Run in the game page (tools/shot.js --title --js "$(cat tests/browser/lod-test.js)"):
// walks the hero across the village and checks that every house chunk
// shows exactly one level of detail, the right one for its distance.
const houses = await import('/src/buildings/houses.js');
// the game picks the levels itself, also behind the title: two at once flicker
if (houses.CHUNKS.some(c => c.far.visible && c.vfar.visible)) {
  throw new Error('a chunk shows far and very far at once before any update');
}
const away = (b, x, y) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
let checked = 0;
for (let k = 0; k < 40; k++) {
  const x = 200 + k * 50;
  const y = 300 + ((k * 37) % 1200);
  houses.update(x, y);
  for (const c of houses.CHUNKS) {
    const d = away(c.box, x, y);
    const mid = c.subs.some(s => s.mid.visible);
    const shown = [c.far.visible, c.vfar.visible, mid].filter(Boolean).length;
    if (shown !== 1) {
      throw new Error(`chunk at ${c.box} shows ${shown} levels`);
    }
    if ((mid && d > 145) || (c.vfar.visible && d < 315) || (c.far.visible && (d < 130 || d > 330))) {
      throw new Error(`chunk at ${d.toFixed(0)} m shows the wrong level`);
    }
    for (const s of c.subs) {
      if (s.detail.visible && (!s.mid.visible || away(s.box, x, y) > 60)) {
        throw new Error(`details at ${away(s.box, x, y).toFixed(0)} m`);
      }
    }
    checked++;
  }
}
console.error(`levels of detail: ok (${checked} chunks checked)`);

// Run in the game page (see tools/shot.js --js): lists what stands in front
// of a door (the circles filed with world.fileDoor) and which trees, bushes,
// palisades and props stand on a road. Prints through console.error and
// throws if any are found.
//   node tools/shot.js --js "$(cat tests/browser/clear-test.js)" --out shots/clear.png
const {MAP} = await import('/map.js');
const props = await import('/src/props/props.js');
const BUCKET = 32;
const key = (x, y) => Math.floor(x / BUCKET) * 4096 + Math.floor(y / BUCKET);
const SMALL = ['bush', 'shrub', 'drybush', 'stump', 'log'];

// everything that stands about: kind, x, y, r
const things = [];
for (const [kind, list] of window.plants.userData.beds) {
  for (const [x, y, , w] of list) {
    const r = kind === 'palisade' ? 0.3 : SMALL.includes(kind) ? w * 0.4 : kind === 'palm' ? 0.4 : w * 0.06 + 0.1;
    things.push([kind, x, y, r]);
  }
}
for (const [name, list] of Object.entries(props.SPOTS)) {
  for (const [x, y] of list) {
    things.push([name, x, y, 0.4]);
  }
}
// the hero's colliders: solid props, trunks, fence posts, parked machines
const trunks = [...new Set([...world.TRUNKS.values()].flat())];
for (const [x, y, r] of trunks) {
  things.push(['collider', x, y, r]);
}
const grid = new Map();
for (const t of things) {
  const k = key(t[1], t[2]);
  grid.has(k) || grid.set(k, []);
  grid.get(k).push(t);
}
const near = (x, y, r) => {
  const out = [];
  for (let i = Math.floor((x - r) / BUCKET); i <= Math.floor((x + r) / BUCKET); i++) {
    for (let j = Math.floor((y - r) / BUCKET); j <= Math.floor((y + r) / BUCKET); j++) {
      out.push(...(grid.get(i * 4096 + j) || []));
    }
  }
  return out;
};
const f = v => v.toFixed(1);

// (a) doors: anything overlapping the circle kept clear before a door
const doors = [...new Set([...world.DOORS.values()].flat())];
const atDoors = [];
for (const [dx, dy, dr] of doors) {
  for (const [kind, x, y, r] of near(dx, dy, dr + 4)) {
    const d = Math.hypot(x - dx, y - dy) - dr - r;
    if (d < 0) {
      atDoors.push({kind, x, y, d, door: [dx, dy]});
    }
  }
}

// (b) roads: anything whose middle lies inside a road's half width
const segs = [];
for (const road of MAP.roads) {
  if (['river', 'stream', 'drain', 'ditch', 'rail'].includes(road.t)) {
    continue;
  }
  for (let i = 0; i + 3 < road.p.length; i += 2) {
    segs.push([road.p[i], road.p[i + 1], road.p[i + 2], road.p[i + 3], road.w / 2, road.t]);
  }
}
const onRoad = [];
for (const [kind, x, y, r] of things) {
  // the great tusks arch over the road at the village gates, feet beside it
  if (kind === 'collider' || kind === 'tusks') {
    continue;
  }
  for (const [ax, ay, bx, by, hw, t] of segs) {
    if (x < Math.min(ax, bx) - hw || x > Math.max(ax, bx) + hw || y < Math.min(ay, by) - hw || y > Math.max(ay, by) + hw) {
      continue;
    }
    const ex = bx - ax;
    const ey = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
    const d = Math.hypot(x - ax - ex * u, y - ay - ey * u) - hw;
    if (d < 0) {
      onRoad.push({kind, x, y, d, road: t});
      break;
    }
  }
}

const tally = list => Object.entries(list.reduce((c, o) => ((c[o.kind] = (c[o.kind] || 0) + 1), c), {})).sort((a, b) => b[1] - a[1]);
const lines = [
  `doors: ${doors.length} circles, ${atDoors.length} things in them`,
  '  by kind: ' +
    tally(atDoors)
      .map(([k, n]) => `${k} ${n}`)
      .join(', '),
];
for (const o of atDoors.sort((a, b) => a.d - b.d).slice(0, 25)) {
  lines.push(`  ${o.kind} at (${f(o.x)}, ${f(o.y)}) ${f(-o.d)} m into the door circle at (${f(o.door[0])}, ${f(o.door[1])})`);
}
lines.push(
  `roads: ${onRoad.length} things on them`,
  '  by kind: ' +
    tally(onRoad)
      .map(([k, n]) => `${k} ${n}`)
      .join(', '),
);
for (const o of onRoad.sort((a, b) => a.d - b.d).slice(0, 25)) {
  lines.push(`  ${o.kind} at (${f(o.x)}, ${f(o.y)}) ${f(-o.d)} m inside a ${o.road}`);
}
lines.forEach(l => console.error(l));
// the banner and brazier by a quest giver who stands in the street are known
const stray = onRoad.filter(o => !['banner', 'brazier'].includes(o.kind));
if (atDoors.length || stray.length) {
  throw new Error(`clear: ${atDoors.length} things before doors, ${stray.length} on roads`);
}
return {doors: atDoors.length, roads: onRoad.length};

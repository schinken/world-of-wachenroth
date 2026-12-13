import {extend} from '../vehicles/routes.js';

/**
 * The circles along a machine's body.
 * @param {number} x
 * @param {number} y
 * @param {number} a Heading.
 * @param {!Object} m
 * @return {!Array<!Array<number>>}
 */
export function circles(x, y, a, m) {
  const r = m.wid / 2;
  const n = Math.max(2, Math.ceil(m.len / m.wid) + 1);
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = -m.len / 2 + r + ((m.len - 2 * r) * k) / (n - 1);
    out.push([x + Math.cos(a) * t, y + Math.sin(a) * t, r]);
  }
  return out;
}

/**
 * How far ahead of a machine someone or something stands in its way.
 * @param {!Object} v
 * @param {?Object} me Hero on the road, absent in previews.
 * @param {!Array<!Object>} vehicles In spawn order, used to break ties.
 * @param {!Array<!Object>} pedestrians Nearby walkers.
 * @return {number} Distance to it, or Infinity.
 */
function obstacle(v, me, vehicles, pedestrians) {
  const c = Math.cos(v.a);
  const s = Math.sin(v.a);
  const reach = v.m.len / 2 + 3 + v.speed * 1.2;
  let best = Infinity;
  v.blocker = null;
  const test = (x, y, r, who) => {
    const dx = x - v.x;
    const dy = y - v.y;
    const along = dx * c + dy * s;
    const side = -dx * s + dy * c;
    // the lane ahead, bent the way it steers
    const bend = (along * along * Math.tan(v.steer)) / (2 * v.m.len * 0.6);
    const gap = along - v.m.len / 2 - r;
    if (along > 0 && along < reach + r && Math.abs(side - bend) < v.m.wid / 2 + r + 0.4 && gap < best) {
      best = gap;
      v.blocker = who;
    }
  };
  if (me) {
    test(me.x, me.y, 0.6, null);
  }
  for (const o of pedestrians) {
    test(o.x, o.y, 0.5, null);
  }
  for (const o of vehicles) {
    // two drivers waiting for each other: the one built first goes
    if (o === v || o === v.tow || !o.route || (o.blocker === v && vehicles.indexOf(o) > vehicles.indexOf(v))) {
      continue;
    }
    for (const w of o.tow ? [o, o.tow] : [o]) {
      if (Math.hypot(w.x - v.x, w.y - v.y) < reach + w.m.len) {
        for (const [x, y, r] of circles(w.x, w.y, w.a, w.m)) {
          test(x, y, r, o);
        }
      }
    }
  }
  return best;
}

/**
 * Moves a driving machine on: steers for a point ahead on its path, slows
 * for bends and stops for whoever is in the way.
 * @param {!Object} v
 * @param {number} dt
 * @param {?Object} me Hero on the road, absent in previews.
 * @param {!Array<!Object>} vehicles In spawn order, used to break ties.
 * @param {!Array<!Object>} pedestrians Nearby walkers.
 */
export function advanceVehicle(v, dt, me, vehicles, pedestrians) {
  const rt = v.route;
  // drop the points it has passed; some say to wait there
  while (rt.pts.length > 1) {
    const [px, py] = rt.pts[0];
    const [qx, qy] = rt.pts[1];
    const dx = qx - px;
    const dy = qy - py;
    const t = ((v.x - px) * dx + (v.y - py) * dy) / (dx * dx + dy * dy || 1);
    if (t <= 0 && Math.hypot(px - v.x, py - v.y) > 1.2) {
      break;
    }
    if (rt.pts[0][2]) {
      rt.wait = rt.pts[0][2];
    }
    rt.pts.shift();
  }
  extend(v);
  // the point to steer for, a little way along the path
  const look = 3 + v.speed * 0.5;
  let [tx, ty] = rt.pts[0];
  let left = look;
  let [ax, ay] = [v.x, v.y];
  for (const [px, py] of rt.pts) {
    const d = Math.hypot(px - ax, py - ay);
    if (d >= left) {
      tx = ax + ((px - ax) / d) * left;
      ty = ay + ((py - ay) / d) * left;
      break;
    }
    left -= d;
    [ax, ay] = [px, py];
    [tx, ty] = [px, py];
  }
  const base = v.m.len * 0.6;
  let alpha = Math.atan2(ty - v.y, tx - v.x) - v.a;
  alpha = Math.atan2(Math.sin(alpha), Math.cos(alpha));
  const want = Math.max(-0.6, Math.min(0.6, Math.atan2(2 * base * Math.sin(alpha), look)));
  v.steer += Math.max(-dt * 1.2, Math.min(dt * 1.2, want - v.steer));
  // speed: slower in bends, stopping short of anyone in the way
  // creep round a point that is far off to the side
  let target = rt.top * (1 - 0.6 * Math.min(1, Math.abs(v.steer) / 0.5)) * Math.max(0.25, Math.cos(alpha));
  if (rt.wait > 0) {
    rt.wait -= dt;
    target = 0;
  }
  const gap = obstacle(v, me, vehicles, pedestrians);
  if (gap < Infinity) {
    target = Math.min(target, Math.max(0, (gap - 1) * 0.8));
  }
  v.speed += Math.max(-6 * dt, Math.min(1.5 * dt, target - v.speed));
  const ds = v.speed * dt;
  v.a += (ds * Math.tan(v.steer)) / base;
  v.x += Math.cos(v.a) * ds;
  v.y += Math.sin(v.a) * ds;
  v.dist += ds;
  if (v.tow) {
    tow(v, v.tow, ds);
  }
}

/**
 * Pulls a wagon behind a tractor: its drawbar's eye stays on the hook, its
 * axles trail behind.
 * @param {!Object} t The tractor.
 * @param {!Object} w The wagon.
 * @param {number} ds How far the tractor went.
 */
export function tow(t, w, ds) {
  const hx = t.x + Math.cos(t.a) * t.m.hook[0];
  const hy = t.y + Math.sin(t.a) * t.m.hook[0];
  const a = Math.atan2(hy - w.y, hx - w.x);
  w.a = a;
  w.x = hx - Math.cos(a) * w.m.bar;
  w.y = hy - Math.sin(a) * w.m.bar;
  w.dist += ds;
  w.speed = t.speed;
}

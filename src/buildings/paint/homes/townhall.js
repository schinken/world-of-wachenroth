import {TAU, dabs, shade, tone} from '../brushes.js';
import {SAND, apron, carved, casement, earFrame, plaster, strokes, wood} from './materials.js';

/**
 * One window axis of the Rathaus: plaster round a sandstone framed
 * casement with an apron below.
 * @param {!Object} s
 * @param {string} name
 * @param {boolean} grille Iron bars, as on the ground floor.
 */
export function rathausWindow(s, name, grille) {
  const [x, y, w, h] = s.place(name, 320, 384);
  plaster(s, [x, y, w, h]);
  // a tall window, 0.95 by 1.8 m in a bay of 2.6 by 3.2 m
  const ww = 118;
  const wh = 214;
  const wx = x + (w - ww) / 2;
  const wy = y + 70;
  s.g.fillStyle = '#20160e';
  s.g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
  casement(s, wx, wy, ww, wh);
  if (grille) {
    s.g.strokeStyle = '#2a2624';
    s.g.lineWidth = 4;
    for (let k = 1; k < 6; k++) {
      s.g.beginPath();
      s.g.moveTo(wx + (ww * k) / 6, wy);
      s.g.lineTo(wx + (ww * k) / 6, wy + wh);
      s.g.stroke();
    }
  }
  // the shadow of the reveal
  s.g.fillStyle = 'rgba(0,0,0,0.3)';
  s.g.fillRect(wx, wy, ww, 10);
  s.g.fillRect(wx, wy, 8, wh);
  earFrame(s, wx, wy, ww, wh, 18);
  apron(s, wx + ww / 2, wy + wh + 15, ww + 30, 60);
  s.done();
}

/**
 * A long cloth with Wachenroth's arms, for the hall of the Rathaus.
 * @param {!Object} s
 */
export function armsBanner(s) {
  const [x, y, w, h] = s.place('armsBanner', 256, 448);
  const {g, r} = s;
  g.fillStyle = '#9a1c14';
  g.fillRect(x, y, w, h);
  strokes(s, [x, y, w, h], 300, 50, 3, Math.PI / 2, ['#b02a1e', '#7a1410', '#a82418'], 0.4);
  for (let k = 0; k < 4; k++) {
    const fx = x + ((k + 0.5) / 4) * w + (r() - 0.5) * 16;
    const fold = g.createLinearGradient(fx - 24, 0, fx + 24, 0);
    fold.addColorStop(0, 'rgba(0,0,0,0)');
    fold.addColorStop(0.5, 'rgba(40,10,6,0.35)');
    fold.addColorStop(1, 'rgba(255,220,200,0.1)');
    g.fillStyle = fold;
    g.fillRect(fx - 24, y, 48, h);
  }
  g.strokeStyle = '#d8a838';
  g.lineWidth = 10;
  g.strokeRect(x + 16, y + 16, w - 32, h - 32);
  arms(s, x + w / 2, y + h * 0.42, 96);
  s.maskPath(false, c => c.rect(x, y, w, h));
  s.done();
}

/**
 * A parchment map of Wachenroth, its streets and brook drawn from the map.
 * @param {!Object} s
 * @param {!Object} map MAP.
 */
export function villageMap(s, map) {
  const [x, y, w, h] = s.place('villageMap', 384, 256);
  const {g} = s;
  const fill = g.createRadialGradient(x + w / 2, y + h / 2, 20, x + w / 2, y + h / 2, w * 0.7);
  fill.addColorStop(0, '#f0dcb0');
  fill.addColorStop(1, '#b88c58');
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  dabs(s, [x, y, w, h], 120, 2, 10, ['#c8a070', '#e8d0a0', '#a07848'], 0.25);
  // the village centre, from the Rathaus to Flo's house
  const [mx0, my0, mx1, my1] = [1250, 300, 2000, 1160];
  const k = Math.min(w / (mx1 - mx0), h / (my1 - my0)) * 0.95;
  const px = (mx, my) => [x + w / 2 + (mx - (mx0 + mx1) / 2) * k, y + h / 2 + (my - (my0 + my1) / 2) * k];
  g.save();
  g.beginPath();
  g.rect(x + 8, y + 8, w - 16, h - 16);
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  for (const road of map.roads) {
    const water = ['river', 'stream', 'drain', 'ditch'].includes(road.t);
    if (road.t === 'track' || road.t === 'path') {
      continue;
    }
    g.strokeStyle = water ? 'rgba(40,90,140,0.8)' : 'rgba(70,40,20,0.85)';
    g.lineWidth = water ? 2.5 : Math.max(1.2, road.w * k * 0.9);
    g.beginPath();
    for (let i = 0; i < road.p.length; i += 2) {
      g[i ? 'lineTo' : 'moveTo'](...px(road.p[i], road.p[i + 1]));
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(90,50,30,0.55)';
  for (const b of map.buildings) {
    g.beginPath();
    for (let i = 0; i < b.p.length; i += 2) {
      g[i ? 'lineTo' : 'moveTo'](...px(b.p[i], b.p[i + 1]));
    }
    g.fill();
  }
  // red marks: the Rathaus and Flo's house
  for (const [mx, my] of [map.pois.townhall, map.pois.hq]) {
    const [cx, cy] = px(mx, my);
    g.strokeStyle = '#b01810';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx - 8, cy - 8);
    g.lineTo(cx + 8, cy + 8);
    g.moveTo(cx + 8, cy - 8);
    g.lineTo(cx - 8, cy + 8);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#5a3a1e';
  g.lineWidth = 6;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  s.maskPath(false, c => c.rect(x, y, w, h));
  s.done();
}

/**
 * The portal of the Rathaus: a sandstone frame with a scrolled crown and a
 * brown door with lozenge panels, two steps of shadow at the foot.
 * @param {!Object} s
 */
export function rathausDoor(s) {
  const [x, y, w, h] = s.place('thDoor', 320, 384);
  const {g} = s;
  plaster(s, [x, y, w, h]);
  // the door is 1.6 m wide and 2.35 m high in a bay of 2.6 by 3.2 m
  const dw = 196;
  const dh = 282;
  const dx = x + (w - dw) / 2;
  const dy = y + h - dh;
  // frame with a crown of scrolls
  carved(
    s,
    c => {
      c.moveTo(dx - 26, y + h);
      c.lineTo(dx - 26, dy - 14);
      c.quadraticCurveTo(dx - 30, dy - 60, dx + dw / 2, dy - 92);
      c.quadraticCurveTo(dx + dw + 30, dy - 60, dx + dw + 26, dy - 14);
      c.lineTo(dx + dw + 26, y + h);
      c.closePath();
    },
    SAND,
    4,
  );
  // a cartouche in the crown
  carved(s, c => c.ellipse(dx + dw / 2, dy - 46, 30, 22, 0, 0, TAU), tone(SAND, 1.12), 3);
  // the door itself
  g.fillStyle = '#20140c';
  g.fillRect(dx - 6, dy - 6, dw + 12, dh + 6);
  wood(s, [dx, dy, dw, dh], '#6a4026');
  g.strokeStyle = '#3a2214';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(dx + dw / 2, dy);
  g.lineTo(dx + dw / 2, dy + dh);
  g.stroke();
  // lozenge panels on both leaves
  for (const lx of [dx, dx + dw / 2]) {
    for (let k = 0; k < 4; k++) {
      const cy = dy + 36 + k * 66;
      g.fillStyle = '#7a4a2c';
      g.strokeStyle = '#2e1a0e';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(lx + dw / 4, cy - 28);
      g.lineTo(lx + dw / 4 + 30, cy);
      g.lineTo(lx + dw / 4, cy + 28);
      g.lineTo(lx + dw / 4 - 30, cy);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }
  // iron handle
  g.fillStyle = '#c8a050';
  g.fillRect(dx + dw / 2 - 16, dy + dh * 0.5, 10, 26);
  s.maskPath(false, c => c.rect(dx - 6, dy - 6, dw + 12, dh + 6));
  s.done();
}

/**
 * Wachenroth's arms, simplified: the watchman blowing his horn over a wall,
 * the shield with the lion and the crayfish in the water.
 * @param {!Object} s
 * @param {number} cx
 * @param {number} cy
 * @param {number} r Radius of the medallion.
 */
function arms(s, cx, cy, r) {
  const {g} = s;
  const k = r / 100;
  const P = (x, y) => [cx + x * k, cy + y * k];
  g.save();
  g.beginPath();
  g.ellipse(cx, cy, r, r * 1.05, 0, 0, TAU);
  g.fillStyle = '#e8dcc0';
  g.fill();
  g.lineWidth = 8 * k;
  g.strokeStyle = shade(SAND, 0.5);
  g.stroke();
  g.clip();
  // shield shape: blue sky
  g.beginPath();
  g.moveTo(...P(-78, -80));
  g.quadraticCurveTo(...P(0, -100), ...P(78, -80));
  g.lineTo(...P(78, 30));
  g.quadraticCurveTo(...P(70, 90), ...P(0, 98));
  g.quadraticCurveTo(...P(-70, 90), ...P(-78, 30));
  g.closePath();
  g.fillStyle = '#2a4aa0';
  g.fill();
  g.save();
  g.clip();
  // the wall with battlements
  g.fillStyle = '#f0eee8';
  g.fillRect(...P(-90, 0), 180 * k, 40 * k);
  for (let i = -4; i <= 4; i += 2) {
    g.fillRect(...P(i * 18 - 7, -14), 14 * k, 16 * k);
  }
  g.strokeStyle = '#8a8a8a';
  g.lineWidth = 2 * k;
  for (let yy = 10; yy < 40; yy += 10) {
    g.beginPath();
    g.moveTo(...P(-90, yy));
    g.lineTo(...P(90, yy));
    g.stroke();
  }
  // green bank and water with two red crayfish
  g.fillStyle = '#2a8a3a';
  g.fillRect(...P(-90, 40), 180 * k, 14 * k);
  g.fillStyle = '#f4f4f8';
  g.fillRect(...P(-90, 54), 180 * k, 50 * k);
  for (const sgn of [-1, 1]) {
    g.fillStyle = '#c82020';
    g.beginPath();
    g.ellipse(...P(sgn * 32, 70), 26 * k, 9 * k, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(...P(sgn * 62, 66), 9 * k, 6 * k, 0, 0, TAU);
    g.ellipse(...P(sgn * 62, 76), 9 * k, 6 * k, 0, 0, TAU);
    g.fill();
  }
  // the watchman in red, blowing a golden horn
  g.fillStyle = '#c82020';
  g.beginPath();
  g.moveTo(...P(-12, -2));
  g.lineTo(...P(-18, -50));
  g.quadraticCurveTo(...P(0, -62), ...P(18, -50));
  g.lineTo(...P(14, -2));
  g.closePath();
  g.fill();
  g.fillStyle = '#f0d8b8';
  g.beginPath();
  g.ellipse(...P(0, -66), 10 * k, 11 * k, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c82020';
  g.beginPath();
  g.moveTo(...P(-12, -72));
  g.quadraticCurveTo(...P(4, -90), ...P(20, -76));
  g.lineTo(...P(8, -72));
  g.closePath();
  g.fill();
  g.strokeStyle = '#e0b030';
  g.lineWidth = 7 * k;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(...P(-6, -64));
  g.quadraticCurveTo(...P(-40, -78), ...P(-62, -60));
  g.stroke();
  g.fillStyle = '#e0b030';
  g.beginPath();
  g.ellipse(...P(-64, -58), 8 * k, 11 * k, 0.5, 0, TAU);
  g.fill();
  // the little shield: gold with a black lion and a white bend
  g.beginPath();
  g.moveTo(...P(-20, -26));
  g.lineTo(...P(20, -26));
  g.lineTo(...P(20, 6));
  g.quadraticCurveTo(...P(0, 26), ...P(-20, 6));
  g.closePath();
  g.fillStyle = '#f0c020';
  g.fill();
  g.strokeStyle = '#1a1a1a';
  g.lineWidth = 2 * k;
  g.stroke();
  g.fillStyle = '#141414';
  g.beginPath();
  g.ellipse(...P(-6, -6), 9 * k, 12 * k, 0.4, 0, TAU);
  g.ellipse(...P(8, -14), 6 * k, 6 * k, 0, 0, TAU);
  g.fill();
  g.restore();
  g.lineWidth = 4 * k;
  g.strokeStyle = '#1a1a1a';
  g.beginPath();
  g.moveTo(...P(-78, -80));
  g.quadraticCurveTo(...P(0, -100), ...P(78, -80));
  g.lineTo(...P(78, 30));
  g.quadraticCurveTo(...P(70, 90), ...P(0, 98));
  g.quadraticCurveTo(...P(-70, 90), ...P(-78, 30));
  g.closePath();
  g.stroke();
  g.restore();
  s.maskPath(false, c => c.ellipse(cx, cy, r, r * 1.05, 0, 0, TAU));
}

/**
 * The arched gable over the middle axis: plaster in a sandstone rim, the
 * arms in a medallion. Its outline is t = 0.5 + 2s(1 - s) in tile
 * coordinates (see archTop() in landmark-homes.js).
 * @param {!Object} s
 */
export function rathausGable(s) {
  const [x, y, w, h] = s.place('thArch', 320, 256);
  plaster(s, [x, y, w, h]);
  const rim = 24;
  const shape = (c, inset) => {
    c.beginPath();
    for (let k = 0; k <= 24; k++) {
      const f = k / 24;
      const px = x + inset + f * (w - 2 * inset);
      const py = y + h * (0.5 - 2 * f * (1 - f)) + inset;
      k ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.lineTo(x + w - inset, y + h);
    c.lineTo(x + inset, y + h);
    c.closePath();
  };
  carved(s, c => shape(c, 0), SAND, 4);
  s.g.save();
  shape(s.g, rim);
  s.g.clip();
  plaster(s, [x, y, w, h]);
  s.g.restore();
  s.maskPath(true, c => shape(c, rim));
  arms(s, x + w / 2, y + h * 0.6, 56);
  // garlands either side of the medallion
  for (const sgn of [-1, 1]) {
    carved(
      s,
      c => {
        c.moveTo(x + w / 2 + sgn * 58, y + h * 0.5);
        c.quadraticCurveTo(x + w / 2 + sgn * 92, y + h * 0.86, x + w / 2 + sgn * 112, y + h * 0.56);
        c.quadraticCurveTo(x + w / 2 + sgn * 92, y + h * 0.72, x + w / 2 + sgn * 58, y + h * 0.5);
        c.closePath();
      },
      SAND,
      2,
    );
  }
  s.done();
}

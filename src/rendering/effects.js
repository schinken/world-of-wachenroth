// Visual effects triggered by combat, loot and level changes.
import * as THREE from 'three';
import {standAt as groundAt} from '../props/props.js';

const TAU = Math.PI * 2;

export function createEffects(scene, howlRadius) {
  // The lightning: three jagged strands from the hero's hand to what it
  // strikes, drawn anew every frame for a quarter of a second.
  // Only the caster sees it.
  const STRANDS = 3;
  const JAGS = 8;
  const flash = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRANDS * JAGS * 6), 3)),
    new THREE.LineBasicMaterial({color: '#cfeaff', fog: false}),
  );
  flash.frustumCulled = false;
  flash.visible = false;
  scene.add(flash);
  let flashT = 0;
  let flashAt = null;

  function zap(spell, target) {
    flashT = 0.25;
    flashAt = target;
    flash.material.color.set(spell === 'flame' || spell === 'storm' ? '#ff9a3a' : '#cfeaff');
  }

  /**
   * Draws the lightning while it lasts.
   * @param {number} dt
   * @param {!Object} me
   */
  function drawFlash(dt, me) {
    flashT -= dt;
    flash.visible = flashT > 0;
    if (!flash.visible) {
      return;
    }
    const a = new THREE.Vector3(me.x, groundAt(me.x, me.y) + me.lift + 2.3, me.y);
    const b = new THREE.Vector3(flashAt.x, groundAt(flashAt.x, flashAt.y) + flashAt.model.height * 0.6, flashAt.y);
    const p = flash.geometry.attributes.position;
    const jag = k => (k % JAGS ? (Math.random() - 0.5) * 1.2 : 0);
    for (let s = 0, i = 0; s < STRANDS; s++) {
      let from = a;
      for (let k = 1; k <= JAGS; k++) {
        const to = a
          .clone()
          .lerp(b, k / JAGS)
          .add(new THREE.Vector3(jag(k), jag(k), jag(k)));
        p.setXYZ(i++, from.x, from.y, from.z);
        p.setXYZ(i++, to.x, to.y, to.z);
        from = to;
      }
    }
    p.needsUpdate = true;
  }

  // The ring on the ground while he howls: out of it, or be hit.
  const howlRing = new THREE.Mesh(
    new THREE.RingGeometry(howlRadius - 0.6, howlRadius, 48),
    // drawn over leaves and bushes: the Fürst lives deep in the wood
    new THREE.MeshBasicMaterial({
      color: '#7ab8ff',
      transparent: true,
      opacity: 0.6,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  howlRing.renderOrder = 10;
  howlRing.rotation.x = -Math.PI / 2;
  howlRing.visible = false;
  howlRing.name = 'howlRing';
  scene.add(howlRing);

  function howl(m, secs) {
    Object.assign(howlRing.userData, {m, until: performance.now() + secs * 1000});
  }

  /** Keeps the howl's ring under the Fürst while it lasts. */
  function drawHowl() {
    const {m, until} = howlRing.userData;
    howlRing.visible = !!m && !m.dead && performance.now() < until;
    if (howlRing.visible) {
      howlRing.position.set(m.x, groundAt(m.x, m.y) + 0.15, m.y);
    }
  }

  let glow = 0;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 4, 24), new THREE.MeshBasicMaterial({color: '#ffd24a', transparent: true}));
  ring.rotation.x = Math.PI / 2;
  scene.add(ring);

  function levelUp() {
    glow = 1.2;
  }

  function drawLevelUp(dt, me) {
    glow = Math.max(0, glow - dt);
    ring.visible = glow > 0;
    ring.position.set(me.x, groundAt(me.x, me.y) + 0.3 + (1.2 - glow) * 2, me.y);
    ring.scale.setScalar(1 + (1.2 - glow) * 2);
    ring.material.opacity = glow;
  }

  const glints = createGlints();
  scene.add(glints);

  function update(dt, me, mobs, flames) {
    drawHowl();
    sparkle(glints, performance.now(), me, mobs);
    for (const f of flames) {
      f.scale.set(1, 0.8 + Math.random() * 0.5, 1);
      f.rotation.y += dt * 3;
    }
    drawFlash(dt, me);
    drawLevelUp(dt, me);
  }

  return {zap, howl, levelUp, update};
}

// Golden glints over every corpse that still has loot, as in the old days:
// each rises a little and twinkles out, then starts again elsewhere on it.
const GLINTS = 12;
const LOOT_SHOWN = 8;
function createGlints() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 14);
  grad.addColorStop(0, 'rgba(255,255,240,1)');
  grad.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  // the four rays of a star
  g.fillStyle = 'rgba(255,240,190,0.9)';
  g.beginPath();
  g.moveTo(32, 0);
  g.lineTo(35, 29);
  g.lineTo(64, 32);
  g.lineTo(35, 35);
  g.lineTo(32, 64);
  g.lineTo(29, 35);
  g.lineTo(0, 32);
  g.lineTo(29, 29);
  g.fill();
  const n = GLINTS * LOOT_SHOWN;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const mat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(c),
    size: 0.45,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  p.userData.seeds = Array.from({length: n}, () => [Math.random(), Math.random() * TAU, Math.random()]);
  return p;
}

/**
 * Sparkles the corpses near the hero that still have loot.
 */
function sparkle(glints, now, me, mobs) {
  const near = mobs.filter(m => m.dead && m.loot && m.model.root.visible && Math.hypot(m.x - me.x, m.y - me.y) < 60).slice(0, LOOT_SHOWN);
  const pos = glints.geometry.attributes.position;
  const col = glints.geometry.attributes.color;
  const seeds = glints.userData.seeds;
  for (let i = 0; i < seeds.length; i++) {
    const m = near[Math.floor(i / GLINTS)];
    const [phase, a, r] = seeds[i];
    const t = (now / 1400 + phase) % 1;
    if (!m) {
      col.setXYZ(i, 0, 0, 0);
      continue;
    }
    const spread = m.model.height * 0.5 + 0.3;
    const d = spread * Math.sqrt(r);
    // a new spot each round, so it never looks like a ring
    const turn = a + Math.floor(now / 1400 + phase) * 2.4;
    pos.setXYZ(i, m.x + Math.cos(turn) * d, groundAt(m.x, m.y) + 0.15 + t * 0.9, m.y + Math.sin(turn) * d);
    const glow = Math.sin(t * Math.PI) ** 2;
    col.setXYZ(i, glow, glow * 0.85, glow * 0.45);
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}

// Each gathering spot gets its own model. Hens and the sow also keep their
// rig on the root so drawRunner can animate them.
import * as THREE from 'three';
import {animate, makeBoar, makeCritter} from '../actors.js';
import {fire, standAt as groundAt} from '../props/props.js';

const TAU = Math.PI * 2;
const MODELS = {
  sheaf,
  carp: bubbles,
  keg,
  sword: swordInStone,
  scheit: logs,
  henne: hen,
  fass: keg,
  kraut: () => herb('#e8c020', 0.35),
  unkraut: () => herb('#f0e040', 0.55),
  waid: () => herb('#e8d020', 0.95),
  zwerg: gnome,
  laub: leaves,
  pilz: mushroom,
  maibaum: fallenPole,
  sau: sow,
  brand: blaze,
  wasser: bucket,
  buggyteil: buggyPart,
  festzeug: festThings,
  lichterkette: fairyLights,
  lautsprecher: speaker,
  christbaum: oldTree,
};

export function itemModel(what) {
  // A newer server may already have items this client doesn't know yet.
  return Object.hasOwn(MODELS, what) ? MODELS[what]() : sheaf();
}

export function drawRunner({model, x, y, face, speed, runner}, dt) {
  model.position.set(x, groundAt(x, y), y);
  model.rotation.y = face;
  animate(model.userData.rig, dt, Math.min(speed, runner.gait));
}

export function updateItemModel({model, what, x, y}, visible, now) {
  model.visible = visible;
  // Keep the spin continuous through respawns. The 18 m maypole stays still.
  if (what !== 'maibaum') {
    model.rotation.y += 0.01;
  }
  if (visible) {
    const bob = what === 'carp' ? 0.1 + Math.sin(now / 300) * 0.1 : 0;
    model.position.y = groundAt(x, y) + bob;
  }
}

/**
 * A golden sheaf of wheat.
 * @return {!THREE.Group}
 */
function sheaf() {
  const g = new THREE.Group();
  const straw = new THREE.MeshLambertMaterial({color: '#e0b84a', flatShading: true, emissive: '#3a2a00'});
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.3, 5), straw);
    c.position.set(Math.cos(i * 1.3) * 0.15, 0.6, Math.sin(i * 1.3) * 0.15);
    c.rotation.set(Math.sin(i) * 0.25, 0, Math.cos(i) * 0.25);
    c.castShadow = true;
    g.add(c);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 4, 8), new THREE.MeshLambertMaterial({color: '#8a4a20'}));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.55;
  g.add(band);
  return g;
}

/**
 * A lost beer keg, lying on its side or standing.
 * @return {!THREE.Group}
 */
function keg() {
  const g = new THREE.Group();
  const wood = new THREE.MeshLambertMaterial({color: '#8a5a32'});
  const iron = new THREE.MeshLambertMaterial({color: '#3a3a40'});
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.7, 8), wood);
  for (const y of [-0.22, 0.22]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.07, 8), iron);
    band.position.y = y;
    body.add(band);
  }
  const lying = Math.random() < 0.6;
  body.rotation.z = lying ? Math.PI / 2 : 0;
  body.position.y = lying ? 0.32 : 0.35;
  body.castShadow = true;
  g.add(body);
  return g;
}

/**
 * A glowing sword stuck in a rock.
 * @return {!THREE.Group}
 */
function swordInStone() {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), new THREE.MeshLambertMaterial({color: '#7a7268', flatShading: true}));
  rock.scale.set(1.2, 0.7, 1);
  rock.position.y = 0.3;
  const glow = new THREE.MeshLambertMaterial({color: '#cfe8ff', emissive: '#4a7aff', emissiveIntensity: 0.8});
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.04), glow);
  blade.position.y = 1.2;
  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.1, 0.12),
    new THREE.MeshLambertMaterial({color: '#d8a830', emissive: '#4a3000'}),
  );
  guard.position.y = 1.95;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), new THREE.MeshLambertMaterial({color: '#5a2a8a'}));
  grip.position.y = 2.2;
  const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), guard.material);
  knob.position.y = 2.45;
  for (const m of [rock, blade, guard, grip, knob]) {
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

/**
 * A few split beech logs, stacked.
 * @return {!THREE.Group}
 */
function logs() {
  const g = new THREE.Group();
  const bark = new THREE.MeshLambertMaterial({color: '#8a7a6a', flatShading: true});
  const cut = new THREE.MeshLambertMaterial({color: '#e8c890', flatShading: true});
  for (const [x, y, z] of [
    [-0.2, 0.15, 0],
    [0.2, 0.15, 0.05],
    [0, 0.42, 0.02],
  ]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 5), [bark, cut, cut]);
    l.rotation.x = Math.PI / 2;
    l.position.set(x, y, z);
    l.castShadow = true;
    g.add(l);
  }
  return g;
}

/**
 * A runaway hen, a head bigger than the village's own.
 * @return {!THREE.Object3D}
 */
function hen() {
  const m = makeCritter('hen');
  m.root.scale.multiplyScalar(1.3);
  m.root.userData.rig = m;
  return m.root;
}

/**
 * The butcher's sow: a boar in pink.
 * @return {!THREE.Object3D}
 */
function sow() {
  const m = makeBoar(false);
  // the boars share their paint: brown times this is pink
  sow.paint ||= Object.assign(m.mesh.material.clone(), {color: new THREE.Color(2, 1.9, 3.4)});
  m.mesh.material = sow.paint;
  m.root.userData.rig = m;
  return m.root;
}

/**
 * The maypole as the thieves left it: lying in the grass on two blocks,
 * its wreath and its crown of birch still on.
 * @return {!THREE.Group}
 */
function fallenPole() {
  const g = new THREE.Group();
  const part = (geo, color, x, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, flatShading: true}));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(0.1, 0.24, 18, 8), '#e0cfa8', 0, 0.75).rotation.z = -Math.PI / 2;
  for (const x of [-6, 5]) {
    part(new THREE.BoxGeometry(0.5, 0.55, 1.6), '#6a4a2a', x, 0.27);
  }
  part(new THREE.TorusGeometry(1, 0.14, 5, 10), '#3a7a2a', 4.5, 0.9).rotation.y = Math.PI / 2;
  part(new THREE.IcosahedronGeometry(1, 0), '#6aa84a', 9.6, 0.9).scale.set(1.6, 0.9, 0.9);
  return g;
}

/**
 * A patch of grass on fire.
 * @return {!THREE.Group}
 */
function blaze() {
  const g = new THREE.Group();
  const ash = new THREE.Mesh(new THREE.CircleGeometry(1.1, 8), new THREE.MeshLambertMaterial({color: '#1a1410'}));
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.04;
  g.add(ash, fire(1.8, 2.4));
  return g;
}

/**
 * A wooden bucket, to fill at the brook.
 * @return {!THREE.Group}
 */
function bucket() {
  const g = new THREE.Group();
  // twice life size, to be found among the reeds
  g.scale.setScalar(2);
  const tub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.24, 0.5, 8),
    new THREE.MeshLambertMaterial({color: '#8a5a32', flatShading: true}),
  );
  tub.position.y = 0.25;
  tub.castShadow = true;
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.26, 8), new THREE.MeshLambertMaterial({color: '#4a8ad0', emissive: '#10304a'}));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.46;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 4, 8, Math.PI), new THREE.MeshLambertMaterial({color: '#3a3a40'}));
  handle.position.y = 0.5;
  g.add(tub, water, handle);
  return g;
}

/**
 * A part of the steam buggy: a cog wheel lying in the grass, a spring on it.
 * @return {!THREE.Group}
 */
function buggyPart() {
  const g = new THREE.Group();
  const iron = new THREE.MeshLambertMaterial({color: '#6a6a70', flatShading: true});
  const cog = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 10), iron);
  cog.position.y = 0.06;
  for (let i = 0; i < 10; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), iron);
    tooth.position.set(Math.sin((i * TAU) / 10) * 0.5, 0, Math.cos((i * TAU) / 10) * 0.5);
    cog.add(tooth);
  }
  const spring = new THREE.Mesh(new THREE.TorusKnotGeometry(0.14, 0.03, 32, 4, 1, 6), new THREE.MeshLambertMaterial({color: '#b08a3a'}));
  spring.position.set(0.15, 0.25, 0);
  g.add(cog, spring);
  g.traverse(o => (o.castShadow = true));
  return g;
}

/**
 * Things for the Kellerfest: a beer bench folded up, with a keg on it.
 * @return {!THREE.Group}
 */
function festThings() {
  const g = new THREE.Group();
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.5), new THREE.MeshLambertMaterial({color: '#b8864a', flatShading: true}));
  bench.position.y = 0.3;
  for (const x of [-0.9, 0.9]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.45), new THREE.MeshLambertMaterial({color: '#3a3a40'}));
    leg.position.set(x, -0.15, 0);
    bench.add(leg);
  }
  const k = keg();
  k.position.set(0.4, 0.36, 0);
  g.add(bench, k);
  g.traverse(o => (o.castShadow = true));
  return g;
}

/**
 * A Christmas tree put out at the door, an envelope tied to it.
 * @return {!THREE.Group}
 */
function oldTree() {
  const g = new THREE.Group();
  const green = new THREE.MeshLambertMaterial({color: '#2a5a2a', flatShading: true});
  for (const [y, r, h] of [
    [0.6, 0.6, 0.8],
    [1.05, 0.45, 0.7],
    [1.45, 0.28, 0.6],
  ]) {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), green);
    tier.position.y = y;
    tier.castShadow = true;
    g.add(tier);
  }
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 6), new THREE.MeshLambertMaterial({color: '#6a4a2a'}));
  trunk.position.y = 0.15;
  const note = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.17, 0.02),
    new THREE.MeshLambertMaterial({color: '#f4f0e0', emissive: '#403c30'}),
  );
  note.position.set(0, 0.85, 0.5);
  note.rotation.x = -0.3;
  g.add(trunk, note);
  // leaning on the wall a little
  g.rotation.z = 0.12;
  return g;
}

/**
 * A string of coloured lights, coiled up in the grass.
 * @return {!THREE.Group}
 */
function fairyLights() {
  const g = new THREE.Group();
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 4, 16), new THREE.MeshLambertMaterial({color: '#2a5a2a'}));
  coil.rotation.x = -Math.PI / 2;
  coil.position.y = 0.05;
  g.add(coil);
  ['#ff4a3a', '#ffd23a', '#3ad0ff', '#7aff4a'].forEach((c, i) => {
    for (let k = 0; k < 3; k++) {
      const a = ((i * 3 + k) * TAU) / 12;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 6, 4),
        new THREE.MeshLambertMaterial({color: c, emissive: c, emissiveIntensity: 0.8}),
      );
      bulb.position.set(Math.sin(a) * 0.35, 0.1, Math.cos(a) * 0.35);
      g.add(bulb);
    }
  });
  return g;
}

/**
 * A speaker box as tall as a child, its cone to the front.
 * @return {!THREE.Group}
 */
function speaker() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.1, 0.5), new THREE.MeshLambertMaterial({color: '#1a1a1e', flatShading: true}));
  box.position.y = 0.55;
  box.castShadow = true;
  for (const [y, r] of [
    [0.75, 0.2],
    [0.3, 0.12],
  ]) {
    const cone = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshLambertMaterial({color: '#5a5a62'}));
    cone.position.set(0, y - 0.55, 0.26);
    box.add(cone);
  }
  g.add(box);
  return g;
}

/**
 * A tuft of a flowering herb: green stalks with yellow blossoms.
 * @param {string} bloom
 * @param {number} h
 * @return {!THREE.Group}
 */
function herb(bloom, h) {
  const g = new THREE.Group();
  const leaf = new THREE.MeshLambertMaterial({color: '#4a8a2a', flatShading: true});
  const flower = new THREE.MeshLambertMaterial({color: bloom, emissive: '#3a2a00', flatShading: true});
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3;
    const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.03, h, 3), leaf);
    stalk.position.set(Math.cos(a) * 0.1, h / 2, Math.sin(a) * 0.1);
    stalk.rotation.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), flower);
    b.position.set(Math.cos(a) * 0.1 + Math.cos(a) * 0.3 * h * 0.3, h, Math.sin(a) * 0.1 + Math.sin(a) * 0.3 * h * 0.3);
    g.add(stalk, b);
  }
  return g;
}

/**
 * A garden gnome: red pointed cap, white beard, blue coat.
 * @return {!THREE.Group}
 */
function gnome() {
  const g = new THREE.Group();
  const part = (geo, color, y) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color, flatShading: true}));
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
    return m;
  };
  part(new THREE.CylinderGeometry(0.13, 0.17, 0.3, 7), '#2a5aa8', 0.15);
  part(new THREE.SphereGeometry(0.11, 7, 5), '#f0c8a0', 0.38);
  part(new THREE.ConeGeometry(0.1, 0.18, 6), '#f4f4f0', 0.3).rotation.x = Math.PI;
  part(new THREE.ConeGeometry(0.12, 0.3, 7), '#d82a20', 0.6);
  return g;
}

/**
 * A heap of fallen leaves, yellow and brown.
 * @return {!THREE.Group}
 */
function leaves() {
  const g = new THREE.Group();
  for (const [x, z, s, c] of [
    [0, 0, 0.45, '#c87a20'],
    [0.25, 0.1, 0.3, '#a85a18'],
    [-0.2, 0.15, 0.32, '#d8a030'],
  ]) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshLambertMaterial({color: c, flatShading: true}));
    m.scale.y = 0.45;
    m.position.set(x, s * 0.25, z);
    g.add(m);
  }
  return g;
}

/**
 * A fat brown mushroom on a white stem.
 * @return {!THREE.Group}
 */
function mushroom() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 6), new THREE.MeshLambertMaterial({color: '#f0e8d0'}));
  stem.position.y = 0.11;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshLambertMaterial({color: '#8a5a2a', flatShading: true}),
  );
  cap.position.y = 0.2;
  cap.scale.y = 0.75;
  g.add(stem, cap);
  return g;
}

/**
 * A ring of bubbles where the carp are.
 * @return {!THREE.Group}
 */
function bubbles() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#5a7a8a', flatShading: true});
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + (i % 3) * 0.05, 0), mat);
    b.position.set(Math.cos(i) * 0.6, 0.4, Math.sin(i * 1.7) * 0.6);
    g.add(b);
  }
  return g;
}

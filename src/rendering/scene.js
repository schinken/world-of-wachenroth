import * as THREE from 'three';
import * as ambient from '../ambient.js';
import * as homes from '../buildings/landmark-homes.js';
import * as houses from '../buildings/houses.js';
import * as murk from '../buildings/landmark-murk.js';
import * as village from '../buildings/landmark-village.js';
import * as worksYard from '../buildings/works-yard.js';
import {build as buildProps} from '../props/props.js';
import * as trees from '../trees/trees.js';
import * as vehicles from '../vehicles/vehicles.js';
import * as world from '../world.js';
import {createCamera} from './camera.js';
import {createLighting} from './lighting.js';
import {createFrameClock} from './timing.js';

/**
 * The loading screen: says what is built next and how far we are, then waits
 * for the page to paint it.
 * @param {string} text
 * @param {number} done 0 to 1.
 * @return {!Promise}
 */
function loading(text, done) {
  const el = document.getElementById('loading');
  el.firstChild.textContent = text;
  el.lastChild.value = done;
  // a hidden tab paints nothing and has no frames: build on without waiting
  return new Promise(go => {
    requestAnimationFrame(() => setTimeout(go));
    setTimeout(go, document.hidden ? 0 : 200);
  });
}

export async function createScene(renderScale) {
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  const frameTime = createFrameClock({
    renderScale,
    deviceRatio: () => devicePixelRatio,
    setPixelRatio: ratio => renderer.setPixelRatio(ratio),
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener('webglcontextrestored', () => (renderer.shadowMap.needsUpdate = true));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  document.getElementById('game').append(renderer.domElement);

  const scene = new THREE.Scene();
  // the scene itself never moves: left to update, it would make every object
  // below it work out its matrices anew each frame
  scene.matrixAutoUpdate = false;
  const {camera, view, follow, screenAt, pick} = createCamera();
  const lighting = createLighting(scene, renderer, camera);
  // Once a second keeps the sun's movement small without making shadows shimmer.
  setInterval(lighting.updateDaylight, 1000);

  homes.claim();
  village.claim();
  murk.claim();

  // Each part tags what it adds, so tools/count.js can count per part. A part
  // marked still never moves its meshes: their matrices are worked out once.
  let houseAtlas;
  const parts = [
    ['world', world.build, 'Hügel aufschütten …'],
    ['houses', scene => (houseAtlas = houses.build(scene)), 'Häuser zimmern …', true],
    ['landmarks', scene => homes.build(scene, houseAtlas), 'Das Rathaus richten …', true],
    ['landmarks', village.build, 'Den Laden einräumen …', true],
    ['landmarks', murk.build, 'Die Halle aufstellen …'],
    ['landmarks', worksYard.build, 'Den Werkshof pflastern …'],
    ['trees', trees.build, 'Bäume pflanzen …'],
    ['props', buildProps, 'Fässer rollen, Brücken schlagen …'],
    ['vehicles', vehicles.build, 'Karren abstellen …'],
    ['ambient', ambient.build, 'Die Dorfleut wecken …'],
  ];

  for (const [i, [part, build, text, still]] of parts.entries()) {
    await loading(text, i / parts.length);
    const before = scene.children.length;
    build(scene);
    for (const o of scene.children.slice(before)) {
      o.userData.part = part;
      // meshes only: a part's lights and smoke may still move
      if (still && (o.isGroup || o.isMesh)) {
        o.updateMatrixWorld(true);
        o.traverse(c => (c.matrixAutoUpdate = false));
        o.userData.still = true;
      }
    }
  }
  await loading('Wildsäu aufscheuchen …', 1);

  /** Fits the picture to the window. */
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function placeCamera(me, running) {
    const head = follow(me, running);
    lighting.followCamera(head, view.yaw);
  }

  function animateScenery(me, npcs, dt) {
    worksYard.update(dt);
    vehicles.update(dt, me);
    ambient.update(dt, {me, npcs, camera, renderer});
  }

  function renderWorld(me, dt, now) {
    // also behind the title: without it every level of detail is drawn at once
    houses.update(me.x, me.y);
    homes.update(me.x, me.y);
    village.update(me.x, me.y);
    murk.update(me.x, me.y);
    world.update(dt, camera);
    freezeHidden(scene);
    lighting.refreshShadows(now);
    renderer.render(scene, camera);
  }

  return {scene, renderer, frameTime, camera, view, screenAt, pick, placeCamera, animateScenery, renderWorld};
}

/**
 * A hidden model (a beast or villager far off, with all its bones) stops
 * working out its matrices until it shows again: three.js would otherwise
 * do it for every part of it every frame.
 */
function freezeHidden(scene) {
  for (const o of scene.children) {
    if (o.userData.still) {
      continue;
    }
    const frozen = !o.visible;
    if (frozen !== !!o.userData.frozen) {
      o.userData.frozen = frozen;
      o.traverse(c => (c.matrixAutoUpdate = !frozen));
    }
  }
}

// Sky, fog, daylight and the shadow map that follows the hero.
import * as THREE from 'three';
import * as daylight from '../daylight.js';
import * as world from '../world.js';
import {FRAME_SLACK, advanceDeadline} from './timing.js';

export function createLighting(scene, renderer, camera) {
  // a blue-violet haze, so far mountains fade like in a painting
  const HAZE = new THREE.Color('#aab6cc');
  // far enough to see the mountains all round the valley, blue in the haze
  scene.fog = new THREE.Fog(HAZE, 200, 1500);
  // the fog keeps a copy: share the one colour, so updateDaylight() changes all at once
  scene.fog.color = HAZE;
  scene.background = HAZE;
  const sky = world.sky(HAZE);
  scene.add(sky);
  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  // the sun, by night the moon
  const sun = new THREE.DirectionalLight();
  // From the shadows to the light, and the light's own axes across the shadow
  // map (as its camera's lookAt makes them).
  const SUN = new THREE.Vector3();
  const SUN_X = new THREE.Vector3();
  const SUN_Y = new THREE.Vector3();
  sun.castShadow = true;
  // The shadows cover a square this many metres either side of a point a little
  // ahead of the hero, where the camera looks.
  const SHADE = 90;
  const SHADE_AHEAD = 25;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left: -SHADE, right: SHADE, top: SHADE, bottom: -SHADE, near: 10, far: 500});
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  // soft painted shadows, never black
  sun.shadow.intensity = 0.7;
  sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  const UP = new THREE.Vector3(0, 1, 0);
  const TINT = new THREE.Color();
  /**
   * Lights the land for the hour of the game's day (or ?hour=22.5, which
   * stops the clock there).
   */
  function updateDaylight() {
    const asked = parseFloat(new URLSearchParams(location.search).get('hour'));
    const l = daylight.at(Number.isNaN(asked) ? daylight.hourAt(Date.now()) : world.clamp(asked, 0, 24));
    const blend = (colour, key) => colour.set(l.from[key]).lerp(TINT.set(l.to[key]), l.mix);
    const mix = key => l.from[key] + (l.to[key] - l.from[key]) * l.mix;
    const [x, y, z] = l.dir;
    if (world.SUN.x !== x || world.SUN.y !== y || world.SUN.z !== z) {
      renderer.shadowMap.needsUpdate = true;
    }
    world.SUN.set(x, y, z);
    // never quite level, or the shadows would run to the end of the world
    SUN.set(x, Math.max(y, 0.2), z).normalize();
    SUN_X.crossVectors(UP, SUN).normalize();
    SUN_Y.crossVectors(SUN, SUN_X).normalize();
    SUN.multiplyScalar(220);
    blend(sun.color, 'sun');
    sun.intensity = mix('sunPower') * l.power;
    blend(hemi.color, 'sky');
    blend(hemi.groundColor, 'ground');
    hemi.intensity = mix('skyPower');
    blend(HAZE, 'haze');
    blend(world.HOUR.disc, 'disc');
    blend(world.HOUR.top, 'top');
    blend(world.HOUR.glow, 'glow');
    world.HOUR.stars.value = mix('stars');
    world.HOUR.shade.setScalar(mix('shade'));
    world.HOUR.lamps.value = mix('lamps');
  }

  const shadeAt = new THREE.Vector3();
  const lastShadowTarget = new THREE.Vector3();
  const lastShadowEye = new THREE.Vector3();
  const SHADOW_PERIOD = 1000 / 30;
  const SHADOW_JUMP_SQUARED = 4 ** 2;
  let nextShadow = 0;

  /**
   * Centres the sun's shadows ahead of the hero, moved only in whole texels of
   * the shadow map so their edges do not crawl as the hero walks.
   * @param {!THREE.Vector3} head
   * @param {number} yaw
   */
  function followCamera(head, yaw) {
    sky.position.copy(camera.position);
    shadeAt.set(head.x + Math.sin(yaw) * SHADE_AHEAD, head.y, head.z + Math.cos(yaw) * SHADE_AHEAD);
    const texel = (2 * SHADE) / sun.shadow.mapSize.x;
    const x = shadeAt.dot(SUN_X);
    const y = shadeAt.dot(SUN_Y);
    shadeAt.addScaledVector(SUN_X, Math.round(x / texel) * texel - x);
    shadeAt.addScaledVector(SUN_Y, Math.round(y / texel) * texel - y);
    sun.target.position.copy(shadeAt);
    sun.position.copy(shadeAt).add(SUN);
  }

  /**
   * Reuses the shadow map between updates, unless the view jumps.
   * @param {number} now
   */
  function refreshShadows(now) {
    const shadow = renderer.shadowMap;
    if (!shadow.enabled || shadow.autoUpdate) {
      return;
    }
    const due = now + FRAME_SLACK >= nextShadow;
    if (
      !due &&
      !shadow.needsUpdate &&
      lastShadowTarget.distanceToSquared(shadeAt) < SHADOW_JUMP_SQUARED &&
      lastShadowEye.distanceToSquared(camera.position) < SHADOW_JUMP_SQUARED
    ) {
      return;
    }
    nextShadow = due ? advanceDeadline(now, nextShadow, SHADOW_PERIOD) : now + SHADOW_PERIOD;
    lastShadowTarget.copy(shadeAt);
    lastShadowEye.copy(camera.position);
    shadow.needsUpdate = true;
  }

  updateDaylight();
  return {updateDaylight, followCamera, refreshShadows};
}

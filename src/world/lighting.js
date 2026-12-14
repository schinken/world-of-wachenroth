import * as THREE from 'three';
import {MAP} from '../../map.js';

// Where the sun stands, or by night the moon; its direction changes with the hour.
export const SUN = new THREE.Vector3(-0.62, 0.55, 0.56).normalize();
// What the sky and the water share of the hour: the colour of the sun's
// disc, of the sky's top and of the glow at the horizon, how bright the
// stars are, how bright everything is that the lamps of the scene do not
// light (clouds, water, smoke), and how much the lanterns are lit.
export const HOUR = {
  disc: new THREE.Color('#fff0c8'),
  top: new THREE.Color('#2a63b8'),
  glow: new THREE.Color('#f0cf96'),
  stars: {value: 0},
  shade: new THREE.Color(1, 1, 1),
  lamps: {value: 0},
};

// The pools of light under lanterns and fires, painted on a picture of the
// whole map; the ground's shader adds it by night.
// ponytail: lights the ground only, not walls or people; real lights for
// the nearest lanterns if that is missed.
const LAMP_PX = 0.5;
const LAMPS = document.createElement('canvas');
LAMPS.width = Math.ceil(MAP.w * LAMP_PX);
LAMPS.height = Math.ceil(MAP.h * LAMP_PX);
const LAMP_G = LAMPS.getContext('2d');
LAMP_G.fillRect(0, 0, LAMPS.width, LAMPS.height);
LAMP_G.globalCompositeOperation = 'lighter';
// read as it is painted, not as sRGB: the light fades evenly to its rim
export const LAMP_TEX = new THREE.CanvasTexture(LAMPS);
// north stays north: the shader reads it by map coordinates, like the splat maps
LAMP_TEX.flipY = false;
LAMP_TEX.generateMipmaps = false;
LAMP_TEX.minFilter = THREE.LinearFilter;

/**
 * Lets a lantern or a fire shine on the ground around it by night.
 * @param {number} x
 * @param {number} y
 * @param {string} colour Of its light.
 * @param {number=} r How far it shines, in metres.
 */
export function lampAt(x, y, colour, r = 10) {
  const glow = LAMP_G.createRadialGradient(x * LAMP_PX, y * LAMP_PX, 0, x * LAMP_PX, y * LAMP_PX, r * LAMP_PX);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, '#000');
  LAMP_G.fillStyle = glow;
  LAMP_G.fillRect((x - r) * LAMP_PX, (y - r) * LAMP_PX, 2 * r * LAMP_PX, 2 * r * LAMP_PX);
  LAMP_TEX.needsUpdate = true;
}

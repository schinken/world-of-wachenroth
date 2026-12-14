// Bake the views used by distant plants and render them on cards and billboards.
import * as THREE from 'three';
import {mipmapsOf} from './tree-textures.js';
import {DITHER, FULL, plantMaterial, softLight} from './tree-material.js';

// Width of the band where cards dissolve into billboards, or into nothing.
const BAND = 30;

// Far pictures: pixels per side of one picture, pictures per atlas row, and
// pictures per kind (front, side, top). ponytail: four sides from two
// pictures, mirrored, so a lopsided plant shows its outline flipped from
// behind; bake all four (or eight) sides if that shows.
const TILE = 256;
const COLS = 8;
const VIEWS = 3;
// The sides are painted from a little above, as plants are mostly seen.
const ELEV = 0.2;

/**
 * Paints each kind from the front, the side and above into two atlases,
 * one of colour and one of facing, in a WebGL context of its own that is
 * thrown away afterwards. Far plants are cards showing these pictures.
 * @param {!Array<string>} kinds
 * @param {function(string): !THREE.BufferGeometry} shape
 * @param {!Array<boolean>} fixed Per kind whether its card keeps facing
 *     ahead instead of turning to the camera, as fences do.
 * @return {!Object} color and normal textures; boxes: per kind the half
 *     width of the pictures, their bottom and top, and the height of the
 *     card seen from above as a share of that; fixed.
 */
export function bakeImpostors(kinds, shape, fixed) {
  const rows = Math.ceil((kinds.length * VIEWS) / COLS);
  const renderer = new THREE.WebGLRenderer({alpha: true});
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera();
  const boxes = kinds.map(kind => boxOf(shape(kind)));
  const out = {boxes, fixed, cols: COLS, rows};
  for (const pass of ['color', 'normal']) {
    // the facing only shades, so half the size does
    const s = pass === 'color' ? 1 : 2;
    const [w, h, tile] = [(COLS * TILE) / s, (rows * TILE) / s, TILE / s];
    const rt = new THREE.WebGLRenderTarget(w, h, {colorSpace: pass === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace});
    rt.scissorTest = true;
    // the colour of the leaves, so edges blend into green, not black
    renderer.setClearColor(pass === 'color' ? '#3d5226' : '#8080ff', 0);
    const mat = plantMaterial(`bake-${pass}`);
    kinds.forEach((kind, k) => {
      const mesh = new THREE.InstancedMesh(shape(kind), mat, 1);
      mesh.frustumCulled = false;
      scene.add(mesh);
      for (let view = 0; view < VIEWS; view++) {
        const t = k * VIEWS + view;
        rt.viewport.set((t % COLS) * tile, Math.floor(t / COLS) * tile, tile, tile);
        rt.scissor.copy(rt.viewport);
        aim(cam, view, boxes[k]);
        renderer.setRenderTarget(rt);
        renderer.clear();
        renderer.render(scene, cam);
      }
      scene.remove(mesh);
    });
    const px = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    const tex = new THREE.DataTexture(px, w, h);
    tex.mipmaps = mipmapsOf(px, w, h, pass === 'color' ? 1.2 : 1);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.colorSpace = pass === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    out[pass] = tex;
    rt.dispose();
    mat.dispose();
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/**
 * Points the bake camera at a shape: from the front (looking along -z), the
 * side (along -x), both a little from above, or from above (down -y, with -z
 * up in the picture). The upright card stands from y0 to y1, so the slant
 * squeezes the picture into its height times the cosine.
 * @param {!THREE.OrthographicCamera} cam
 * @param {number} view
 * @param {!Array<number>} box From boxOf.
 */
function aim(cam, view, [half, y0, y1]) {
  const top = view === 2;
  const c = Math.cos(ELEV);
  Object.assign(cam, {left: -half, right: half, bottom: top ? -half : y0 * c, top: top ? half : y1 * c, near: 0.01, far: 20});
  cam.up.set(0, top ? 0 : 1, top ? -1 : 0);
  const out = 10 * c;
  cam.position.set(view === 1 ? out : 0, top ? 10 : 10 * Math.sin(ELEV), view === 0 ? out : 0);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}

/**
 * The box a shape fills, a little grown: how far it reaches out from its
 * upright, its bottom and its top; and where it is widest, as a share of
 * its height, for the card seen from above.
 * @param {!THREE.BufferGeometry} geo
 * @return {!Array<number>}
 */
function boxOf(geo) {
  const p = geo.attributes.position.array;
  let [wide, y0, y1, at] = [0, Infinity, -Infinity, 0];
  for (let i = 0; i < p.length; i += 3) {
    y0 = Math.min(y0, p[i + 1]);
    y1 = Math.max(y1, p[i + 1]);
    if (Math.hypot(p[i], p[i + 2]) > wide) {
      [wide, at] = [Math.hypot(p[i], p[i + 2]), p[i + 1]];
    }
  }
  // seen from a little above, what reaches out to the camera shows lower
  // and what reaches away higher
  const m = (y1 - y0) * 0.03 + wide * Math.tan(ELEV);
  return [wide + m, y0 - m, y1 + m, (at - y0 + m) / (y1 - y0 + 2 * m)];
}

/**
 * The cards of a far plant, a unit in size: one upright that the shader
 * turns to the camera, and for near cards one lying flat, seen from above.
 * @param {boolean} flat With the card seen from above.
 * @return {!THREE.BufferGeometry}
 */
export function cardShape(flat) {
  const pos = [];
  const uv = [];
  const card = [];
  const idx = [];
  for (const top of flat ? [false, true] : [false]) {
    const base = pos.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(u * 2 - 1, top ? 0 : v, top ? 1 - v * 2 : 0);
      uv.push(u, v);
      card.push(top ? 1 : 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // a normal, or three shades it flat; the shader sets its own
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      pos.map((v, i) => (i % 3 === 2 ? 1 : 0)),
      3,
    ),
  );
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('card', new THREE.Float32BufferAttribute(card, 1));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.3);
  return geo;
}

/**
 * Sizes the far cards to their pictures in a vertex shader. The upright
 * card turns to the camera, round the upright, and shows the two baked sides
 * nearest the view, blended into each other; from behind a side shows
 * mirrored, as its outline is. The flat card shows the top. Cards (imp:
 * kind, when the full plant turned and whether into it, reach) dissolve
 * in as the full plant dissolves out, and out over a band before their
 * reach; billboards (imp: kind, where the cards end) dissolve in over that
 * band. Out of sight they fold away. Shadows come from cards all the way in,
 * for the full plants too.
 * @param {!Object} shader
 * @param {!Object} bake
 * @param {!Object} eye
 * @param {boolean} billboard
 * @param {boolean=} shadow
 */
function cardVertex(shader, bake, eye, billboard, shadow = false) {
  const n = bake.boxes.length;
  shader.uniforms.uBox = {value: bake.boxes.map(b => new THREE.Vector4(...b))};
  shader.uniforms.uFixed = {value: bake.fixed.map(Number)};
  shader.uniforms.uGrid = {value: new THREE.Vector2(bake.cols, bake.rows)};
  shader.uniforms.uEye = eye;
  shader.uniforms.uTime = {
    get value() {
      return performance.now() / 1000;
    },
  };
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute vec4 imp;
attribute float card;
uniform float uTime;
${FULL}
varying vec3 vRight;
varying vec2 vFade;
varying vec2 vUvB;
varying vec2 vMirror;
varying float vBlend;
uniform vec4 uBox[${n}];
uniform float uFixed[${n}];
uniform vec2 uGrid;
uniform vec2 uEye;
// towards the camera, round the upright, in the plant's own frame
// or straight ahead for kinds that keep their card fixed, like fences
// ponytail: inverts the plant's matrix per vertex; pass the inverse per
// plant if vertex work ever shows
vec2 toEye() {
  if (uFixed[int(imp.x + 0.5)] > 0.5) return vec2(0.0, 1.0);
  vec3 eye = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.0)).xyz;
  return normalize(eye.xz + vec2(0.0, 1e-4));
}
// where a picture lies in the atlas: side 0 to 3 round the plant (2 and 3
// the first two mirrored), 4 from above
vec2 tileUv(float kind, float side, vec2 uv) {
  float view = side > 3.5 ? 2.0 : mod(side, 2.0);
  float tile = kind * ${VIEWS}.0 + view;
  uv.x = side > 1.5 && side < 3.5 ? 1.0 - uv.x : uv.x;
  return (vec2(mod(tile, uGrid.x), floor(tile / uGrid.x)) + uv) / uGrid;
}`,
    )
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = card > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(toEye().x, 0.0, toEye().y);')
    .replace(
      '#include <begin_vertex>',
      `vec4 box = uBox[int(imp.x + 0.5)];
bool lying = card > 0.5;
vec2 eye = toEye();
vec3 right = lying ? vec3(1.0, 0.0, 0.0) : vec3(eye.y, 0.0, -eye.x);
// the baked sides nearest the view
float side = atan(eye.x, eye.y) / 1.5707963;
float sideA = mod(floor(side + 0.5), 4.0);
float sideB = mod(floor(side + 0.5) + (fract(side + 0.5) > 0.5 ? 1.0 : -1.0), 4.0);
vBlend = lying ? 0.0 : 0.5 * smoothstep(0.3, 0.5, abs(fract(side + 0.5) - 0.5));
vec3 transformed = lying
  ? vec3(position.x * box.x, mix(box.y, box.z, box.w), position.z * box.x)
  : right * position.x * box.x + vec3(0.0, mix(box.y, box.z, position.y), 0.0);
vMapUv = tileUv(imp.x, lying ? 4.0 : sideA, uv);
vUvB = tileUv(imp.x, lying ? 4.0 : sideB, uv);
vMirror = vec2(sideA > 1.5 && !lying ? -1.0 : 1.0, sideB > 1.5 && !lying ? -1.0 : 1.0);
vRight = normalize(normalMatrix * (mat3(instanceMatrix) * right));
{
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float d = distance(root.xz, uEye);
  vFade = ${billboard ? `vec2(clamp((d - imp.y) / ${BAND.toFixed(1)} + 1.0, 0.0, 1.0), 1.0)` : `vec2(1.0 - full(imp.yz), clamp((imp.w - d) / ${BAND.toFixed(1)}, 0.0, 1.0))`};
  // fixed kinds show no top
  bool hidden = lying && uFixed[int(imp.x + 0.5)] > 0.5;
  if (hidden || ${shadow ? '' : 'vFade.x <= 0.0 ||'} vFade.y <= 0.0) transformed = vec3(0.0);
}`,
    );
}

/**
 * The material of far plants: cards showing the baked pictures, lit by the
 * baked facing so they shade like the plants they stand for. Each plant
 * shows the pictures of its kind (instance attribute imp.x). Also gives the
 * material for their shadows.
 * @param {!Object} bake From bakeImpostors.
 * @param {!Object} eye A uniform: the camera's x and z.
 * @param {boolean} billboard For billboards, else cards.
 * @return {!Array<!THREE.Material>} The material and its shadow material.
 */
export function impostorMaterials(bake, eye, billboard) {
  // the tint comes per plant, the light is in the picture
  const mat = new THREE.MeshLambertMaterial({map: bake.color, alphaTest: 0.5, side: THREE.DoubleSide});
  // near cards a little sharper than the mipmaps would pick
  const bias = billboard ? '1.0' : '0.7';
  mat.onBeforeCompile = shader => {
    cardVertex(shader, bake, eye, billboard);
    shader.uniforms.uNormals = {value: bake.normal};
    shader.fragmentShader = softLight(shader.fragmentShader)
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uNormals;
varying vec3 vRight;
varying vec2 vFade;
varying vec2 vUvB;
varying vec2 vMirror;
varying float vBlend;`,
      )
      // the two sides blended; cards seen edge-on wear away from their
      // edges; the dissolve is the full plant's turned round, so the two
      // fill each pixel once
      .replace(
        '#include <map_fragment>',
        `vec2 dx = dFdx(vMapUv) * ${bias};
vec2 dy = dFdy(vMapUv) * ${bias};
// blending the two outlines would thin both, so keep what either covers,
// coloured by both
vec4 picA = textureGrad(map, vMapUv, dx, dy);
vec4 picB = textureGrad(map, vUvB, dx, dy);
vec2 cover = vec2(picA.a * (1.0 - vBlend), picB.a * vBlend);
diffuseColor *= vec4((picA.rgb * cover.x + picB.rgb * cover.y) / max(cover.x + cover.y, 1e-4), max(picA.a * min(1.0, 2.0 - 2.0 * vBlend), picB.a * min(1.0, 2.0 * vBlend)));
diffuseColor.a *= smoothstep(0.1, 0.45, abs(dot(normalize(vNormal), normalize(vViewPosition))));
float dither = ${DITHER};
if (1.0 - dither > vFade.x || dither >= vFade.y) discard;`,
      )
      // the baked facing, turned from the card into the view
      .replace(
        '#include <normal_fragment_begin>',
        `float faceDirection = gl_FrontFacing ? 1.0 : -1.0;
vec3 F = normalize(vNormal);
vec3 R = normalize(vRight);
vec3 bakedA = textureGrad(uNormals, vMapUv, dx, dy).xyz * 2.0 - 1.0;
vec3 bakedB = textureGrad(uNormals, vUvB, dx, dy).xyz * 2.0 - 1.0;
vec3 baked = mix(bakedA * vec3(vMirror.x, 1.0, 1.0), bakedB * vec3(vMirror.y, 1.0, 1.0), vBlend);
vec3 normal = normalize(R * baked.x + cross(F, R) * baked.y + F * baked.z * faceDirection);
vec3 nonPerturbedNormal = normal;`,
      );
  };
  mat.customProgramCacheKey = () => (billboard ? 'plant-billboards' : 'plant-cards');
  const depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: bake.color, alphaTest: 0.5});
  depth.onBeforeCompile = shader => cardVertex(shader, bake, eye, billboard, true);
  depth.customProgramCacheKey = () => (billboard ? 'plant-billboards-depth' : 'plant-cards-depth');
  return [mat, depth];
}

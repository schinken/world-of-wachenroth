/**
 * @fileoverview GLSL for the ground, the water and the sky.
 */

// The height of the ground at a grid point, on the same triangles as
// groundAt. Needs the uniforms tHeight, grid and gridSize.
const HEIGHT_AT = /* glsl */ `
float heightAt(vec2 g) {
  g = clamp(g, vec2(0.0), gridSize);
  vec2 i = min(floor(g), gridSize - 1.0);
  vec2 f = g - i;
  ivec2 c = ivec2(i);
  float h00 = texelFetch(tHeight, c, 0).r;
  float h10 = texelFetch(tHeight, c + ivec2(1, 0), 0).r;
  float h01 = texelFetch(tHeight, c + ivec2(0, 1), 0).r;
  float h11 = texelFetch(tHeight, c + ivec2(1, 1), 0).r;
  return f.x + f.y < 1.0
    ? h00 + (h10 - h00) * f.x + (h01 - h00) * f.y
    : h11 + (h01 - h11) * (1.0 - f.x) + (h10 - h11) * (1.0 - f.y);
}
`;

// Ground, vertex side: one patch of 16 x 16 cells drawn once per node of the
// quadtree (CDLOD). Heights come from a texture of the 2.5 m grid; far nodes
// use every 2nd, 4th... grid point and morph smoothly into the next coarser
// level before they meet it, so no seams and no popping.
export const TERRAIN_PARS = /* glsl */ `
uniform sampler2D tHeight;
// x0, y0 and step of the grid; its size in cells
uniform vec3 grid;
uniform vec2 gridSize;
// range of the finest level in metres, where in a range the morph starts
uniform vec2 lodRange;
// grid x, y of the node, grid cells per patch cell, level
attribute vec4 node;
varying vec3 vWorld;

${HEIGHT_AT}
// How far a grid point has morphed into the level above the given one.
float morph(vec2 g, float level) {
  float r = lodRange.x * exp2(level);
  float d = distance(grid.xy + g * grid.z, cameraPosition.xz);
  return clamp((d - r * lodRange.y) / (r * (1.0 - lodRange.y)), 0.0, 1.0);
}
`;

// Ground, vertex side: replaces <beginnormal_vertex>; sets the morphed grid
// point terrainPoint, its normal (for the shadow bias) and vWorld.
export const TERRAIN_VERTEX = /* glsl */ `
  vec2 p = position.xz;
  float k0 = morph(node.xy + p * node.z, node.w);
  p -= fract(p * 0.5) * 2.0 * k0;
  float k1 = morph(node.xy + p * node.z, node.w + 1.0);
  p -= fract(p * 0.25) * 4.0 * k1;
  vec2 g = node.xy + p * node.z;
  // slopes over the spacing of the level this point has morphed into
  float e = node.z * (1.0 + k0) * (1.0 + k1);
  float hx = heightAt(g + vec2(e, 0.0)) - heightAt(g - vec2(e, 0.0));
  float hz = heightAt(g + vec2(0.0, e)) - heightAt(g - vec2(0.0, e));
  vec3 objectNormal = normalize(vec3(-hx, 2.0 * e * grid.z, -hz));
  vec3 terrainPoint = vec3(grid.x + g.x * grid.z, heightAt(g), grid.y + g.y * grid.z);
  vWorld = terrainPoint;
`;

// Ground: added to the Lambert material's fragment shader before main().
export const GROUND_PARS = /* glsl */ `
uniform sampler2D tGrass, tDirt, tRockTop, tRockSide, tCrop, tForest, tRed, tNoise, tCobble;
uniform sampler2D tSplatA, tSplatB, tTint, tLamps;
uniform float lamplight;
uniform vec2 mapSize;
// the middle of the village: its yards are paved
uniform vec2 centre;
// normals and hollows of the 2.5 m grid, mipmapped: the same light at
// every level of detail
uniform sampler2D tShade;
uniform vec3 grid;
uniform vec2 gridSize;
varying vec3 vWorld;

// The gradients of the ground's x, z across the screen, taken once at the
// top of main(): textures read inside branches need them.
vec2 dPx, dPy;

// One painted tile at a size in metres.
vec4 flat1(sampler2D t, vec2 P, float size) {
  return textureGrad(t, P / size, dPx / size, dPy / size);
}

// A tile sampled twice, at two sizes and turned, mixed by large noise:
// hides the repetition at a distance. Only one read where one copy wins.
vec4 tile(sampler2D t, vec2 P, float size, float k) {
  float m = smoothstep(0.38, 0.62, k);
  vec4 a = m < 1.0 ? flat1(t, P, size) : vec4(0.0);
  if (m <= 0.0) {
    return a;
  }
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8) * (0.47 / size);
  vec4 b = textureGrad(t, r * P + 0.31, r * dPx, r * dPy);
  return mix(a, b, m);
}

float lum(vec3 c) {
  return dot(c, vec3(0.3, 0.55, 0.15));
}

// Height blending: the layer whose paint stands highest wins the border.
void layer(inout vec4 acc, vec3 col, float w, float h, float top) {
  float b = max(w + h - top, 0.0) * step(0.004, w);
  acc += vec4(col * b, b);
}

// Cobbles laid on earth: stones lower than the wear are gone, the joints
// fill with earth and grass.
vec3 paving(vec3 earth, vec3 grass, vec4 cob, float wear, float grassy) {
  float t = mix(0.04, 1.05, wear);
  float stone = smoothstep(t, t + 0.07, cob.a);
  // the stones take on the colour of the earth they lie in
  vec3 rock = mix(cob.rgb, earth * 1.25, 0.25);
  vec3 joint = mix(mix(cob.rgb, earth, 0.7) * 0.75, grass * 0.8, grassy);
  return mix(mix(joint, earth, smoothstep(0.2, 0.7, wear)), rock, stone);
}

float slabRand(vec2 c) {
  return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
}

// Flagstones laid in rows east to west, each row shifted, each slab its own
// shade and hue, its rim worn round; the joints (filled with gap) fade out
// where they would flicker.
vec3 flagstones(vec2 P, vec3 gap, float mottle) {
  vec2 size = vec2(1.2, 0.85);
  vec2 q = P / size;
  q.x += slabRand(vec2(floor(q.y), 3.0));
  vec2 cell = floor(q);
  vec2 f = fract(q);
  float h = slabRand(cell);
  float h2 = slabRand(cell + 17.0);
  vec2 e = min(f, 1.0 - f) * size;
  float aa = length(dPx) + length(dPy);
  float edge = min(e.x, e.y);
  float joint = mix(smoothstep(0.025, 0.04 + aa, edge), 0.85, smoothstep(0.05, 0.15, aa));
  // lit along the north edge, shaded along the south, darker towards the rim
  float lit = smoothstep(0.14, 0.03, f.y * size.y) * 0.14 - smoothstep(0.14, 0.03, (1.0 - f.y) * size.y) * 0.12;
  float rim = mix(0.86, 1.0, smoothstep(0.03, 0.2 + aa, edge));
  vec3 hue = mix(vec3(0.3, 0.27, 0.22), vec3(0.33, 0.27, 0.19), h2);
  hue = mix(hue, vec3(0.24, 0.25, 0.24), step(0.8, h2));
  vec3 stone = hue * (0.82 + 0.3 * h) * mottle * (1.0 + lit) * rim;
  return mix(gap, stone, joint);
}
`;

// Ground: replaces <map_fragment>, sets diffuseColor from the splat maps and
// terrainNormal (declared before it) from the shading picture.
export const GROUND_MAIN = /* glsl */ `
{
  vec2 P = vWorld.xz;
  dPx = dFdx(P);
  dPy = dFdy(P);
  vec4 shade = texture2D(tShade, ((P - grid.xy) / grid.z + 0.5) / (gridSize + 1.0));
  terrainNormal = normalize(shade.xyz * 2.0 - 1.0);
  float hol = shade.w * 2.0 - 1.0;
  vec2 suv = P / mapSize;
  vec2 o = max(vec2(0.0), max(-P, P - mapSize));
  float outside = length(o);
  float inMap = 1.0 - step(0.001, outside);
  float inner = min(min(P.x, P.y), min(mapSize.x - P.x, mapSize.y - P.y));
  vec4 n1 = texture2D(tNoise, P / 180.0);
  vec4 n2 = texture2D(tNoise, P / 37.0);
  vec4 n3 = texture2D(tNoise, P / 9.0);
  vec4 A = texture2D(tSplatA, suv) * inMap;
  vec4 B = texture2D(tSplatB, suv) * inMap;
  vec4 T = texture2D(tTint, suv);
  vec3 tint = mix(vec3(0.5), T.rgb, inMap) * 2.0;
  float k = n2.x;

  float wRed = clamp(smoothstep(0.0, 90.0, outside + (n1.x - 0.5) * 120.0), 0.0, 1.0);
  float wDirt = A.r;
  float wCrop = A.g;
  float wForest = A.b;
  float wYard = A.a;
  float wBank = B.r;
  float wGrass = max(0.0, 1.0 - wDirt - wCrop - wForest - wYard - wBank - wRed);

  vec3 grass = tile(tGrass, P, 6.0, k).rgb * tint * 0.8;
  grass = mix(vec3(lum(grass)), grass, 0.85);
  // dry steppe grass towards the mountains
  float dry = smoothstep(260.0, -40.0, inner + (n1.y - 0.5) * 260.0);
  grass = mix(grass, lum(grass) * vec3(2.4, 1.6, 0.5), dry);
  // ochre and deep green patches, as in a painted meadow
  grass = mix(grass, grass * vec3(1.25, 1.08, 0.62), smoothstep(0.55, 0.8, n1.w) * 0.6);
  grass = mix(grass, grass * vec3(0.8, 0.95, 0.85), smoothstep(0.45, 0.2, n1.w) * 0.5);
  float hG = lum(grass) * 0.9 + n3.y * 0.25;

  // the ways: how far across (-1 and 1 are the edges), how paved, how much
  // a farm track; the town square
  float across = (B.b * 255.0 - 128.0) / 127.0;
  float side = abs(across);
  float kind = (B.a * 255.0 - 128.0) / 127.0;
  float pave = clamp(kind, 0.0, 1.0);
  float track = clamp(-kind * 1.008, 0.0, 1.0);
  float square = T.a * inMap;
  float core = 1.0 - smoothstep(90.0, 170.0, distance(P, centre) + (n1.y - 0.5) * 60.0);
  float yardPave = clamp(core * 0.6 + smoothstep(0.6, 0.8, n2.z) * 0.5, 0.0, 1.0) * step(0.004, wYard);
  vec4 cob = vec4(0.0);
  if (max(pave * step(0.004, wDirt), max(square, yardPave)) > 0.01) {
    cob = flat1(tCobble, P, 3.6);
    cob.rgb *= 0.9 + 0.2 * n2.y;
  }
  float wet = 0.0;

  vec3 dirt = vec3(0.0);
  vec3 yard = vec3(0.0);
  float hD = -9.0;
  if (wDirt + wYard + wBank > 0.004) {
    dirt = tile(tDirt, P, 6.5, k).rgb;
    hD = lum(dirt) * 0.7 + n3.z * 0.3;
    vec3 earth = dirt;
    // trodden earth in the yards, darker by the walls
    yard = dirt * vec3(0.84, 0.8, 0.76) * (0.9 + 0.2 * n3.x);
    if (yardPave > 0.01) {
      float wear = clamp(1.0 - yardPave + (n3.x - 0.5) * 0.7 + (1.0 - wYard) * 0.6, 0.0, 1.0);
      yard = paving(yard, grass, cob, wear, smoothstep(0.55, 0.8, n3.y + wear * 0.3));
    }
    // roads are worn darker along their edges
    dirt *= 1.0 - 0.22 * (1.0 - smoothstep(0.3, 0.85, A.r)) * step(0.02, A.r);
    // earth ways: two wheel ruts; tracks keep a strip of grass between them
    float rut = smoothstep(0.17, 0.0, abs(side - mix(0.5, 0.48, track) - (n3.w - 0.5) * 0.1)) * (1.0 - pave);
    dirt *= 1.0 - 0.38 * rut * (0.6 + 0.4 * n3.x);
    float hump = track * smoothstep(0.3, 0.12, side + (n3.y - 0.5) * 0.25);
    dirt = mix(dirt, grass * 0.95, hump);
    // puddles in the ruts and the hollows
    float pond = n2.w * 0.6 + n3.z * 0.4;
    wet = max(rut * smoothstep(0.6, 0.7, pond), smoothstep(0.78, 0.84, pond + max(0.0, -hol) * 0.4));
    wet *= (1.0 - pave) * (1.0 - hump);
    if (pave > 0.01) {
      // cobbles; in the village kerbstones line them, elsewhere they wear
      // away at the edges and in patches
      float kerb = smoothstep(0.86, 0.95, pave);
      float wear = smoothstep(mix(0.6, 0.86, kerb), 1.02, side + (n3.x - 0.5) * 0.3);
      wear = clamp(wear + smoothstep(0.62, 0.85, n2.z) * 0.45 * (1.0 - kerb) + (1.0 - pave) * 1.2, 0.0, 1.0);
      dirt = paving(dirt, grass, cob, wear, smoothstep(0.5, 0.8, n3.y + wear * 0.4));
      float band = smoothstep(0.78, 0.8, side) * smoothstep(0.97, 0.95, side) * kerb * (1.0 - square);
      vec3 kerbstone = vec3(lum(cob.rgb)) * vec3(1.15, 1.1, 1.0) * (0.55 + 0.45 * smoothstep(0.02, 0.15, cob.a));
      dirt = mix(dirt, kerbstone, band);
    }
    if (square > 0.01) {
      // the town square: big flagstones, none of them missing
      vec3 gap = mix(earth * 0.55, grass * 0.7, smoothstep(0.62, 0.8, n3.y));
      vec3 flag = flagstones(P + (n3.zw - 0.5) * 0.08, gap, 0.85 + 0.3 * n3.x + (lum(earth) - 0.3) * 0.5);
      dirt = mix(dirt, flag, square);
      yard = mix(yard, flag, square);
      wet *= 1.0 - square;
    }
  }

  float hC = -9.0;
  vec3 crop = vec3(0.0);
  if (wCrop > 0.004) {
    // the furrows' direction, not blended between neighbouring fields
    float ang = texelFetch(tSplatB, ivec2(clamp(suv, 0.0, 1.0) * vec2(textureSize(tSplatB, 0) - 1)), 0).g * 3.14159;
    mat2 turn = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    // gradients without the turn: a field's border must not blur the furrows
    vec4 c = textureGrad(tCrop, turn * P / 11.0, turn * dPx / 11.0, turn * dPy / 11.0);
    crop = c.rgb * mix(vec3(1.0), tint * 0.9, c.a);
    hC = c.a * 0.3 + 0.15;
  }
  float hF = -9.0;
  vec3 forest = vec3(0.0);
  if (wForest > 0.004) {
    forest = tile(tForest, P, 7.0, k).rgb;
    hF = lum(forest) + n3.y * 0.2;
  }
  float hR = -9.0;
  vec3 red = vec3(0.0);
  if (wRed > 0.004) {
    red = tile(tRed, P, 9.0, k).rgb;
    hR = lum(red) * 0.8 + n3.x * 0.3;
  }
  vec3 bank = vec3(0.0);
  if (wBank > 0.004) {
    // pale sand and pebbles along the water
    vec3 sandy = tile(tDirt, P, 3.1, k).rgb;
    bank = mix(sandy, vec3(lum(sandy)) * vec3(2.05, 1.68, 1.12), 0.75);
  }

  float top = max(max(max(wGrass + hG, wDirt + hD), max(wCrop + hC, wForest + hF)),
                  max(max(wYard + hD, wBank + hD), wRed + hR)) - 0.12;
  vec4 acc = vec4(0.0);
  layer(acc, grass, wGrass, hG, top);
  layer(acc, dirt, wDirt, hD, top);
  layer(acc, crop, wCrop, hC, top);
  layer(acc, forest, wForest, hF, top);
  layer(acc, yard, wYard, hD, top);
  layer(acc, bank, wBank, hD, top);
  layer(acc, red, wRed, hR, top);
  vec3 col = acc.rgb / max(acc.a, 1e-4);

  // close to the eye, a finer copy of the paint keeps the ground sharp
  float near = 1.0 - smoothstep(6.0, 18.0, distance(cameraPosition, vWorld));
  if (near > 0.0) {
    float fine = mix(lum(flat1(tDirt, P, 1.6).rgb) / 0.42, lum(flat1(tGrass, P, 1.5).rgb) / 0.3,
                     clamp(wGrass + wForest + wCrop, 0.0, 1.0));
    col *= mix(1.0, clamp(fine, 0.6, 1.4), near * 0.35);
  }

  // rock on the steep slopes, projected from three sides
  vec3 n = terrainNormal;
  float slope = 1.0 - n.y;
  if (slope > 0.03) {
    vec3 dWx = dFdx(vWorld);
    vec3 dWy = dFdy(vWorld);
    vec3 bw = pow(abs(n), vec3(4.0));
    bw /= bw.x + bw.y + bw.z;
    vec3 rock = textureGrad(tRockSide, vec2(vWorld.z, -vWorld.y) / 11.0, vec2(dWx.z, -dWx.y) / 11.0, vec2(dWy.z, -dWy.y) / 11.0).rgb * bw.x
              + flat1(tRockTop, P, 10.0).rgb * bw.y
              + textureGrad(tRockSide, vec2(vWorld.x, -vWorld.y) / 11.0, vec2(dWx.x, -dWx.y) / 11.0, vec2(dWy.x, -dWy.y) / 11.0).rgb * bw.z;
    float wRock = smoothstep(0.2, 0.32, slope + (n2.y - 0.5) * 0.14 + (lum(rock) - lum(col)) * 0.25);
    col = mix(col, rock, wRock);
  }

  // puddles: dark water that mirrors the sky at a glance
  wet *= smoothstep(0.3, 0.7, wDirt) * (1.0 - smoothstep(0.1, 0.3, slope));
  float pool = smoothstep(0.45, 0.55, wet);
  // wet mud round the water, a bright line where it meets it
  col *= 1.0 - 0.35 * wet;
  col = mix(col, col * 0.3 + vec3(0.02, 0.025, 0.03), pool);
  col += vec3(0.05, 0.045, 0.04) * smoothstep(0.4, 0.48, wet) * smoothstep(0.58, 0.5, wet);
  #ifdef USE_FOG
    vec3 skyTint = fogColor;
  #else
    vec3 skyTint = vec3(0.6, 0.7, 0.8);
  #endif
  float fres = pow(1.0 - clamp(normalize(cameraPosition - vWorld).y, 0.0, 1.0), 2.0);
  totalEmissiveRadiance += skyTint * pool * (0.03 + 0.3 * fres);

  // big soft patches of light and shade, as a painter would lay them
  col *= 0.86 + 0.28 * n1.z;
  // hollows darker and cooler, crests lighter and warmer
  col *= mix(vec3(1.0), hol < 0.0 ? vec3(0.78, 0.8, 0.9) : vec3(1.1, 1.06, 0.98), abs(hol));
  // pools of light under the lanterns, by night
  totalEmissiveRadiance += col * texture2D(tLamps, suv).rgb * lamplight * inMap * 1.3;
  diffuseColor.rgb = col;
}
`;

export const WATER_VERTEX = /* glsl */ `
attribute vec2 flow;
varying vec3 vPos;
varying vec2 vFlow;
#include <fog_pars_vertex>
void main() {
  vPos = position;
  vFlow = flow;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

export const WATER_FRAGMENT = /* glsl */ `
uniform float time;
uniform sampler2D ripples;
uniform vec3 sunDir, sunColor, skyColor, deep, shallow, shade;
uniform sampler2D tHeight;
uniform vec3 grid;
uniform vec2 gridSize;
varying vec3 vPos;
varying vec2 vFlow;
#include <fog_pars_fragment>
${HEIGHT_AT}
void main() {
  vec2 p = vPos.xz;
  // the depth is measured on the ground below, pixel by pixel
  float depth = vPos.y - heightAt((p - grid.xy) / grid.z);
  // the ripples go with the current: each of two layers slides along for a
  // cycle and starts over, faded out while it jumps back and the other one
  // shows, so a river's ripples never stretch however long one plays
  float ph = fract(time / 3.0);
  vec2 f0 = vFlow * ph * 3.0;
  vec2 f1 = vFlow * fract(ph + 0.5) * 3.0;
  float w1 = abs(2.0 * ph - 1.0);
  vec2 da = vec2(time * 0.011, time * 0.004);
  vec2 db = vec2(time * 0.006, time * 0.013);
  mat2 turn = mat2(0.8, -0.6, 0.6, 0.8);
  vec4 a = mix(texture2D(ripples, (p - f0) / 9.0 + da), texture2D(ripples, (p - f1) / 9.0 + da + 0.37), w1);
  vec4 b = mix(texture2D(ripples, turn * (p - f0 * 1.3) / 5.3 - db), texture2D(ripples, turn * (p - f1 * 1.3) / 5.3 - db + 0.61), w1);
  vec3 nrm = normalize(vec3((a.x + b.x - 1.0) * 0.35, 1.0, (a.y + b.y - 1.0) * 0.35));
  vec3 v = normalize(cameraPosition - vPos);
  float fres = pow(1.0 - max(dot(nrm, v), 0.0), 3.0);
  vec3 col = mix(shallow, deep, smoothstep(0.05, 0.9, depth));
  col = mix(col, skyColor, 0.03 + fres * 0.35);
  // painted ripple lines where the two layers of waves meet
  float line = smoothstep(0.045, 0.0, abs(a.a - b.a));
  col += line * vec3(0.55, 0.7, 0.75) * 0.08;
  vec3 r = reflect(-sunDir, nrm);
  float rv = max(dot(r, v), 0.0);
  col += sunColor * (pow(rv, 12.0) * 0.12 + pow(rv, 160.0) * 1.4);
  // foam where the water meets the shore
  float foam = smoothstep(0.2, 0.0, depth + (a.a + b.a - 1.0) * 0.18);
  float lace = smoothstep(0.35, 0.1, depth) * smoothstep(0.03, 0.0, abs(a.a - 0.5 - depth * 0.2)) * 0.3;
  col = mix(col, vec3(0.9, 0.95, 0.93), clamp(foam + lace, 0.0, 1.0) * 0.85);
  float alpha = mix(0.68, 0.93, smoothstep(0.0, 0.9, depth));
  alpha = max(alpha, foam * 0.9) * smoothstep(-0.02, 0.06, depth);
  gl_FragColor = vec4(col * shade, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export const SKY_VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SKY_FRAGMENT = /* glsl */ `
uniform vec3 top, horizon, glow, sunDir, sunColor, shade;
uniform float time, stars;
uniform sampler2D tNoise, tClouds;
varying vec3 vDir;

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  float s = max(dot(d, sunDir), 0.0);
  vec3 col = mix(horizon, top, pow(up, 0.55));
  // a warm band along the horizon, warmest towards the sun
  col = mix(col, glow, exp(-up * 9.0) * (0.55 + 0.45 * s));
  col += sunColor * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.35 + smoothstep(0.9993, 0.9997, s) * 2.0);
  if (d.y > 0.0) {
    // stars, each in its own cell of a grid on the dome
    vec2 g = d.xz / (d.y + 0.5) * 200.0;
    float h = fract(sin(dot(floor(g), vec2(127.1, 311.7))) * 43758.5453);
    col += stars * step(0.975, h) * fract(h * 37.0) * smoothstep(0.3, 0.05, length(fract(g) - 0.5)) * smoothstep(0.0, 0.2, d.y);
    vec2 uv = d.xz / (d.y + 0.12);
    // two decks of painted clouds drifting at different speeds
    vec4 hi = texture2D(tClouds, uv * 0.11 + vec2(time * 0.0016, time * 0.0007));
    vec4 lo = texture2D(tClouds, mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.055 + vec2(time * 0.0028, 0.3));
    float fade = smoothstep(0.0, 0.18, d.y);
    vec3 tintHi = mix(hi.rgb * shade, glow, exp(-up * 5.0) * 0.5) + sunColor * pow(s, 8.0) * 0.3;
    vec3 tintLo = mix(lo.rgb * shade, glow, exp(-up * 5.0) * 0.5) + sunColor * pow(s, 8.0) * 0.3;
    col = mix(col, tintHi, hi.a * 0.4 * fade);
    col = mix(col, tintLo, lo.a * 0.9 * fade);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

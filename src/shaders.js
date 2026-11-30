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
uniform sampler2D tGrass, tDirt, tRockTop, tRockSide, tCrop, tForest, tRed, tNoise;
uniform sampler2D tSplatA, tSplatB, tTint;
uniform vec2 mapSize;
// normals and hollows of the 2.5 m grid, mipmapped: the same light at
// every level of detail
uniform sampler2D tShade;
uniform vec3 grid;
uniform vec2 gridSize;
varying vec3 vWorld;

// A tile sampled twice, at two sizes and turned, mixed by large noise:
// hides the repetition at a distance.
vec4 tile(sampler2D t, vec2 uv, float k) {
  vec4 a = texture2D(t, uv);
  vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.47 + 0.31;
  vec4 b = texture2D(t, q);
  return mix(a, b, smoothstep(0.38, 0.62, k));
}

float lum(vec3 c) {
  return dot(c, vec3(0.3, 0.55, 0.15));
}

// Height blending: the layer whose paint stands highest wins the border.
void layer(inout vec4 acc, vec3 col, float w, float h, float top) {
  float b = max(w + h - top, 0.0) * step(0.004, w);
  acc += vec4(col * b, b);
}
`;

// Ground: replaces <map_fragment>, sets diffuseColor from the splat maps and
// terrainNormal (declared before it) from the shading picture.
export const GROUND_MAIN = /* glsl */ `
{
  vec2 P = vWorld.xz;
  vec4 shade = texture2D(tShade, ((P - grid.xy) / grid.z + 0.5) / (gridSize + 1.0));
  terrainNormal = normalize(shade.xyz * 2.0 - 1.0);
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
  vec3 tint = mix(vec3(0.5), texture2D(tTint, suv).rgb, inMap) * 2.0;
  float k = n2.x;

  vec3 grass = tile(tGrass, P / 6.0, k).rgb * tint * 0.8;
  grass = mix(vec3(lum(grass)), grass, 0.85);
  // dry steppe grass towards the mountains
  float dry = smoothstep(260.0, -40.0, inner + (n1.y - 0.5) * 260.0);
  grass = mix(grass, lum(grass) * vec3(2.4, 1.6, 0.5), dry);
  // ochre and deep green patches, as in a painted meadow
  grass = mix(grass, grass * vec3(1.25, 1.08, 0.62), smoothstep(0.55, 0.8, n1.w) * 0.6);
  grass = mix(grass, grass * vec3(0.8, 0.95, 0.85), smoothstep(0.45, 0.2, n1.w) * 0.5);
  vec3 dirt = tile(tDirt, P / 6.5, k).rgb;
  // roads are worn darker along their edges
  dirt *= 1.0 - 0.22 * (1.0 - smoothstep(0.3, 0.85, A.r)) * step(0.02, A.r);
  // two wheel ruts and a lighter hump between them
  float mid = B.b;
  float rut = smoothstep(0.1, 0.0, abs(mid - 0.62 - (n3.w - 0.5) * 0.08)) * step(0.05, mid);
  dirt *= 1.0 - 0.28 * rut * (0.6 + 0.4 * n3.x);
  dirt *= 1.0 + 0.1 * smoothstep(0.75, 0.95, mid);
  // packed, light brown earth in the yards and squares
  vec3 yard = mix(dirt, vec3(lum(dirt)) * vec3(1.5, 1.25, 0.95), 0.55);
  // pale sand and pebbles along the water
  vec3 sandy = tile(tDirt, P / 3.1, k).rgb;
  vec3 bank = mix(sandy, vec3(lum(sandy)) * vec3(2.05, 1.68, 1.12), 0.75);
  // the furrows' direction, not blended between neighbouring fields
  float ang = texelFetch(tSplatB, ivec2(clamp(suv, 0.0, 1.0) * vec2(textureSize(tSplatB, 0) - 1)), 0).g * 3.14159;
  mat2 turn = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  // gradients without the turn: a field's border must not blur the furrows
  vec4 c = textureGrad(tCrop, turn * P / 11.0, turn * dFdx(P) / 11.0, turn * dFdy(P) / 11.0);
  vec3 crop = c.rgb * mix(vec3(1.0), tint * 0.9, c.a);
  vec3 forest = tile(tForest, P / 7.0, k).rgb;
  vec3 red = tile(tRed, P / 9.0, k).rgb;

  float wRed = clamp(smoothstep(0.0, 90.0, outside + (n1.x - 0.5) * 120.0), 0.0, 1.0);
  float wDirt = A.r;
  float wCrop = A.g;
  float wForest = A.b;
  float wYard = A.a;
  float wBank = B.r;
  float wGrass = max(0.0, 1.0 - wDirt - wCrop - wForest - wYard - wBank - wRed);

  float hG = lum(grass) * 0.9 + n3.y * 0.25;
  float hD = lum(dirt) * 0.7 + n3.z * 0.3;
  float hC = c.a * 0.3 + 0.15;
  float hF = lum(forest) + n3.y * 0.2;
  float hR = lum(red) * 0.8 + n3.x * 0.3;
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
    float fine = mix(lum(texture2D(tDirt, P / 1.6).rgb) / 0.42, lum(texture2D(tGrass, P / 1.5).rgb) / 0.3,
                     clamp(wGrass + wForest + wCrop, 0.0, 1.0));
    col *= mix(1.0, clamp(fine, 0.6, 1.4), near * 0.35);
  }

  // rock on the steep slopes, projected from three sides
  vec3 n = terrainNormal;
  vec3 bw = pow(abs(n), vec3(4.0));
  bw /= bw.x + bw.y + bw.z;
  vec3 rock = texture2D(tRockSide, vec2(vWorld.z, -vWorld.y) / 11.0).rgb * bw.x
            + texture2D(tRockTop, P / 10.0).rgb * bw.y
            + texture2D(tRockSide, vec2(vWorld.x, -vWorld.y) / 11.0).rgb * bw.z;
  float slope = 1.0 - n.y;
  float wRock = smoothstep(0.2, 0.32, slope + (n2.y - 0.5) * 0.14 + (lum(rock) - lum(col)) * 0.25);
  col = mix(col, rock, wRock);

  // big soft patches of light and shade, as a painter would lay them
  col *= 0.86 + 0.28 * n1.z;
  // hollows darker and cooler, crests lighter and warmer
  float hol = shade.w * 2.0 - 1.0;
  col *= mix(vec3(1.0), hol < 0.0 ? vec3(0.78, 0.8, 0.9) : vec3(1.1, 1.06, 0.98), abs(hol));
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
uniform vec3 sunDir, sunColor, skyColor, deep, shallow;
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
  vec2 f = vFlow * time;
  vec4 a = texture2D(ripples, (p - f) / 9.0 + vec2(time * 0.011, time * 0.004));
  vec4 b = texture2D(ripples, mat2(0.8, -0.6, 0.6, 0.8) * (p - f * 1.3) / 5.3 - vec2(time * 0.006, time * 0.013));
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
  gl_FragColor = vec4(col, alpha);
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
uniform vec3 top, horizon, glow, sunDir, sunColor;
uniform float time;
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
    vec2 uv = d.xz / (d.y + 0.12);
    // two decks of painted clouds drifting at different speeds
    vec4 hi = texture2D(tClouds, uv * 0.11 + vec2(time * 0.0016, time * 0.0007));
    vec4 lo = texture2D(tClouds, mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.055 + vec2(time * 0.0028, 0.3));
    float fade = smoothstep(0.0, 0.18, d.y);
    vec3 tintHi = mix(hi.rgb, glow, exp(-up * 5.0) * 0.5) + sunColor * pow(s, 8.0) * 0.3;
    vec3 tintLo = mix(lo.rgb, glow, exp(-up * 5.0) * 0.5) + sunColor * pow(s, 8.0) * 0.3;
    col = mix(col, tintHi, hi.a * 0.4 * fade);
    col = mix(col, tintLo, lo.a * 0.9 * fade);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

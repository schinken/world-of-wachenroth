/**
 * @fileoverview GLSL for the ground, the water and the sky.
 */

// Ground: added to the Lambert material's fragment shader before main().
export const GROUND_PARS = /* glsl */ `
uniform sampler2D tGrass, tDirt, tRockTop, tRockSide, tCrop, tForest, tRed, tNoise;
uniform sampler2D tSplatA, tSplatB, tTint;
uniform vec2 mapSize;
varying vec3 vWorld;
varying vec3 vUp;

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

// Ground: replaces <map_fragment>, sets diffuseColor from the splat maps.
export const GROUND_MAIN = /* glsl */ `
{
  vec2 P = vWorld.xz;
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

  vec3 grass = tile(tGrass, P / 6.0, k).rgb * tint * 0.9;
  // dry steppe grass towards the mountains
  float dry = smoothstep(260.0, -40.0, inner + (n1.y - 0.5) * 260.0);
  grass = mix(grass, grass * vec3(1.45, 1.12, 0.5) + vec3(0.06, 0.03, 0.0), dry);
  // ochre and deep green patches, as in a painted meadow
  grass = mix(grass, grass * vec3(1.25, 1.08, 0.62), smoothstep(0.55, 0.8, n1.w) * 0.6);
  grass = mix(grass, grass * vec3(0.8, 0.95, 0.85), smoothstep(0.45, 0.2, n1.w) * 0.5);
  vec3 dirt = tile(tDirt, P / 6.5, k).rgb;
  // roads are worn darker along their edges
  dirt *= 1.0 - 0.22 * (1.0 - smoothstep(0.3, 0.85, A.r)) * step(0.02, A.r);
  vec3 yard = dirt * vec3(1.08, 1.0, 0.9);
  vec3 bank = mix(dirt * vec3(1.25, 1.15, 0.9), tile(tDirt, P / 3.1, k).rgb * vec3(1.4, 1.3, 1.05), 0.5);
  // the furrows' direction, not blended between neighbouring fields
  float ang = texelFetch(tSplatB, ivec2(clamp(suv, 0.0, 1.0) * vec2(textureSize(tSplatB, 0) - 1)), 0).g * 3.14159;
  mat2 turn = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  // gradients without the turn: a field's border must not blur the furrows
  vec4 c = textureGrad(tCrop, turn * P / 11.0, turn * dFdx(P) / 11.0, turn * dFdy(P) / 11.0);
  vec3 crop = c.rgb * mix(vec3(1.0), tint * 1.1, c.a);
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

  // rock on the steep slopes, projected from three sides
  vec3 n = normalize(vUp);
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
  diffuseColor.rgb = col;
}
`;

export const WATER_VERTEX = /* glsl */ `
attribute float depth;
attribute vec2 flow;
varying vec3 vPos;
varying float vDepth;
varying vec2 vFlow;
#include <fog_pars_vertex>
void main() {
  vPos = position;
  vDepth = depth;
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
varying vec3 vPos;
varying float vDepth;
varying vec2 vFlow;
#include <fog_pars_fragment>
void main() {
  vec2 p = vPos.xz;
  vec2 f = vFlow * time;
  vec4 a = texture2D(ripples, (p - f) / 9.0 + vec2(time * 0.011, time * 0.004));
  vec4 b = texture2D(ripples, mat2(0.8, -0.6, 0.6, 0.8) * (p - f * 1.3) / 5.3 - vec2(time * 0.006, time * 0.013));
  vec3 nrm = normalize(vec3((a.x + b.x - 1.0) * 0.7, 1.0, (a.y + b.y - 1.0) * 0.7));
  vec3 v = normalize(cameraPosition - vPos);
  float fres = pow(1.0 - max(dot(nrm, v), 0.0), 3.0);
  vec3 col = mix(shallow, deep, smoothstep(0.1, 1.8, vDepth));
  col = mix(col, skyColor, 0.04 + fres * 0.45);
  // painted ripple lines where the two layers of waves meet
  float line = smoothstep(0.045, 0.0, abs(a.a - b.a));
  col += line * vec3(0.55, 0.7, 0.75) * 0.22;
  vec3 r = reflect(-sunDir, nrm);
  float spec = pow(max(dot(r, v), 0.0), 90.0);
  col += sunColor * spec * 1.6;
  // foam where the water meets the shore
  float foam = smoothstep(0.32, 0.0, vDepth + (a.a + b.a - 1.0) * 0.25);
  float lace = smoothstep(0.6, 0.1, vDepth) * smoothstep(0.03, 0.0, abs(a.a - 0.5 - vDepth * 0.2)) * 0.5;
  col = mix(col, vec3(0.9, 0.95, 0.93), clamp(foam + lace, 0.0, 1.0) * 0.85);
  float alpha = mix(0.55, 0.9, smoothstep(0.0, 1.4, vDepth));
  alpha = max(alpha, foam * 0.9) * smoothstep(-0.02, 0.06, vDepth);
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
uniform sampler2D tNoise;
varying vec3 vDir;

float clouds(vec2 uv) {
  return texture2D(tNoise, uv * 0.028).r * 0.62 + texture2D(tNoise, uv * 0.085).g * 0.26
       + texture2D(tNoise, uv * 0.3).b * 0.12;
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  float s = max(dot(d, sunDir), 0.0);
  vec3 col = mix(horizon, top, pow(up, 0.55));
  // a warm band along the horizon, warmest towards the sun
  col = mix(col, glow, exp(-up * 9.0) * (0.55 + 0.45 * s));
  col += sunColor * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.35 + smoothstep(0.9993, 0.9997, s) * 2.0);
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.1) + vec2(time * 0.01, time * 0.004);
    float c = clouds(uv);
    float c2 = clouds(uv + sunDir.xz * 0.35);
    float cov = smoothstep(0.5, 0.66, c);
    // thick clouds are grey underneath, their edges towards the sun bright
    float dens = smoothstep(0.56, 0.8, c);
    float lit = clamp((c - c2) * 6.0 + 0.6, 0.0, 1.0);
    vec3 shade = mix(vec3(0.58, 0.6, 0.72), horizon, 0.3);
    vec3 cloud = mix(shade, vec3(1.0, 0.97, 0.92), lit) * (1.0 - dens * 0.18);
    cloud = mix(cloud, glow, exp(-up * 5.0) * 0.55);
    cloud += sunColor * pow(s, 10.0) * 0.4;
    col = mix(col, cloud, cov * smoothstep(0.0, 0.2, d.y) * 0.95);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

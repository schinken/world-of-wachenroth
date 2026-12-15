/**
 * Texture atlases for buildings. Each painter chooses the tile order and
 * paints the artwork. The atlas owns placement, clipping and tint encoding.
 */
import * as THREE from 'three';

// Pack left to right at the lowest available height. Reserve whole columns
// but keep the actual width in the UVs, inset to avoid bleeding at the edges.
export function createTileLayout(label, size, column) {
  const sky = new Array(size / column).fill(0);
  const tiles = {};

  function reserve(name, w, h) {
    const cols = Math.ceil(w / column);
    let best = -1;
    let top = Infinity;
    for (let c = 0; c + cols <= sky.length; c++) {
      const y = Math.max(...sky.slice(c, c + cols));
      if (y < top) {
        top = y;
        best = c;
      }
    }
    if (top + h > size) {
      throw new Error(`${label} full at ${name}`);
    }
    sky.fill(top + h, best, best + cols);
    const x = best * column;
    const k = 3;
    tiles[name] = [(x + k) / size, (top + k) / size, (x + w - k) / size, (top + h - k) / size];
    return [x, top, w, h];
  }

  return {tiles, reserve};
}

// Some painters draw paths on the mask and need it clipped too. The yard's
// ground markings keep real transparency and need no mask at all.
export function createAtlas(label, r, {size = 2048, column = 32, clipMask = false, transparent = false} = {}) {
  const {tiles, reserve} = createTileLayout(label, size, column);
  function context() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    return transparent ? canvas.getContext('2d') : canvas.getContext('2d', {willReadFrequently: true});
  }
  const g = context();
  const mk = transparent ? null : context();
  if (mk) {
    mk.fillStyle = '#000';
    mk.fillRect(0, 0, size, size);
  }
  const layers = clipMask && mk ? [g, mk] : [g];

  function mask(box, tint) {
    mk.fillStyle = tint ? '#fff' : '#000';
    mk.fillRect(...box);
  }

  function maskPath(tint, path) {
    mk.fillStyle = tint ? '#fff' : '#000';
    mk.beginPath();
    path(mk);
    mk.fill();
  }

  // Pair each place() with done() to restore the previous drawing state.
  function place(name, w, h, tint) {
    const box = reserve(name, w, h);
    if (tint !== undefined) mask(box, tint);
    for (const layer of layers) {
      layer.save();
      layer.beginPath();
      layer.rect(...box);
      layer.clip();
    }
    return box;
  }

  function done() {
    for (const layer of layers) layer.restore();
  }

  return {g, mk, r, tiles, place, done, mask, maskPath};
}

// The building shader reads alpha as a tint weight, from 128 (keep the
// painted colour) to 255 (apply the full vertex colour).
export function tintedPixels({g, mk}) {
  const {width, height} = g.canvas;
  const pixels = g.getImageData(0, 0, width, height).data;
  const mask = mk.getImageData(0, 0, width, height).data;
  for (let i = 3; i < pixels.length; i += 4) {
    pixels[i] = 128 + (mask[i - 3] >> 1);
  }
  return pixels;
}

export function atlasTexture(data, width, height) {
  const tex = new THREE.DataTexture(data, width, height);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function finishAtlas(surface) {
  const canvas = surface.g.canvas;
  if (!surface.mk) {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.flipY = false; // Rows from the top, like the tinted data textures.
    return {map, tile: surface.tiles};
  }
  const pixels = tintedPixels(surface);
  const map = atlasTexture(new Uint8Array(pixels.buffer), canvas.width, canvas.height);
  return {map, tile: surface.tiles, canvas};
}

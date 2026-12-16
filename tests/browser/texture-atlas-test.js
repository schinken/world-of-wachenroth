// Paint across the tile boundary to check clipping on both canvases.
const {createAtlas, finishAtlas} = await import('/src/buildings/texture-atlas.js');
const surface = createAtlas('test atlas', Math.random, {size: 64, clipMask: true});
surface.place('tinted', 32, 32);
surface.g.fillStyle = '#ff0000';
surface.g.fillRect(0, 0, 64, 64);
surface.mask([0, 0, 64, 64], true);
surface.maskPath(false, path => path.rect(0, 0, 8, 8));
surface.done();
surface.place('plain', 32, 32);
surface.g.fillStyle = '#0000ff';
surface.g.fillRect(0, 0, 64, 64);
surface.done();
const {map} = finishAtlas(surface);
const pixel = (x, y) => map.image.data.slice((64 * y + x) * 4, (64 * y + x + 1) * 4).join();
if (pixel(7, 7) !== '255,0,0,128' || pixel(8, 7) !== '255,0,0,255') {
  throw new Error('A painted detail should keep its own colour inside the mask path');
}
if (pixel(31, 31) !== '255,0,0,255' || pixel(32, 31) !== '0,0,255,128' || pixel(0, 32) !== '0,0,0,128') {
  throw new Error('Tile paint or tint leaked into a neighbour');
}

const ground = createAtlas('yard atlas', Math.random, {size: 64, transparent: true});
ground.place('track', 32, 32);
ground.g.fillRect(0, 0, 64, 64);
ground.done();
const {map: marks} = finishAtlas(ground);
if (marks.flipY || marks.image !== ground.g.canvas || ground.g.getImageData(32, 0, 1, 1).data[3] !== 0) {
  throw new Error('Yard markings should keep their orientation and transparency');
}

// Village bricks have black bevels over an already shaded fill.
const {bevel, shade} = await import('/src/buildings/paint/brushes.js');
const brick = createAtlas('brick', Math.random, {size: 32});
bevel(brick, 0, 0, 32, 32, shade('#c86432', 1), 2);
const red = (x, y) => brick.g.getImageData(x, y, 1, 1).data[0];
if (red(16, 16) !== 200 || Math.abs(red(16, 1) - 40) > 1 || Math.abs(red(16, 31) - 30) > 1) {
  throw new Error('Village brick shading changed');
}

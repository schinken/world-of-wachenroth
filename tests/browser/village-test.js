// The shop, kindergarten and hall use their own buildings and collision bounds.
const village = await import('/src/buildings/landmark-village.js');
const {Vector3} = await import('three');
for (const point of [world.POI.shop, [1442, 754], world.POI.hall]) {
  const b = world.buildingAt(...point);
  if (!b?.claimed || !Number.isFinite(b.top)) throw new Error(`Missing village building at ${point}`);
}

const [x, y] = world.POI.shop;
const shop = world.buildingAt(x, y);
if (!shop.open || !shop.walls.length) throw new Error('Shop has no walkable interior');
village.update(x, y);
const head = new Vector3(x, world.groundAt(x, y) + 2.2, y);
const camera = head.clone();
camera.z -= 30;
village.clampCamera(head, camera);
if (!world.pip(camera.x, camera.z, shop.p)) throw new Error('Camera passed through the back of the shop');

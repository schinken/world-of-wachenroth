// Two players can look alike while moving and changing equipment independently.
const {makeOrc, makeVillager, makeWolf, makeMaggot, makeCritter, animate, strike, dress, hold, lod, FAR} = await import('/src/actors.js');
const hero = makeOrc();
const other = makeOrc();
if (hero.near !== other.near || hero.far !== other.far || hero.mesh.material !== other.mesh.material) {
  throw new Error('Matching orcs should reuse both meshes and the painted material');
}

const idleHand = other.b.handR.quaternion.clone();
strike(hero);
animate(hero, 0.1, 3);
if (hero.b.handR === other.b.handR || !other.b.handR.quaternion.equals(idleHand)) {
  throw new Error('Animating one orc changed the other orc’s pose');
}

const [axe] = hero.gear;
if (axe.skeleton !== hero.mesh.skeleton || other.gear[0].skeleton !== other.mesh.skeleton) {
  throw new Error('Equipment should follow its owner’s skeleton');
}
dress(hero, []);
if (axe.parent || other.gear[0].parent !== other.root) {
  throw new Error('Unequipping one orc should leave the other equipped');
}

hold(hero, 'mug');
const mug = hero.held;
if (mug.parent !== hero.b.handR) throw new Error('The mug should follow the right hand');
lod(hero, FAR + 1);
if (hero.mesh.geometry !== hero.far || mug.visible || other.mesh.geometry !== other.near) {
  throw new Error('Only the distant orc should switch to the simpler model and hide held items');
}
lod(hero, FAR);
if (hero.mesh.geometry !== hero.near || !mug.visible) throw new Error('Close-up detail was not restored');
hold(hero, null);
if (mug.parent) throw new Error('The mug should detach from the hand');

// Each movement family must catch up on skipped frames at a distance.
for (const actor of [makeVillager({}), makeWolf(), makeMaggot(), makeCritter('rabbit'), makeCritter('crow')]) {
  const start = actor.time;
  lod(actor, FAR + 1);
  animate(actor, 0.05, 3);
  if (actor.time !== start) throw new Error(`${actor.kind} updated on a skipped frame`);
  animate(actor, 0.05, 3);
  if (actor.time !== start + 0.1) throw new Error(`${actor.kind} lost time between poses`);
  if (actor.kind === 'crow' && !(actor.air > 0)) throw new Error('A fast crow should take off');
}

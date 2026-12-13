// node tools/shot.js --js "$(cat tests/browser/combat-test.js)" --out shots/combat.png
// Run in a single frame so cooldowns and regeneration cannot move between clicks.
const {me, mobs, bar} = wow;
const boar = mobs.find(m => m.kind === 'boar' && !m.dead);
const press = i => document.getElementById('bar').children[i].click();
Object.assign(boar, {hp: 1000, maxHp: 1000, state: 'idle'});
Object.assign(me, {target: boar, x: boar.x - 15, y: boar.y, rage: 20});
press(1);
if (!me.auto || !me.chase || me.rage !== 20 || me.strikeCd > 0 || boar.hp !== 1000) {
  throw new Error('An out-of-range heavy blow should only start the chase');
}
me.x = boar.x - 1;
press(1);
const after = boar.hp;
if (after >= 1000 || me.rage !== 0 || me.strikeCd !== 4 || me.gcd !== 1.5) {
  throw new Error('Heavy blow did not hit and spend its cost');
}
me.rage = 20;
press(1);
if (me.rage !== 20 || boar.hp !== after) {
  throw new Error('Heavy blow ignored its cooldown');
}

me.gcd = 0;
me.spells.push('flame', 'might');
bar[4] = ['spell', 'flame'];
bar[5] = ['spell', 'might'];
press(4);
if (boar.hp >= after || me.mana !== me.maxMana - 25 || me.cds.flame !== 8 || me.cast) {
  throw new Error('Instant fire should hit immediately and spend mana once');
}
me.gcd = 0;
me.mana = me.maxMana;
press(5);
if (me.buffs.might !== 60 || me.mana !== me.maxMana - 30) {
  throw new Error('A friendly spell with a beast selected should buff the hero');
}
me.gcd = 0;
press(3);
if (me.cast?.at !== boar || me.cds.bolt > 0 || me.mana !== me.maxMana - 30) {
  throw new Error('Lightning should reserve its target and spend mana only on release');
}
return 'combat actions ok';

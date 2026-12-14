// A single award can cross multiple levels. Check the feedback and save
// synchronously before any floating numbers disappear or regeneration starts.
const {me, gainXp} = wow;
gainXp(455);
const saved = JSON.parse(localStorage.getItem('world-of-wachenroth'));
if (me.level !== 3 || me.xp !== 5 || saved.level !== 3 || saved.xp !== 5 || !saved.tips.seen.includes('spells')) {
  throw new Error('The level 3 milestone and remaining experience should persist');
}
const chat = document.getElementById('chat').textContent;
const second = chat.indexOf('Stufe 2 erreicht');
const third = chat.indexOf('Stufe 3 erreicht');
if (second < 0 || third <= second || document.querySelector('#banner b').textContent !== 'Stufe 3') {
  throw new Error('Report every level in order and leave the final level on the banner');
}
const numbers = document.querySelectorAll('#plates .float.xp');
if (numbers.length !== 1 || numbers[0].textContent !== '+455 EP') {
  throw new Error('Show the whole award once');
}

const death = document.getElementById('dead');
Object.assign(me, {dead: true, hp: 0, rage: 25});
me.model.fallen = 1;
death.hidden = false;
const [x, y] = world.freeSpot(...world.POI.cemetery, 0.7);
death.querySelector('button').click();
if (me.dead || me.rage || me.hp !== Math.round(me.maxHp * 0.6) || me.x !== x || me.y !== y) {
  throw new Error('Revive at the cemetery with partial health and no rage');
}
if (me.model.fallen || !death.hidden || !document.getElementById('chat').textContent.includes('Du erwachst am Friedhof.')) {
  throw new Error('Restore the model, hide the death screen and report the revival');
}
return 'level feedback and respawn ok';

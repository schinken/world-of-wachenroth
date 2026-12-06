// Writes server/spawns.json: free spawn spots in each beast den and the
// gathering spots, found on the game's own map in a headless Chrome.
//
//   node tools/export-spawns.js
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

// Runs in the game page: about 4 spots per beast, found like inDen() does,
// and the item spots of this load (the sword stays in the game).
const PAGE = `
  const r = v => Math.round(v * 10) / 10;
  const dens = wow.DENS.map(d => ({
    kind: d.kind, x: d.x, y: d.y, r: d.r, n: d.n, levels: d.levels, quest: d.quest,
    spots: Array.from({length: 4 * d.n}, () => wow.inDen(d).map(r)),
  }));
  // a herb may grow again anywhere in its patch: eight spots to choose from
  const items = wow.items.filter(i => i.what !== 'sword').map((i, k) => ({
    id: k + 1, what: i.what, x: r(i.x), y: r(i.y),
    ...(i.den?.roam ? {spots: Array.from({length: 8}, () => wow.inDen(i.den).map(r))} : {}),
  }));
  return {dens, items};
`;

fs.mkdirSync(path.join(root, 'shots'), {recursive: true});
const out = execFileSync('node', ['tools/shot.js', '--js', PAGE, '--out', 'shots/spawns.png'], {cwd: root, encoding: 'utf8'});
const line = out.split('\n').find(l => l.startsWith('{'));
if (!line) {
  console.error(out);
  process.exit(1);
}
const {dens, items} = JSON.parse(line);
// one den or item per line, so a new export reads well in a diff
const text = `{"dens": [\n${dens.map(d => `  ${JSON.stringify(d)}`).join(',\n')}\n], "items": [\n${items
  .map(i => `  ${JSON.stringify(i)}`)
  .join(',\n')}\n]}\n`;
fs.writeFileSync(path.join(root, 'server/spawns.json'), text);
console.log(`server/spawns.json: ${dens.map(d => `${d.spots.length} ${d.kind}`).join(', ')}, ${items.length} items`);

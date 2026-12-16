// Keep the Rust build self-contained, including in the server-only Docker context.
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {SLOTS} from '../src/data/items.js';
import {GUILD} from '../src/data/npcs.js';
import {SPELLS} from '../src/data/spells.js';
import {BAG_MAX, BAG_SLOTS, STACK} from '../src/game/bag.js';
import {MAX_LEVEL} from '../src/game/progression.js';
import {BAR_SIZE} from '../src/game/spellbook.js';
import {BUILD, VERSION} from '../src/multiplayer/protocol.js';

export const serverRules = {
  build: BUILD,
  version: VERSION,
  maxLevel: MAX_LEVEL,
  guild: GUILD.name,
  friendlySpells: SPELLS.filter(spell => spell.friendly).map(spell => spell.id),
  gearSlots: SLOTS.map(([slot]) => slot),
  bagSlots: BAG_SLOTS,
  bagMax: BAG_MAX,
  stack: STACK,
  barSize: BAR_SIZE,
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../server/src/rules.json', import.meta.url), JSON.stringify(serverRules, null, 2) + '\n');
}

// Keep the Rust build self-contained, including in the server-only Docker context.
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {BEASTS, beastProfile, denLevels} from '../src/data/beasts.js';
import {SLOTS} from '../src/data/items.js';
import {GUILD} from '../src/data/npcs.js';
import {SPELLS} from '../src/data/spells.js';
import {BAG_MAX, BAG_SLOTS, STACK} from '../src/game/bag.js';
import {FURY, LEASH} from '../src/game/beasts.js';
import {MAX_LEVEL} from '../src/game/progression.js';
import {GUILD_QUEST} from '../src/game/quest-log.js';
import {BAR_SIZE} from '../src/game/spellbook.js';
import {BUILD, VERSION} from '../src/multiplayer/protocol.js';

function beastRules(kind) {
  const {hp, bite, aggro, run, roam, respawn, size, boss} = beastProfile(kind);
  return {levels: denLevels({kind}), hp, bite, aggro, run, roam, respawn, size, boss};
}

export const serverRules = {
  build: BUILD,
  version: VERSION,
  maxLevel: MAX_LEVEL,
  guild: GUILD.name,
  guildQuest: GUILD_QUEST,
  friendlySpells: SPELLS.filter(spell => spell.friendly).map(spell => spell.id),
  gearSlots: SLOTS.map(([slot]) => slot),
  bagSlots: BAG_SLOTS,
  bagMax: BAG_MAX,
  stack: STACK,
  barSize: BAR_SIZE,
  leash: LEASH,
  fury: FURY,
  beasts: Object.fromEntries(Object.keys(BEASTS).map(kind => [kind, beastRules(kind)])),
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../server/src/rules.json', import.meta.url), JSON.stringify(serverRules, null, 2) + '\n');
}

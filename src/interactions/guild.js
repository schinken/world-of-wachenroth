import * as binds from '../binds.js';
import * as hud from '../hud.js';
import {GUILD} from '../data/npcs.js';
import {hasGuild} from '../game/quest-log.js';
import * as sfx from '../audio/sfx.js';

// What the Schwallclub says in guild chat now and then.
const GUILD_TALK = [
  ['Pasi', 'Wer kommt heut Abend auf a K1 vorbei?'],
  ['Mara', 'In der Marktschänke is des Fass grad frisch o’gstochen.'],
  ['Michi', 'Hat irgendwer meine Hühner g’sehn? Scho wieder ausgebüxt.'],
  ['Bernhard', 'Wer an Dampfbuggy kaputt hat: ab in die Werkstatt.'],
  ['Josef', 'Brauch no zwei Mann für’n Maibaum. Freiwillige?'],
  ['Rainer', 'Die Wildsäu werden immer frecher. Haltet die Augen offen.'],
  ['Pasi', 'Perkele! Der Keiler hat mir mei Seidla umg’schmissen.'],
  ['Mara', 'Kerwa is nimmer weit. Wer hilft beim Zelt?'],
  ['Michi', 'Mama Doris fragt, wer ihr Kuchenblech hat.'],
  ['Bernhard', 'Der Röckelein-Mischer qualmt scho wieder wie a Drache.'],
];

export function createGuild(player) {
  let guildClock = 30;

  /** @return {boolean} Whether the hero is in the Schwallclub. */
  const inGuild = () => hasGuild(player.log);

  /**
   * A line in guild chat, from a member (random if not given).
   * @param {string} text
   * @param {string=} who
   */
  function guildSay(text, who) {
    const name = who || GUILD.members[(Math.random() * GUILD.members.length) | 0][0];
    hud.log(`[Gilde] [${name}]: ${text}`, 'guild');
  }

  function celebrateQuest(joinedGuild) {
    if (joinedGuild) {
      joinGuild();
    } else if (inGuild() && Math.random() < 0.5) {
      guildSay(['GZ zur Quest!', 'Sauber!', 'Des hast fei gut g’macht.'][(Math.random() * 3) | 0]);
    }
  }

  /** The hero joins the Schwallclub. */
  function joinGuild() {
    sfx.play('guild');
    hud.log(`Du bist der Gilde <${GUILD.name}> beigetreten.`, 'guild');
    hud.banner(`<${GUILD.name}>`, `Willkommen in der Gilde! (${binds.label(binds.code('guild'))}: Mitglieder)`);
    setTimeout(() => guildSay(`Servus ${player.name}! Willkommen im Club!`, 'Mara'), 2000);
    setTimeout(() => guildSay('Perkele! Die erste Runde geht auf dich.', 'Pasi'), 4500);
  }

  /**
   * Guild chat now and then.
   * @param {number} dt
   */
  function update(dt) {
    if (!inGuild() || (guildClock -= dt) > 0) {
      return;
    }
    guildClock = 60 + Math.random() * 90;
    const [who, text] = GUILD_TALK[(Math.random() * GUILD_TALK.length) | 0];
    guildSay(text, who);
  }

  function celebrateLevel() {
    if (inGuild()) {
      setTimeout(
        () => guildSay(['Gratz!', 'GZ! Des gibt a Runde!', 'Perkele, scho wieder a Stufe!'][(Math.random() * 3) | 0]),
        1500 + Math.random() * 2000,
      );
    }
  }

  return {
    name: () => (inGuild() ? GUILD.name : ''),
    roster: () => hud.roster(inGuild() ? GUILD : null),
    celebrateQuest,
    celebrateLevel,
    update,
  };
}

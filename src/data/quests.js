import {OPENING} from './quests/opening.js';
import {VILLAGE} from './quests/village.js';
import {NEIGHBORS} from './quests/neighbors.js';
import {TRADITIONS} from './quests/traditions.js';
import {WORKSHOP} from './quests/workshop.js';
import {FESTIVALS} from './quests/festivals.js';

// The quests. A goal is killing (`kill`) or picking up (`collect`) n of
// something, or just going to see somebody (`talk`): with an ender other
// than the giver, that is carrying something to them. `deliver` brings one
// of something to each of several people (`to`); its progress is a bit per
// person, so each counts once. A `collect` goal may take something to deal
// with each find (`with`: water for a fire), picked up in the world too.
// What a trader sells counts as found when it is bought. Besides `xp` a
// quest may pay `copper`.
// The order here is also the order of offers from the same villager.
export const QUESTS = [...OPENING, ...VILLAGE, ...NEIGHBORS, ...TRADITIONS, ...WORKSHOP, ...FESTIVALS];

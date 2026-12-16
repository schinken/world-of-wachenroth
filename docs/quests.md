# Quests: what every quest must do

Rules we agreed on while building quests. Check a new quest against all of them.

Define villagers in [npcs.js](../src/data/npcs.js) and add quests to the
[quest groups](../src/data/quests/) in the order used by [quests.js](../src/data/quests.js).
The [quest log](../src/game/quest-log.js) tracks progress by quest ID across saves.

## Where to go and what is there

1. **Who a quest sends you to is there.** Beasts or people of a quest stand at their spot while
   you, or anyone online, has the quest (a den with `quest` in `DENS`, `src/data/spawns.js`; the server wakes
   them from the players' `phase` messages).
2. **The spot tells its story.** Put things from the quest's text where it happens, so the place
   is recognisable from afar: the lads from Höchstadt camp by the broken-down tractor and the
   stolen maypole. Such props may stand there all the time.
3. **Seen is not taken.** A quest's things may be visible without the quest, but they can be
   picked up, looted or bought only while a quest under way wants them (see `wantsItem()` in
   `src/game/gathering.js`). Examples include
   the maypole, the thieves' loot, the linen, N.O.S. at the Grönert's. A quest's things cannot be
   sold or thrown away, and hand-in takes them out of the bag.
4. **The task says where, in words players know.** Name real places and landmarks, with
   direction: "auf der Wiese östlich vom ehemaligen Getränke Braun in Kleinwachenroth". What a
   quest wants shows on the minimap.
4a. **One quest at a time from each giver.** A giver offers the next quest only once theirs is
   finished (`canTake()` in src/game/quest-log.js), like in WoW.

## Places and people

5. **Real places come from coordinates.** GPS to map metres:
   `x = (lon − 10.695) · 71926`, `y = (49.759 − lat) · 111206` (bbox in
   grand-theft-wachenroth's tools/osm2map.py). Check the spot is free on the map (red is blocked)
   before putting someone there.
6. **Quest givers are placed with `at`**, never by house number. A villager who becomes a quest
   giver leaves `CAST` in src/ambient/cast.js, or they show twice.
7. **Real names for real places**, the way locals say them (der ehemalige Getränke Braun,
   Ebrachtalhalle, Gasthof Linsner). Our own names for things borrowed from other games
   (Stammtischstein, not Ruhestein).

## Adding a new kind of beast or gathering spot

- Define its rules in `src/data/beasts.js` or `src/data/gatherables.js`.
- Add its model factory under the same key in `src/rendering/beast-models.js`
  or `src/rendering/gatherable-models.js`.
- Give it a place in `DENS` or `ITEM_DENS` in `src/data/spawns.js`. The quest
  goal uses the same key for kills or gathering. For a drop, use the item key.

## Items and rewards

- Define items, shop stock and recipes in [items.js](../src/data/items.js).
  Use the item IDs in [drops.js](../src/data/drops.js) for regular drops. Set
  `questDrop` in [beasts.js](../src/data/beasts.js) for quest-specific drops.
- `src/game/quest-log.js` tracks objectives. Use `src/game/quest-actions.js` to update the hero and
  the log together. All delivery items must fit before acceptance. A recipient can accept
  multiple deliveries at once. Apply XP, coins and items before saving a completed quest.
- `src/interactions/conversation.js` handles deliveries before showing quest offers or
  trading options. After a hand-in it checks for another quest from the same villager.
- `src/game/looting.js` checks quest goals when rolling drops and credits an item only
  once it fits in the bag. `src/game/trade.js` filters shop stock by the same goals.
- `src/game/gathering.js` checks the requirements again when a cast finishes or the server
  confirms a pickup. Herbs and water go into the bag. Other gathering spots advance the
  quest counter directly. A goal with `with: 'wasser'` consumes one bucket per success.

## Online

8. **Keep the server's spawn IDs stable.** Append new gathering spots and dens to
   `server/spawns.json` by hand. Continue numbering after the last ID. The full
   export rerolls all positions. For a new beast kind, run `node tools/export-rules.js`
   and add a stat example to `server/tests/beast-stats.json` as described in
   [Beasts on the server](multiplayer.md#beasts-on-the-server).
9. **Server first:** push and redeploy the server commit before the game commit goes live.

## Checks

10. Add the quest to QUESTS.md (tests/unit/quest-chain-check.js fails without it) and to the play-through in
    tests/unit/quest-chain-check.js. Test inventory and reward changes in `tests/unit/quest-actions-check.js`
    and gathering in `tests/unit/gathering-check.js`. Test quest drops in `tests/unit/looting-check.js`
    and purchases in `tests/unit/trade-check.js`. Cover rules 1–3 for a new kind of quest in tests/browser/quests-test.js.
    Look at the spot in a screenshot (`node tools/shot.js --page "index.html?hour=13"`).

## Ideas not built yet

Ranked, from research on Wachenroth, the Schwallclub and Grand Theft Wachenroth (December 2026).

- **Die roten Krebse** (Brigitte): kill invasive Signalkrebse in the Reiche Ebrach, collect their
  claws. The village arms show two red crabs. New beast kind.
- **Laterne, Laterne** (Kunni): collect lanterns blown along the Hauptstraße, then to the
  Kommandant at the Martinsfeuer by the mill. From GTW `martin`.
- **Weihnachtsmarkt an der Mühle** (new Nikolaus): deliver presents to Kunni, Michi and Gerda;
  boar meat for the sausage stand.
- **Heizöl** (new tanker driver): deliver oil cans to Gerda, Herbert and the Wirtin. From GTW.
- **Der Winter kommt** (Förster): beat wood thieves, collect the logs. New beast kind. From GTW.
- **Koppel of Rock** (new organiser on the Koppel): passes for three bands at the Linsner, the
  inn and the mill. From GTW.
- **Zimmerlautstärke** (Brigitte): borrow Bernhard's Zerstampfer, quiet the rockers at the
  Toxicity. New beast kind. From GTW.
- **Wachos Horn** (Rainer): will-o'-the-wisps at the cemetery drop the watchman's horn from the
  village arms. New beast kind.
- **Lucky XMAS** (Rainer): fetch a fir from the Christmas tree farm, guarded by dogs. From GTW.
- **Dünger** (Grönert): fertiliser sacks fallen off a trailer on the way to the orchard. From GTW.
- **Noten für die Blaskapelle** (new conductor at the Ebrachtalhalle): sheet music blown about.

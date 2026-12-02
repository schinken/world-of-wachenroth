# World of Wachenroth

A small fantasy role-playing game in 3D, set in Wachenroth, a market village in
the Steigerwald in Upper Franconia. You play an orc who turns up in the village.
The villagers have work for you: wild boars on the meadows, wolves in the woods,
wheat for the baker, carp for the inn, and an old tusker behind the mill.

The game speaks German.

## Play

**In the browser:** https://schinken.github.io/world-of-wachenroth/

Locally:

```sh
npm install
npm run serve   # python3 -m http.server 8790
```

Open http://localhost:8790. While developing there is no build step: three.js
comes from a CDN through an import map. `npm run build` bundles the game and
three.js into `_site/`, which GitHub Pages serves after every push to master.

| Key              | Does                                  |
| ---------------- | ------------------------------------- |
| W A S D          | run                                   |
| Shift            | sprint                                |
| drag the mouse   | turn the camera (right drag: turn you) |
| wheel            | zoom                                  |
| click            | pick a target                         |
| right click      | attack, talk, gather                  |
| 1 / 2 / 3 / 4    | attack, heavy blow, bandage, lightning |
| Tab              | nearest enemy                         |
| F                | talk, gather, get into or off a parked machine |
| M                | big map, and back                     |
| L                | quest log                             |
| G                | guild                                 |
| O                | who is online                         |
| Space            | jump                                  |
| Esc              | close a window, drop the target, else the settings |

Every key but Esc, Enter and the mouse can be set anew in the settings (Esc,
or the gear by the minimap); `src/binds.js` keeps them.

The game saves itself in the browser's localStorage: the hero under
`world-of-wachenroth` (name, level, experience, place, quest log), the volume
under `wow-volume`, the keys under `world-of-wachenroth-keys`.
Nothing of it is on the server, so another browser starts anew.

## Fighting

As in the old World of Warcraft: pick a beast (click or Tab), then right
click it or press 1. The hero runs up to it and swings every 2.2 s by
himself while it is in reach (about 4.4 m); a key whose number is red is out
of reach. Bitten with nothing picked, he picks the biter and hits back.
Swings and bites build rage; 2 spends 20 of it on a heavy blow. 4 casts a
bolt of lightning: stand still for 1.5 s, it strikes up to 30 m away and
is ready again after 6 s. `tools/fight-test.js` plays this.

## Quests

1. **Ein Fremder in Wachenroth**: Flo sends you to the butcher.
2. **Wildschweinplage**: kill 10 boars south of the village.
3. **Ohne Mehl koa Brezn**: 8 sheaves of wheat for the baker.
4. **Aischgründer Karpfen**: 5 carp from the pond for the inn.
5. **Die Wölfe vom Steigerwald**: 6 wolves for the forester.
6. **Der Alte Keiler**: the elite boar behind the mill.

On the side: **Maden im Sandkasten**: slay 8 maggot worms in the kindergarten's garden.

To grind: beasts all round the village, stronger the farther out. Bucks in
the fields north of it (levels 4–6), south (7–9), east (5–7), west (3–5) and
far west (10–13); boars in the north-west (3–5), the south-east (8–10) and
the far south-east (16–19); wolves in the north-east (6–8), the south-west
(11–14) and the far west (14–17). Every beast is back 25 s after it fell;
`DENS` in `src/main.js` lists them and `node tools/export-spawns.js` writes
their places for the server.

The game has its own day of two hours (`DAY_MINUTES` in `src/daylight.js`):
day, dusk, a night with moon and stars, dawn, the same hour for everybody.
By night the lanterns and fires shine on the ground and the machines' lamps
ahead of them.
`?hour=22.5` in the address stops the clock at an hour. The minimap shows the things
a quest wants as yellow dots.

`favicon.svg` is the game's sign, `og.jpg` the picture a shared link shows:
the title screen at 1200x630 with the sign on it. To make it anew:

```
node tools/shot.js --title --size 1200x630 --page "index.html?hour=17" --out og.png --js "document.getElementById('menu').hidden = true; document.querySelector('#title .keys').hidden = true; const img = new Image(); img.src = '/favicon.svg'; img.width = img.height = 170; img.style.filter = 'drop-shadow(0 6px 16px rgba(0,0,0,.7))'; document.getElementById('title').prepend(img); await img.decode(); document.querySelector('#title p').style.fontSize = '28px';"
sips -s format jpeg -s formatOptions 85 og.png --out og.jpg && rm og.png
```

## Files

- `src/world.js`: hills, painted ground, houses with hide roofs, trees, palisades, ponds
- `src/props.js`: bridges, signposts, barrels, crates, wagons, boulders, braziers
- `src/actors.js`: the orc, villagers, boars, wolves and maggots
- `src/daylight.js`: sun, moon and the colours of the hour
- `src/quests.js`: villagers and quests; `tools/check.js` plays the chain (`npm run check`)
- `src/hud.js`: unit frames, action bar, minimap, quest log, dialogs
- `src/main.js`: fighting, beasts, camera, game loop
- `map.js`: map data, shared with [Grand Theft Wachenroth](https://github.com/schinken/grand-theft-wachenroth)

## Credits

Map data © OpenStreetMap contributors, ODbL. Buildings, trees, terrain and roof
colours: Bayerische Vermessungsverwaltung, www.geodaten.bayern.de, CC BY 4.0,
simplified.

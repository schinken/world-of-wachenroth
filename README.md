# World of Wachenroth

A small fantasy role-playing game in 3D, set in Wachenroth, a market village in
the Steigerwald in Upper Franconia. You play an orc who turns up in the village.
The villagers have work for you: wild boars on the meadows, wolves in the woods,
wheat for the baker, carp for the inn, and an old tusker behind the mill.

The game speaks German.

## Play

```sh
npm run serve   # python3 -m http.server 8790
```

Open http://localhost:8790. No build step: three.js comes from a CDN through an
import map.

| Key              | Does                                  |
| ---------------- | ------------------------------------- |
| W A S D          | run                                   |
| drag the mouse   | turn the camera (right drag: turn you) |
| wheel            | zoom                                  |
| click            | pick a target                         |
| right click      | attack, talk, gather                  |
| 1 / 2 / 3        | attack, heavy blow, bandage           |
| Tab              | nearest enemy                         |
| F                | talk to or gather what is closest     |
| Space            | jump                                  |

The game saves itself in the browser.

## Quests

1. **Ein Fremder in Wachenroth**: Flo sends you to the butcher.
2. **Wildschweinplage**: kill 10 boars south of the village.
3. **Ohne Mehl koa Brezn**: 8 sheaves of wheat for the baker.
4. **Aischgründer Karpfen**: 5 carp from the pond for the inn.
5. **Die Wölfe vom Steigerwald**: 6 wolves for the forester.
6. **Der Alte Keiler**: the elite boar behind the mill.

## Files

- `src/world.js`: hills, painted ground, houses with hide roofs, trees, palisades, ponds
- `src/props.js`: bridges, signposts, barrels, crates, wagons, boulders, braziers
- `src/actors.js`: the orc, villagers, boars and wolves
- `src/quests.js`: villagers and quests; `tools/check.js` plays the chain (`npm run check`)
- `src/hud.js`: unit frames, action bar, minimap, quest log, dialogs
- `src/main.js`: fighting, beasts, camera, game loop
- `map.js`: map data, shared with [Grand Theft Wachenroth](https://github.com/schinken/grand-theft-wachenroth)

## Credits

Map data © OpenStreetMap contributors, ODbL. Buildings, trees, terrain and roof
colours: Bayerische Vermessungsverwaltung, www.geodaten.bayern.de, CC BY 4.0,
simplified.

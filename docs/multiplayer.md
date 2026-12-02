# Multiplayer

The game runs offline as before. On the title screen a player can instead join
a server. Then they see the other players move, can chat with them, and the
beasts and gathering spots are shared: the server owns them, everybody sees the
same boar, and when somebody else killed it you wait for it to come back.

Level, experience, quests and the saved game stay in each player's browser.
Not part of this: PvP, groups, accounts, protection against a modified client
beyond the limits below.

## Pieces

- `server/`: a Rust server (tokio, axum WebSockets, serde_json, tracing). It
  listens on `PORT` (default 7777) at path `/ws`, plain HTTP; TLS is done by
  nginx in front of it. It ships as a Docker image (`server/Dockerfile`) with
  `server/docker-compose.yml` that binds `127.0.0.1:7777`.
- `server/spawns.json`: where beasts and gathering spots are. Exported from the
  game by `tools/export-spawns.js` (it needs the game's map to find free spots),
  committed to the repo, baked into the image.
- `src/net.js`: the client side. `src/main.js` switches between its own beasts
  (offline) and the server's (online).

The public address is `wss://realm.world-of-wachenroth.de/ws`. The title
screen tries it: when it answers, the button reads "Beitreten" and joins it,
otherwise "Lokal spielen", and it shows how many play (asked again every
15 s). `?server=<url>` in the page address names another
server (for testing against `ws://localhost:7777/ws`). A page opened from
`localhost` or `127.0.0.1` stays off the public server unless `?server=` says so.

## Map and units

Map metres: x east, y south, as everywhere in the game. Angles (`face`) are the
game's: the model looks along (sin face, cos face) in map x, y. Heights are not
sent except a player's jump lift `z`; every client takes the ground height from
its own map.

## Messages

JSON text frames, one message per frame, each an object with a type `t`.
Numbers are sent rounded to 2 decimals. Unknown types are ignored by both sides.

### Client to server

| t | fields | when |
|---|---|---|
| `hello` | `name` (1–16 chars), `guild` ("" or "Schwallclub"), `level` (1–20), `version` (1) | first message, once |
| `move` | `x`, `y`, `z` (jump lift), `face`, `speed` (m/s, 0 when standing), `dead` (bool), `mount` (number, optional) | about 10 times a second while connected |
| `level` | `level` | after a level-up |
| `chat` | `text` (1–200 chars) | the player sends a line |
| `hit` | `mob` (id), `dmg` (int), `crit` (bool), `spell` (bool, optional) | the player's swing, Wuchtschlag or Blitzschlag (`spell: true`) lands |
| `gather` | `item` (id) | the player's gathering cast finished |

### Server to client

| t | fields | when |
|---|---|---|
| `info` | `players` (how many play), `max`, `build` | at once on every connection, before any `hello`; the title screen reads it and hangs up |
| `welcome` | `id` (this player's id), `players` (list of player objects), `mobs` (list of mob objects), `items` (list of item objects), `motd` (string), `build` (number) | right after a valid `hello` |
| `join` | `player` (player object) | somebody else joined |
| `leave` | `id` | somebody left |
| `players` | `list`: arrays `[id, x, y, z, face, speed, dead, mount]` | 10 times a second, everybody except the receiver |
| `level` | `id`, `level` | somebody levelled up |
| `chat` | `id`, `name`, `text` | anybody chatted (also echoed to the sender) |
| `mobs` | `list`: arrays `[id, x, y, face, speed, hp, state, tag]` | 10 times a second; only mobs that changed since the last tick, or all of them every 5 s |
| `mobhit` | `mob`, `by` (player id), `dmg`, `crit`, `hp` | a hit was applied |
| `bite` | `mob`, `target` (player id), `dmg` | a beast bit somebody; only the target loses health, everybody plays the animation |
| `kill` | `mob`, `by` (player id of the tag owner) | a beast died; only `by` gets experience and quest credit |
| `spawn` | `mob` (mob object) | a beast came back |
| `item` | `id`, `away` (bool) | a gathering spot was taken (`away: true`) or came back |
| `gathered` | `item` | to the gatherer only: the gather was accepted, give credit |
| `error` | `text` | e.g. bad hello, server full, too fast |

Player object: `{id, name, guild, level, x, y, z, face, speed, dead, mount}`.
`mount` is the machine the player rides: its place in the game's list of
machines (`VEHICLES` in `src/vehicles.js`, the same on every client) plus 1,
or 0 on foot. The server only passes it on.
Mob object: `{id, kind, level, maxHp, hp, x, y, face, state, tag}`;
`kind` is `boar`, `wolf`, `keiler`, `maggot` or `buck`; `state` is `idle`, `fight`, `home` or
`dead`; `tag` is the player id that owns the kill, or 0.
Item object: `{id, what, x, y, away}`; `what` is `sheaf`, `carp` or `keg`.
The sword of Randy's quest stays per player and is not on the server.

## Beasts on the server

Same rules and numbers as the offline game (`beastStats` and `moveBeasts` in
`src/main.js`):

- Stats by kind and level: max health `(40 + 22·level) · (keiler ? 3.5 :
  maggot ? 0.6 : 1)`, bite `[2 + 2·level, 4 + 3·level] · (keiler ? 1.3 :
  maggot ? 0.6 : 1)` rounded, aggro range boar 9, wolf 13, keiler 16, maggot
  3 m, run speed wolf 7.2, maggot 3.5 else 6.4 m/s, respawn keiler 60 else
  25 s, size keiler 1.6 else 0.8. A buck is like a boar. Levels: boar 1–3,
  wolf 3–5, keiler 6, maggot 2–3, or what the den says (`levels`, as the
  dens to grind in, up to 16–19), rolled anew on every spawn.
- `idle`: wait 2–7 s, walk at 1.6 m/s to a random point within 14 m of home
  (a maggot: 3 m, so it stays in the kindergarten's garden).
  A living player within aggro range whose level ≤ beast level + 4 starts a
  fight with the nearest such player (the beast's target).
- `fight`: run at run speed towards the target until within `2.4 + size − 0.4`
  m, then bite every 2 s (first bite after 0.6 s). Go `home` when the target
  is dead, gone, or the beast is more than 55 m from home.
- `home`: run at 11 m/s to home, health back to full, tag cleared, then
  `idle`.
- Being hit makes an idle beast fight the hitter. The first player to land a
  hit on a beast without a tag tags it.
- `dead`: after the respawn time a new beast spawns at a random spawn point of
  the same den (`spawn` message), full health, no tag.
- Ticks 10 times a second.

## Losing the server, and a newer one

The game takes the server for gone when the socket closes or nothing came
for 15 s. It plays on with its own beasts and tries again after 2, 4, 8 ...
60 s (a fifth more or less), at once when the tab shows again or the
browser is back online.

`build` in `welcome` is `BUILD` in `server/src/world.rs`; the game has its
own `BUILD` in `src/main.js`. Raise both together when a deploy of the
server needs the new game. A game that meets a higher build than its own
warns, saves and reloads the page after 10 s, at most once in five minutes
per tab, so a page that stays old does not reload for ever. The game is
pushed first and the server deployed after it, so the new game is there
when the old one reloads.

## Limits

The server checks what clients send and drops what does not fit (log it at
debug level):

- `hello`: name trimmed, 1–16 printable chars, no control characters; level
  1–20. At most `MAX_PLAYERS` (default 50) players.
- `move`: at most 20 per second; a jump of more than 15 m from the last
  position is ignored (but a respawn at the cemetery is allowed when the
  player was dead).
- `chat`: 1–200 chars, at most 1 line per second, 5 per 10 s.
- `hit`: the mob must be alive, within 8 m of the player (36 m for a `spell`), at most 1 hit per
  0.7 s, `dmg` ≤ `5 · (12 + 4·level) + 12` (a critical heavy blow with the sword).
- `gather`: the item must be there and within 8 m; it is away for 30 s.

## Logging

`tracing` with `RUST_LOG` (default `info`), one line per event, so the owner
can watch who plays:

- info: server start (port, spawns), join (id, name, guild, level, remote
  address from `X-Forwarded-For` or the socket), leave (id, name, minutes
  online), chat lines (name: text), kills (name killed kind level), level-ups,
  and every 60 s a summary: how many online and for each player name, level
  and position.
- warn: rejected hellos, kicked clients, malformed JSON in bulk.
- debug: dropped messages.

## Hosting

nginx in front (TLS by Let's Encrypt), proxying `/ws` to the container:

```nginx
location /ws {
    proxy_pass http://127.0.0.1:7777;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 3600s;
}
```

# Multiplayer

The game runs offline as before. On the title screen a player can instead join
a server. Then they see the other players move, can chat with them, and the
beasts and gathering spots are shared: the server owns them, everybody sees the
same boar, and when somebody else killed it you wait for it to come back.

The browser runs quests and awards experience. It keeps a local save and
sends the hero to the server during online play. See [Heroes on the server](#heroes-on-the-server)
for persistence and accounts.

## Pieces

- `server/`: a Rust server (tokio, axum WebSockets, serde_json, tracing). It
  listens on `PORT` (default 7777) at path `/ws`, plain HTTP; TLS is done by
  nginx in front of it. It ships as a Docker image (`server/Dockerfile`) with
  `server/docker-compose.yml` that binds `127.0.0.1:7777`.
- In `server/src/`, `main.rs` starts the HTTP service and world clock.
  `session.rs` manages WebSocket connections, login and save timing.
  `protocol.rs` defines incoming messages and validates player names.
  `db.rs` opens SQLite and shares the connection. In `db/`, `accounts.rs`
  handles login, `heroes.rs` reads and writes heroes, `metrics.rs` tracks
  trades and loot and reports totals, and `migrations.rs` updates the schema.
- `server/spawns.json`: where beasts and gathering spots are. Exported from the
  game by `tools/export-spawns.js` (it needs the game's map to find free spots),
  committed to the repo, baked into the image.
- [src/net.js](../src/net.js) routes incoming messages and sends movement.
  [transport.js](../src/multiplayer/transport.js) owns the WebSocket, server
  probes and timeouts. [players.js](../src/multiplayer/players.js) manages
  other players and their models, while [chat.js](../src/multiplayer/chat.js)
  handles chat input and speech bubbles. Players and beasts both use
  [interpolation.js](../src/multiplayer/interpolation.js) to smooth movement.
- [src/multiplayer/session.js](../src/multiplayer/session.js) handles joining,
  reconnecting and the server build check. On the first connection it loads
  the server hero, starts fresh for `hero: null`, or uses the local save if
  an older server omits `hero`. On reconnect it saves the hero played offline.
  Changing worlds cancels delayed hits and chain spells so they cannot affect
  a different beast with the same server ID.
- [src/multiplayer/messages.js](../src/multiplayer/messages.js) routes gameplay
  updates and applies combat and gathering results through the game actions
  wired in `src/main.js`.
- [src/multiplayer/world.js](../src/multiplayer/world.js) switches between local
  and shared beasts and gathering spots. It looks up server objects by ID and
  keeps the personal quest sword available in both modes.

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
| `hello` | `name` (1–16 chars), `guild` ("" or "Schwallclub"), `level` (1–20), `version` (1), `password` (optional, 4–128 chars), `save` (optional: the browser's hero, see below) | first message, once |
| `save` | `hero` (the hero, see below) | every 5 s, after important changes and when the page is hidden or left. The server writes at most every 2 s and flushes on leaving. |
| `loot` | `copper`, `items` (list of item ids) | the player took coins or an item from a corpse; only counted for the numbers |
| `sold` | `copper`, `items` (how many pieces) | the player sold to a trader; only counted |
| `phase` | `quests` (ids of quests under way that have beasts of their own) | on joining, and when such a quest is taken or handed in |
| `move` | `x`, `y`, `z` (jump lift), `face`, `speed` (m/s, 0 when standing), `dead` (bool), `mount` (number, optional) | about 10 times a second while connected |
| `level` | `level` | after a level-up |
| `look` | `gear` (up to 5 item ids, `[a-z_]`, 1–20 chars) | after welcome and when the gear changes |
| `chat` | `text` (1–200 chars) | the player sends a line |
| `hit` | `mob` (id), `dmg` (int), `crit` (bool), `spell` (bool, optional) | the player's swing, Wuchtschlag or Blitzschlag (`spell: true`) lands |
| `gather` | `item` (id) | the player's gathering cast finished |

### Server to client

| t | fields | when |
|---|---|---|
| `info` | `players` (how many play), `max`, `build` | at once on every connection, before any `hello`; the title screen reads it and hangs up |
| `welcome` | `id` (this player's id), `players` (list of player objects), `mobs` (list of mob objects), `items` (list of item objects), `motd` (string), `build` (number), `hero` (the hero the server keeps, or null for a new one) | right after a valid `hello` |
| `join` | `player` (player object) | somebody else joined |
| `leave` | `id` | somebody left |
| `players` | `list`: arrays `[id, x, y, z, face, speed, dead, mount]` | 10 times a second, everybody except the receiver |
| `level` | `id`, `level`, `guild` (optional) | another player changed level or guild |
| `look` | `id`, `gear` | somebody put on or took off gear |
| `chat` | `id`, `name`, `text` | anybody chatted (also echoed to the sender) |
| `mobs` | `list`: arrays `[id, x, y, face, speed, hp, state, tag]`; `out` (optional): ids that went out of sight | 10 times a second, only mobs within 170 m of the player: those that changed since the last tick, all of them every 5 s (an empty `list` with none near: a sign of life, the game hangs up after 15 s of silence), and one that comes near at once. A mob farther than 185 m goes `out` once and is hidden until it is sent again |
| `mobhit` | `mob`, `by` (player id), `dmg`, `crit`, `hp` | a hit was applied |
| `bite` | `mob`, `target` (player id), `dmg`, `spell` (optional: `heulen`, `frost`) | a beast bit somebody, or hit them with a spell; only the target loses health, everybody plays the animation |
| `mobcast` | `mob`, `spell`, `time` (s) | the Graue Fürst starts to howl: a ring round him, `heulen` hits after `time` |
| `kill` | `mob`, `by` (tag owner), `with` (other connected players who hit the beast) | The tag owner and each player in `with` get kill credit. Their clients calculate experience, loot and quest progress. |
| `spawn` | `mob` (mob object) | a beast came back |
| `item` | `id`, `away` (bool) | a gathering spot was taken (`away: true`) or came back |
| `gathered` | `item` | to the gatherer only: the gather was accepted, give credit |
| `error` | `text` | e.g. bad hello, server full, too fast |

On login the stored hero supplies the level and guild when available. The
guild comes from completing the quest marked `guild` in the quest catalog.
The first save after a reconnect restores progress made offline to the live
world. Each save updates the live player immediately, even when the database
write is deferred. Only changes trigger a `level` message. An empty `guild`
clears the title. Older servers omit the field, so the client keeps the
previous title. Deploy the server and client to get live guild updates.

Player object: `{id, name, guild, level, x, y, z, face, speed, dead, mount, look}`.
`mount` is the machine the player rides: its place in the game's list of
machines (`VEHICLES` in `src/vehicles/vehicles.js`, the same on every client) plus 1,
or 0 on foot. The server only passes it on.

A mob has the shape `{id, kind, level, maxHp, hp, x, y, face, state, tag}`.
Its `kind` is a key in [BEASTS](../src/data/beasts.js). The possible states are
`idle`, `fight`, `home` and `dead`. The first hitter's id goes in `tag` (0 before a hit).

An item has the shape `{id, what, x, y, away}`. The `what` field identifies a
[gatherable](../src/data/gatherables.js).
The sword of Randy's quest stays per player and is not on the server.

## Heroes on the server

The server keeps every hero in SQLite (`DB`, in Docker `/data/wow.sqlite` on
the volume `heroes`). A hero is
`{level, xp, x, y, copper, gear, spells, tips, bar, log: {active: {quest: progress}, done: [quest]}, bag: [[item, count] or null]}`.
The bag is as long as the game sends it (16 slots, up to 32 with bags
bought). The server holds anything odd in it to its bounds or leaves it out. The game
decides what happens (quests, loot, money); the server only keeps it.

The browser uses [heroSave and playerFromSave](../src/game/persistence.js)
for both local and online play. It includes the name when saving and uses
the selected name when loading. Cooldowns, buffs and targets last only for
the current session.

An explicit `gear: {}` means the hero took everything off. Missing or null
gear gives a legacy hero the starter axe. Server schema 5 records the empty
object in `heroes.gear_empty`. Existing rows without equipment keep their
legacy meaning because older databases did not record the distinction.
Deploy the server separately to persist empty gear across logins. The
message format stays the same.

Accounts are names, the same in any case (`Gromsch` is `gromsch`):

- A name new to the server becomes an account. If the `hello` brings a
  `save` (the hero the browser kept from before), it becomes the hero.
- A name without a password can be played by anyone who types it.
- A `hello` with a password on a name without one locks the name to it.
  From then on the name needs that password; a wrong one costs a second.
- Only an Argon2 hash of the password is kept, never the password.
- One player per name at a time. The server reserves the name before
  reading the hero and keeps it through the final save. A reconnect
  during that interval gets the usual "already online" response.

During play, the browser saves locally on `visibilitychange` to hidden and
on `pagehide`, then sends the same hero over the open socket. Delivery
during page exit is best effort. The title screen never triggers these saves.

The server keeps the latest received snapshot per session. A timer writes
it to SQLite even when the browser sends no more messages. If the write
fails, the server retries after two seconds, using any newer snapshot.
On disconnect, Ctrl-C or SIGTERM, sessions flush pending saves immediately
and retry a failed write twice before giving up and logging an error.
`wow_saves_total` counts committed saves. A forced kill or persistent disk
failure can still lose pending changes.

The schema grows by migrations with `MIGRATIONS` in `server/src/db/migrations.rs`, one SQL
step each, run once and in order (`PRAGMA user_version` counts them). Never
change a step that went out; add a new one.

`/metrics` adds the numbers of all heroes from the database: accounts (and
how many have a password), copper held, looted and sold, items looted
(also by item) and sold, quests started and completed (also by quest), and
heroes by level. Money is in copper: 100 copper make a silver, 10000 a gold.

It also has the operational numbers (`server/src/ops.rs`):

- **Process** (read from `/proc`, so only on Linux): `process_cpu_seconds_total`,
  `process_resident_memory_bytes` and its peak, `process_threads`, and
  `process_open_fds` against `process_max_fds`.
- **Container** (cgroup v2): `wow_container_memory_bytes`, plus the memory
  and CPU limits when one is set. `wow_cpus` is how many CPUs the server may use.
- **Host:** `wow_host_load1`, `wow_host_memory_bytes`, and
  `wow_host_memory_available_bytes`.
- **Database:**
  - `wow_db_file_bytes` and `wow_db_wal_file_bytes` on disk.
  - `wow_db_used_bytes`, and `wow_db_free_bytes`, which is free space inside
    the file that `VACUUM` gives back.
  - `wow_db_calls_total`, `wow_db_seconds_total`, `wow_db_errors_total` and
    `wow_saves_total`.
- **Server:**
  - `wow_connections` (title screens included), `wow_messages_total` and
    `wow_messages_malformed_total`, and `wow_kicks_total`.
  - `wow_logins_total`, `wow_logins_failed_total` and
    `wow_login_seconds_total` (password hashing).
  - `wow_ticks_total` with `wow_tick_seconds_total`: the rate of one over the
    other is the average tick. `wow_tick_max_seconds` is the slowest tick
    since the last scrape. A tick should stay well under the 100 ms between
    ticks.
- **Missing:** free disk space on the volume. It needs `statvfs`; take it
  from node_exporter on the host.

## Beasts on the server

[world.rs](../server/src/world.rs) owns the shared state, beast stats and player lifecycle.
[commands.rs](../server/src/world/commands.rs) handles incoming player actions.
[simulation.rs](../server/src/world/simulation.rs) advances movement and respawns.
[broadcast.rs](../server/src/world/broadcast.rs) queues messages and filters snapshots for each player.
The [beast catalog](../src/data/beasts.js) defines the default level ranges,
health and bite multipliers, movement and respawn values for each kind.
[Offline behaviour](../src/game/beasts.js) defines the chase limit and boss abilities.
The server uses the [shared rules](#shared-rules) for those values and
checks the kind of each den against the catalog when loading spawns.
The Node and Rust tests both check [the same stat examples](../server/tests/beast-stats.json).
Add an example for each new kind. After rebalancing, regenerate the rules
and review the affected examples.
Offline beasts bite within `3.6 + size − 0.4` m, using the hero's
[melee reach](../src/game/combat.js) minus 0.4 m. The server uses the shorter
range described below.

- Each spawn rolls a level in the range set by the den or, by default,
  the beast's kind. A boar has `40 + 22 × level` health and a bite of
  `[2 + 2 × level, 4 + 3 × level]`. Other kinds apply their health and bite
  multipliers before rounding. Dens with a `quest` wake up while at least
  one online player has that quest.
- The Graue Fürst (`fuerst`, level 15) is a boss for a group: health × 30,
  bite × 2.6 (11100 hp, 83–127). Every 12 s he howls (`mobcast`, stands
  still 2.5 s), then `heulen` hits every player within 12 m for bite × 1.8;
  every 8 s his `frost` hits a random player 8–35 m away for a full bite.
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

The game and the server use `BUILD` and `VERSION` from
[protocol.js](../src/multiplayer/protocol.js). `VERSION` identifies the message
format in `hello`. Raise `BUILD` and run `node tools/export-rules.js` when a
server deploy requires clients to reload. A game that meets a higher build than its own
warns, saves and reloads the page after 10 s, at most once in five minutes
per tab, so a page that stays old does not reload for ever. The game is
pushed first and the server deployed after it, so the new game is there
when the old one reloads.

## Shared rules

Run `node tools/export-rules.js` from the project root after changing shared
values. Commit [rules.json](../server/src/rules.json) with the source change.
`npm run check` compares the snapshot with the game. Rust embeds it at build
time and reads it once through [rules.rs](../server/src/rules.rs).

The snapshot covers the protocol, guild name, friendly spells, equipment
slots, bag and stack limits, action bar size, playable level cap, beast
profiles, chase distance and boss abilities. The database still accepts
levels up to 60 for compatibility with existing saves. The live world uses the game's level cap.

## Limits

The server checks what clients send and drops what does not fit (log it at
debug level):

- `hello`: name trimmed, 1–16 printable chars, no control characters; level
  1–20. At most `MAX_PLAYERS` (default 50) players.
- `move`: at most 20 per second; a jump of more than 15 m from the last
  position is ignored (but a respawn at the cemetery is allowed when the
  player was dead, and a jump to within 25 m of the inn from anywhere: the
  hero's stone, `HOME` in `world.rs`).
- `chat`: 1–200 chars, at most 1 line per second, 5 per 10 s.
- `hit`: the mob must be alive, within 8 m of the player (36 m for a `spell`), at most 1 hit per
  0.7 s, `dmg` ≤ `5.5 · (12 + 4·level) + 70` (a critical heavy blow with the sword).
- `gather`: the item must be there and within 8 m (a `henne` 20 m, the
  `sau` 43 m: each game moves its own runners); it is away for 30 s.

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

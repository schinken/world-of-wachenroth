# World of Wachenroth server

The multiplayer server for the game: one WebSocket endpoint where players see
each other, chat, and share the beasts and gathering spots. The protocol and
the rules are in [`docs/multiplayer.md`](../docs/multiplayer.md); this file is
about running it.

One Rust process (axum + tokio) runs the shared world in memory and
stores heroes in SQLite.

The server embeds [shared game rules](../docs/multiplayer.md#shared-rules)
from `src/rules.json`. To update them, run `node tools/export-rules.js` at
the project root, commit the snapshot and rebuild the server. No Node.js
installation is needed to build or run the server from this directory.

## Spawns file (`spawns.json`)

Where the beasts and the gathering spots are. The server reads it once at
start (path from `SPAWNS`). Format:

```json
{
  "dens": [
    {"kind": "boar", "x": 1250, "y": 1330, "r": 150, "n": 16,
     "spots": [[1223.93, 1382.1], [1226.46, 1297.2], ...]}
  ],
  "items": [
    {"id": 1, "what": "sheaf", "x": 951.2, "y": 1032.8}
  ]
}
```

- Each entry in `dens` identifies a [beast](../src/data/beasts.js) by `kind`,
  a centre in metres (`x` east and `y` south) and a count `n`. The client
  uses the radius `r` to find free spots. The server picks a random entry in
  `spots` on each spawn, falling back to the centre if the list is empty.
  Each entry is an `[x, y]` pair. A spot can be used more than once.
  The optional `levels` pair overrides the default level range. A `quest`
  limits the den to times when a player has that quest. Mob ids start at
  1 and follow file order.
- `items` lists gathering spots with unique ids. The `what` field identifies a
  [gatherable](../src/data/gatherables.js). Each spot has coordinates `x` and `y`.
  Herbs can move to another point in their `spots` list when they regrow.

The local game uses `DENS` and `ITEM_DENS` from [spawns.js](../src/data/spawns.js).
For additions, follow the [quest guide](../docs/quests.md#online) to preserve
existing server ids. A full export with `tools/export-spawns.js` regenerates
the file and rerolls positions.

## Run it

Docker only; no Rust needed on the host.

```sh
docker compose -f server/docker-compose.yml up -d --build
curl localhost:7777/health          # ok players=0
curl localhost:7777/metrics         # Prometheus text: players, beasts, the heroes' numbers, CPU, memory, database size, tick times
docker compose -f server/docker-compose.yml logs -f
docker compose -f server/docker-compose.yml down
```

The container restarts by itself (`unless-stopped`) and listens on
`127.0.0.1:7777` only; nginx makes it public.

### Environment

| variable | default | meaning |
|---|---|---|
| `PORT` | `7777` | port to listen on (path `/ws`) |
| `MAX_PLAYERS` | `50` | more players get `error` and are closed |
| `SPAWNS` | `/app/spawns.json` in the image, `spawns.json` otherwise | spawns file |
| `MOTD` | `Servus in Wachenroth!` | sent in `welcome` |
| `RUST_LOG` | `info` | log filter; `debug` shows every dropped message |
| `DB` | `/data/wow.sqlite` in the image, `wow.sqlite` otherwise | the heroes; the volume `heroes` holds `/data` |

### Update

```sh
git pull
docker run --rm -v server_heroes:/data -v "$PWD":/out alpine sh -c 'cp /data/wow.sqlite* /out/'   # backup first
GIT_SHA=$(git rev-parse --short HEAD) docker compose -f server/docker-compose.yml up -d --build
curl localhost:7777/health   # ok players=0 commit=<the commit you pulled>
```

The volume `heroes` outlives the container, so the heroes stay. A newer
server brings its schema up to date by itself at start (`MIGRATIONS` in
`src/db.rs`; the log says nothing unless it fails). Leave `-v` off `down`,
it deletes the volume. The first start of a server with a database makes the
volume; there is nothing to copy over.

### The heroes

They live in the Docker volume `heroes` (`docker volume ls`; the name gets
the compose project in front, e.g. `server_heroes`). `down` keeps it,
`down -v` deletes it. A backup while running:

```sh
docker compose -f server/docker-compose.yml exec wow-server ls /data   # wow.sqlite, -wal, -shm
docker run --rm -v server_heroes:/data -v "$PWD":/out alpine sh -c 'cp /data/wow.sqlite* /out/'
```

Set them in the shell or an `.env` file next to `docker-compose.yml`, e.g.
`MOTD="Heute Abend Keilerjagd" docker compose -f server/docker-compose.yml up -d`.

### nginx

TLS by Let's Encrypt in nginx, which proxies `/ws`, `/metrics` and `/health` to the container:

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

location = /metrics {
    proxy_pass http://127.0.0.1:7777;
}

# for an uptime monitor (e.g. Uptime Kuma, keyword "ok"); no header needed
location = /health {
    proxy_pass http://127.0.0.1:7777;
}
```

## Watch who plays

```sh
docker compose -f server/docker-compose.yml logs -f
```

One line per event:

```
start port=7777 spawns=/app/spawns.json beasts=37 items=26 max_players=50
join id=1 name="Gromsch" guild="Schwallclub" level=20 from=1.2.3.4
chat Gromsch: Servus beinand
kill id=2 name="Bert" killed=boar level=2 mob=1
level id=2 name="Bert" level=19
leave id=2 name="Bert" minutes=12.5
online n=1 Gromsch lvl=20 at 1252,1330
```

`online` comes every 60 s. Warnings: rejected hellos, kicked clients (20
malformed messages, silent for 60 s, or too slow to read its messages).

## Continuous integration

[Server and multiplayer checks](../.github/workflows/server.yml) runs on pull
requests, pushes to `master` and manual dispatch. The workflow runs Clippy,
Rust unit and WebSocket tests, the client checks and two Chrome tests against
the production bundle. It runs independently of the Pages deployment and
has read-only repository access. Server deployments remain manual.

Run the same checks from the project root with Rust, Clippy, Node.js and
Chrome installed.

```sh
cargo clippy --manifest-path server/Cargo.toml --locked --all-targets -- -D warnings
cargo test --manifest-path server/Cargo.toml --locked
cargo build --manifest-path server/Cargo.toml --locked
npm ci
npm run check
npm run build
node tests/integration/realm-check.js
node tests/integration/session-check.js
```

`realm-check.js` starts the debug binary from `server/target/debug` with
an in-memory database. It checks save import, live level and guild changes
and rejoining. `session-check.js` uses a local WebSocket server to exercise
older server responses and progress made while offline.

## Test locally

```sh
# unit tests and the two-player integration test
docker run --rm -v "$PWD/server":/app -v wow-cargo:/usr/local/cargo/registry -w /app rust:1 cargo test

# fmt and clippy need the components first
docker run --rm -v "$PWD/server":/app -v wow-cargo:/usr/local/cargo/registry -w /app rust:1 \
  sh -c 'rustup component add rustfmt clippy && cargo fmt --check && cargo clippy --all-targets -- -D warnings'
```

To play against it, start it with compose and open the game with
`?server=ws://localhost:7777/ws`.

## Readings of the protocol

Where `docs/multiplayer.md` leaves room, the server does this:

- A player has no position until their first `move`. Until then they are left
  out of `players` ticks, beasts ignore them, and they cannot hit or gather.
  Their `join` / `welcome` object says `x: 0, y: 0`.
- `players` and `mobs` ticks with an empty `list` are not sent.
- `level` goes to everybody but the player who levelled up (like `join`);
  `chat` goes to everybody including the sender.
- A beast on its way `home` evades: hits on it are dropped, no `mobhit`.
- The 8 m for `hit` and `gather` is measured from the player's last `move`
  to where the server has the beast or item.
- `hit`: at most one per 0.7 s per player, as written. An auto swing followed
  at once by a Wuchtschlag is two hits within 0.7 s: the second is dropped.
- `dmg` is rounded; 0 is allowed.
- `move`: the 15 m jump limit grows by 10 m per second since the last accepted
  move, so a client that stalled for a moment is not stuck forever. Any jump is
  allowed while the last move said `dead: true` (respawn at the cemetery).
- When a player leaves, beasts fighting them go home, and beasts they tagged
  lose the tag (the next hitter tags them).
- The first bite comes 0.6 s after reaching the target if the beast had to
  run, otherwise up to 1 s after spawning (as in the game).
- `error` texts are German, for the player: bad hello (`Ungültiger Name`,
  `Unbekannte Gilde`, `Ungültige Stufe`, `Falsche Version, bitte neu laden`)
  and `Der Server ist voll`, after which the socket is closed; `Nicht so
  schnell` for chat lines over the limit (the connection stays). A `hello` with a missing `version` counts as a
  wrong version.
- Messages longer than 4 KB close the connection. The server pings every
  20 s; a client that sends nothing (not even a pong) for 60 s is dropped.

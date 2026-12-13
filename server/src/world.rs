//! The shared world: players, beasts and gathering spots, ticked 10 times a second.
//! See `src/data/beasts.js` for client stats and `src/game/beasts.js` for offline behaviour.

use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashSet, VecDeque};
use tokio::sync::mpsc::{error::TrySendError, Sender};
use tracing::{debug, info, warn};

mod broadcast;
mod commands;
mod simulation;
#[cfg(test)]
mod tests;

/// Messages queued per client before it counts as too slow and is kicked.
pub const QUEUE: usize = 256;

const LEASH: f64 = 55.0;
const HIT_RANGE: f64 = 8.0;
/// Michi's hens run from the hero, in each game by itself: up to 12 m from their spot.
const HEN_RANGE: f64 = 20.0;
/// The butcher's sow runs farther: up to 35 m from hers.
const SOW_RANGE: f64 = 43.0;
/// The inn, where the hero's stone brings them home: a jump to within
/// HOME_R of it is fine from anywhere (POI.inn in the game's map).
const HOME: (f64, f64) = (1550.0, 1016.0);
const HOME_R: f64 = 25.0;
/// A spell reaches this far (30 m in the game, and some for the lag).
const SPELL_RANGE: f64 = 36.0;
/// The soonest a quest's beast comes back, however many players have the quest.
const QUEST_RESPAWN_MIN: f64 = 30.0;
/// How far a friendly spell reaches another player (40 m in the game, a little leeway).
const CAST_RANGE: f64 = 45.0;
const HIT_EVERY: f64 = 0.7;
const ITEM_AWAY: f64 = 30.0;
const FULL_MOBS_EVERY: f64 = 5.0;
/// A player hears of the beasts this near (the game draws them up to 150 m),
/// and forgets them only a little farther out, so none flickers at the edge.
const VIEW: f64 = 170.0;
const VIEW_LEAVE: f64 = 185.0;
const SUMMARY_EVERY: f64 = 60.0;
const MAX_JUMP: f64 = 15.0;
/// The Graue Fürst's spells (see FURY in src/game/beasts.js). Every HOWL_EVERY s he
/// stands and howls for HOWL_CAST s, then hits everyone within HOWL_R for
/// HOWL_HIT times his hardest bite; every FROST_EVERY s his frost bites one
/// player FROST_NEAR to FROST_FAR m off for his hardest bite.
const HOWL_EVERY: f64 = 12.0;
const HOWL_CAST: f64 = 2.5;
const HOWL_R: f64 = 12.0;
const HOWL_HIT: f64 = 1.8;
const FROST_EVERY: f64 = 8.0;
const FROST_NEAR: f64 = 8.0;
const FROST_FAR: f64 = 35.0;

/// Raise it, and BUILD in src/multiplayer/session.js with it, when a deploy of the server
/// needs the new game: a game made for an older build loads itself anew.
pub const BUILD: u32 = 4;
/// The commit the server was built from (build.rs).
pub const COMMIT: &str = env!("GIT_SHA");

#[derive(Deserialize)]
pub struct Spawns {
    pub dens: Vec<Den>,
    pub items: Vec<ItemSpot>,
}

#[derive(Deserialize)]
pub struct Den {
    pub kind: String,
    pub x: f64,
    pub y: f64,
    #[serde(default)]
    pub spots: Vec<[f64; 2]>,
    pub n: usize,
    /// Lowest and highest level, when not the usual ones of the kind.
    pub levels: Option<[u32; 2]>,
    /// A quest's id: the den's beasts are there only while a player online has it.
    #[serde(default)]
    pub quest: Option<String>,
}

#[derive(Deserialize)]
pub struct ItemSpot {
    pub id: u32,
    pub what: String,
    pub x: f64,
    pub y: f64,
    /// Where it may grow again after being picked (herbs); empty: always at x, y.
    #[serde(default)]
    pub spots: Vec<[f64; 2]>,
}

/// A name a hero may have: 1 to 16 characters, none of them a control character.
pub fn valid_name(name: &str) -> bool {
    let len = name.chars().count();
    (1..=16).contains(&len) && !name.chars().any(char::is_control)
}

/// Reads and checks the spawns file.
pub fn load_spawns(path: &str) -> Result<Spawns, String> {
    let text = std::fs::read_to_string(path).map_err(|e| format!("{path}: {e}"))?;
    let spawns: Spawns = serde_json::from_str(&text).map_err(|e| format!("{path}: {e}"))?;
    if let Some(den) = spawns
        .dens
        .iter()
        .find(|d| !matches!(d.kind.as_str(), "boar" | "wolf" | "keiler" | "maggot" | "buck" | "alpha" | "fuerst" | "dieb" | "waschbaer" | "bursche" | "geist" | "wolpertinger"))
    {
        return Err(format!("{path}: unknown beast kind {:?}", den.kind));
    }
    if let Some(den) = spawns.dens.iter().find(|d| matches!(d.levels, Some([lo, hi]) if lo < 1 || hi < lo)) {
        return Err(format!("{path}: bad levels in a {} den", den.kind));
    }
    let mut ids: Vec<u32> = spawns.items.iter().map(|i| i.id).collect();
    ids.sort_unstable();
    ids.dedup();
    if ids.len() != spawns.items.len() {
        return Err(format!("{path}: item ids are not unique"));
    }
    Ok(spawns)
}

#[derive(Deserialize, Debug)]
#[serde(tag = "t", rename_all = "lowercase")]
pub enum ClientMsg {
    Hello {
        name: String,
        #[serde(default)]
        guild: String,
        level: i64,
        #[serde(default)]
        version: i64,
        /// Empty to play without one; locks the name to it if it has none yet.
        #[serde(default)]
        password: String,
        /// The hero the browser kept, taken over by a name that is new here.
        #[serde(default)]
        save: Option<Value>,
    },
    /// The hero as the game has it now: kept on disk (main.rs, db.rs).
    Save {
        hero: Value,
    },
    /// Coins and items the hero took from a corpse, for the numbers.
    Loot {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: Vec<String>,
    },
    /// What the hero sold to a trader, for the numbers.
    Sold {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: i64,
    },
    /// What the hero paid a trader or the inn, for the numbers.
    Bought {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: i64,
    },
    /// The quests under way that have beasts of their own.
    Phase {
        #[serde(default)]
        quests: Vec<String>,
    },
    /// A friendly spell on another player: the server carries it to them.
    Cast {
        target: u32,
        spell: String,
    },
    Move {
        x: f64,
        y: f64,
        #[serde(default)]
        z: f64,
        #[serde(default)]
        face: f64,
        #[serde(default)]
        speed: f64,
        #[serde(default)]
        dead: bool,
        /// The machine the player rides: its number in the game's list, 0 on foot.
        #[serde(default)]
        mount: u32,
    },
    Level {
        level: i64,
    },
    /// The gear the player wears, item ids, for the others to see.
    Look {
        #[serde(default)]
        gear: Vec<String>,
    },
    Chat {
        text: String,
    },
    Hit {
        mob: u32,
        dmg: f64,
        #[serde(default)]
        crit: bool,
        /// From afar, as the Blitzschlag.
        #[serde(default)]
        spell: bool,
    },
    Gather {
        item: u32,
    },
    #[serde(other)]
    Other,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum State {
    Idle,
    Fight,
    Home,
    Dead,
}

impl State {
    fn name(self) -> &'static str {
        match self {
            State::Idle => "idle",
            State::Fight => "fight",
            State::Home => "home",
            State::Dead => "dead",
        }
    }
}

struct Stats {
    max_hp: i32,
    bite: (u32, u32),
    aggro: f64,
    run: f64,
    roam: f64,
    respawn: f64,
    size: f64,
}

fn stats(kind: &str, level: u32) -> Stats {
    let elite = matches!(kind, "keiler" | "alpha" | "fuerst" | "wolpertinger");
    let l = level as f64;
    // health and bite against a boar's: the old one is tough, a maggot soft,
    // the pack in the north is for many players at once (src/data/beasts.js beastStats alike)
    let (tough, e) = match kind {
        "keiler" => (3.5, 1.3),
        "dieb" => (1.3, 1.1),
        "alpha" => (4.0, 1.5),
        // for a group: nobody stands this alone
        "fuerst" => (30.0, 2.6),
        "wolpertinger" => (6.0, 1.6),
        "maggot" => (0.6, 0.6),
        _ => (1.0, 1.0),
    };
    Stats {
        max_hp: ((40.0 + 22.0 * l) * tough).round() as i32,
        bite: (
            ((2.0 + 2.0 * l) * e).round() as u32,
            ((4.0 + 3.0 * l) * e).round() as u32,
        ),
        aggro: match kind {
            "wolf" => 13.0,
            "keiler" | "alpha" | "wolpertinger" => 16.0,
            "fuerst" => 20.0,
            "maggot" => 3.0,
            "dieb" => 10.0,
            _ => 9.0,
        },
        run: match kind {
            "wolf" => 7.2,
            "alpha" | "fuerst" | "wolpertinger" => 7.6,
            "maggot" => 3.5,
            _ => 6.4,
        },
        roam: match kind {
            "maggot" => 3.0,
            "fuerst" | "wolpertinger" => 4.0,
            "dieb" => 6.0,
            _ => 14.0,
        },
        respawn: match kind {
            "fuerst" | "wolpertinger" => 300.0,
            "dieb" => 120.0,
            "alpha" => 90.0,
            "maggot" => 60.0,
            _ if elite => 60.0,
            _ => 25.0,
        },
        size: match kind {
            "fuerst" => 2.2,
            _ if elite => 1.6,
            _ => 0.8,
        },
    }
}

pub struct Mob {
    pub id: u32,
    den: usize,
    pub kind: String,
    pub level: u32,
    pub max_hp: i32,
    pub hp: i32,
    pub x: f64,
    pub y: f64,
    pub hx: f64,
    pub hy: f64,
    tx: f64,
    ty: f64,
    face: f64,
    speed: f64,
    wait: f64,
    swing: f64,
    dead_for: f64,
    pub state: State,
    pub tag: u32,
    pub target: u32,
    /// Everybody who hit it since it came back: all share the kill.
    hitters: Vec<u32>,
    /// A quest's beast while no player online has the quest: away, not back by itself.
    dormant: bool,
    last: Value,
    /// The Fürst's spells: seconds to the next howl and frost bite, and
    /// what is left of a howl under way (0: none).
    howl: f64,
    frost: f64,
    casting: f64,
}

impl Mob {
    fn object(&self) -> Value {
        json!({"id": self.id, "kind": self.kind, "level": self.level, "maxHp": self.max_hp,
            "hp": self.hp, "x": r2(self.x), "y": r2(self.y), "face": r2(self.face),
            "state": self.state.name(), "tag": self.tag})
    }

    fn row(&self) -> Value {
        json!([
            self.id,
            r2(self.x),
            r2(self.y),
            r2(self.face),
            r2(self.speed),
            self.hp,
            self.state.name(),
            self.tag
        ])
    }

    fn go_home(&mut self) {
        self.state = State::Home;
        self.hp = self.max_hp;
        self.tag = 0;
        self.target = 0;
    }

    /// Walks towards a point, like `walk` in the game.
    fn walk(&mut self, x: f64, y: f64, speed: f64, dt: f64) {
        let (dx, dy) = (x - self.x, y - self.y);
        let d = dx.hypot(dy);
        if d < 0.05 {
            return;
        }
        let s = d.min(speed * dt);
        self.x += dx / d * s;
        self.y += dy / d * s;
        self.face = dx.atan2(dy);
        self.speed = speed;
    }
}

pub struct Player {
    pub id: u32,
    pub name: String,
    pub guild: String,
    pub level: u32,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub face: f64,
    pub speed: f64,
    pub dead: bool,
    /// The machine the player rides, 0 on foot; only passed on to the others.
    pub mount: u32,
    /// False until the first `move`: before that the position is unknown.
    pub placed: bool,
    tx: Sender<String>,
    joined: f64,
    moved_at: f64,
    move_window: f64,
    moves: u32,
    chats: VecDeque<f64>,
    hit_at: f64,
    cast_at: f64,
    /// The quests under way that call beasts of their own (Den::quest).
    phases: Vec<String>,
    /// The gear worn, only passed on to the others.
    look: Vec<String>,
    /// The beasts the player hears of (VIEW): only theirs are sent.
    seen: HashSet<u32>,
}

impl Player {
    fn object(&self) -> Value {
        json!({"id": self.id, "name": self.name, "guild": self.guild, "level": self.level,
            "x": r2(self.x), "y": r2(self.y), "z": r2(self.z), "face": r2(self.face),
            "speed": r2(self.speed), "dead": self.dead, "mount": self.mount, "look": self.look})
    }

    fn row(&self) -> Value {
        json!([
            self.id,
            r2(self.x),
            r2(self.y),
            r2(self.z),
            r2(self.face),
            r2(self.speed),
            self.dead,
            self.mount
        ])
    }
}

struct Item {
    id: u32,
    what: String,
    x: f64,
    y: f64,
    spots: Vec<[f64; 2]>,
    back_at: Option<f64>,
}

impl Item {
    fn object(&self) -> Value {
        json!({"id": self.id, "what": self.what, "x": r2(self.x), "y": r2(self.y),
            "away": self.back_at.is_some()})
    }
}

/// xorshift64*: good enough for beasts, no dependency.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> f64 {
        self.0 ^= self.0 >> 12;
        self.0 ^= self.0 << 25;
        self.0 ^= self.0 >> 27;
        (self.0.wrapping_mul(0x2545_F491_4F6C_DD1D) >> 11) as f64 / (1u64 << 53) as f64
    }

    /// An integer in lo..=hi.
    fn range(&mut self, lo: u32, hi: u32) -> u32 {
        lo + (self.next() * (hi - lo + 1) as f64) as u32
    }
}

fn r2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

fn dist(ax: f64, ay: f64, bx: f64, by: f64) -> f64 {
    (ax - bx).hypot(ay - by)
}

/// Puts a beast back into its den, alive and whole, at a random spot.
fn spawn(m: &mut Mob, den: &Den, rng: &mut Rng) {
    let [x, y] = match den.spots.len() {
        0 => [den.x, den.y],
        n => den.spots[((rng.next() * n as f64) as usize).min(n - 1)],
    };
    let (lo, hi) = match (den.levels, m.kind.as_str()) {
        (Some([lo, hi]), _) => (lo, hi),
        (_, "boar") => (1, 3),
        (_, "wolf") => (3, 5),
        (_, "maggot") => (2, 3),
        (_, "alpha") => (12, 13),
        (_, "fuerst") => (15, 15),
        (_, "dieb") => (5, 6),
        _ => (6, 6),
    };
    m.level = rng.range(lo, hi);
    m.max_hp = stats(&m.kind, m.level).max_hp;
    m.hp = m.max_hp;
    (m.x, m.y, m.hx, m.hy, m.tx, m.ty) = (x, y, x, y, x, y);
    m.wait = rng.next() * 4.0;
    m.state = State::Idle;
    (m.tag, m.target, m.dead_for, m.swing, m.speed) = (0, 0, 0.0, 1.0, 0.0);
    (m.howl, m.frost, m.casting) = (HOWL_EVERY / 2.0, FROST_EVERY / 2.0, 0.0);
    m.hitters.clear();
}

pub struct World {
    pub players: BTreeMap<u32, Player>,
    pub mobs: Vec<Mob>,
    items: Vec<Item>,
    dens: Vec<Den>,
    rng: Rng,
    next_id: u32,
    max_players: usize,
    motd: String,
    last_tick: f64,
    last_full: f64,
    last_summary: f64,
    /// Players whose queue overflowed; removed at the end of the tick.
    kicked: Vec<u32>,
    joins: u64,
    kills: u64,
}

impl World {
    pub fn new(spawns: Spawns, max_players: usize, motd: String, seed: u64) -> World {
        let mut rng = Rng(seed | 1);
        let mut mobs = Vec::new();
        for (i, den) in spawns.dens.iter().enumerate() {
            for _ in 0..den.n {
                let mut m = Mob {
                    id: mobs.len() as u32 + 1,
                    den: i,
                    kind: den.kind.clone(),
                    level: 1,
                    max_hp: 1,
                    hp: 1,
                    x: 0.0,
                    y: 0.0,
                    hx: 0.0,
                    hy: 0.0,
                    tx: 0.0,
                    ty: 0.0,
                    face: rng.next() * std::f64::consts::TAU,
                    speed: 0.0,
                    wait: 0.0,
                    swing: 1.0,
                    dead_for: 0.0,
                    state: State::Idle,
                    tag: 0,
                    target: 0,
                    hitters: Vec::new(),
                    dormant: false,
                    last: Value::Null,
                    howl: 0.0,
                    frost: 0.0,
                    casting: 0.0,
                };
                spawn(&mut m, den, &mut rng);
                // a quest's beasts wait until somebody has the quest
                if den.quest.is_some() {
                    (m.dormant, m.state) = (true, State::Dead);
                }
                mobs.push(m);
            }
        }
        let items = spawns
            .items
            .into_iter()
            .map(|s| Item {
                id: s.id,
                what: s.what,
                x: s.x,
                y: s.y,
                spots: s.spots,
                back_at: None,
            })
            .collect();
        World {
            players: BTreeMap::new(),
            mobs,
            items,
            dens: spawns.dens,
            rng,
            next_id: 1,
            max_players,
            motd,
            last_tick: 0.0,
            last_full: 0.0,
            last_summary: 0.0,
            kicked: Vec::new(),
            joins: 0,
            kills: 0,
        }
    }

    pub fn item_count(&self) -> usize {
        self.items.len()
    }

    /// What the server says of itself to whoever connects, before any hello:
    /// the title screen shows how many play.
    pub fn info(&self) -> Value {
        json!({"t": "info", "players": self.players.len(), "max": self.max_players, "build": BUILD, "commit": COMMIT})
    }

    /// Prometheus text format for `/metrics`.
    pub fn metrics(&self, uptime: f64) -> String {
        let alive = self.mobs.iter().filter(|m| m.state != State::Dead).count();
        format!(
            "# TYPE wow_players gauge\nwow_players {}\n\
             # TYPE wow_max_players gauge\nwow_max_players {}\n\
             # TYPE wow_beasts_alive gauge\nwow_beasts_alive {alive}\n\
             # TYPE wow_joins_total counter\nwow_joins_total {}\n\
             # TYPE wow_kills_total counter\nwow_kills_total {}\n\
             # TYPE wow_uptime_seconds gauge\nwow_uptime_seconds {uptime:.0}\n\
             # TYPE wow_build gauge\nwow_build {BUILD}\n\
             # TYPE wow_build_info gauge\nwow_build_info{{commit=\"{COMMIT}\"}} 1\n",
            self.players.len(),
            self.max_players,
            self.joins,
            self.kills,
        )
    }

    /// A valid hello adds the player and returns its id; otherwise the error text for the client.
    #[allow(clippy::too_many_arguments)]
    pub fn hello(
        &mut self,
        now: f64,
        name: &str,
        guild: &str,
        level: i64,
        version: i64,
        from: &str,
        tx: Sender<String>,
        hero: Value,
    ) -> Result<u32, String> {
        let name = name.trim();
        let reject = |why: &str, text: &str| {
            warn!("reject hello from={from} name={name:?} reason=\"{why}\"");
            Err(text.to_string())
        };
        if !valid_name(name) {
            return reject("bad name", "Ungültiger Name");
        }
        if self.players.values().any(|p| p.name.to_lowercase() == name.to_lowercase()) {
            return reject("name online", "Dieser Held ist schon online");
        }
        if !guild.is_empty() && guild != "Schwallclub" {
            return reject("bad guild", "Unbekannte Gilde");
        }
        if !(1..=20).contains(&level) {
            return reject("bad level", "Ungültige Stufe");
        }
        if version != 1 {
            return reject("bad version", "Falsche Version, bitte neu laden");
        }
        if self.players.len() >= self.max_players {
            return reject("server full", "Der Server ist voll");
        }
        let id = self.next_id;
        self.next_id += 1;
        let p = Player {
            id,
            name: name.to_string(),
            guild: guild.to_string(),
            level: level as u32,
            x: 0.0,
            y: 0.0,
            z: 0.0,
            face: 0.0,
            speed: 0.0,
            dead: false,
            mount: 0,
            placed: false,
            tx,
            joined: now,
            moved_at: now,
            move_window: now,
            moves: 0,
            chats: VecDeque::new(),
            hit_at: f64::NEG_INFINITY,
            cast_at: f64::NEG_INFINITY,
            phases: Vec::new(),
            look: Vec::new(),
            // the welcome tells of all of them: the far ones go out at the first tick
            seen: self.mobs.iter().map(|m| m.id).collect(),
        };
        info!("join id={id} name={name:?} guild={guild:?} level={level} from={from}");
        self.joins += 1;
        let welcome = json!({
            "t": "welcome",
            "id": id,
            "players": self.players.values().map(Player::object).collect::<Vec<_>>(),
            "mobs": self.mobs.iter().map(Mob::object).collect::<Vec<_>>(),
            "items": self.items.iter().map(Item::object).collect::<Vec<_>>(),
            "motd": self.motd,
            "build": BUILD,
            "hero": hero,
        });
        let join = json!({"t": "join", "player": p.object()});
        self.players.insert(id, p);
        self.send(id, &welcome);
        self.broadcast(&join, id);
        Ok(id)
    }

    /// Removes a player; safe to call twice.
    pub fn leave(&mut self, now: f64, id: u32) {
        let Some(p) = self.players.remove(&id) else {
            return;
        };
        let minutes = (now - p.joined) / 60.0;
        info!("leave id={id} name={:?} minutes={minutes:.1}", p.name);
        for m in self.mobs.iter_mut() {
            if m.target == id {
                m.go_home();
            }
            if m.tag == id && m.state != State::Dead {
                m.tag = 0;
            }
        }
        self.broadcast(&json!({"t": "leave", "id": id}), 0);
    }
}

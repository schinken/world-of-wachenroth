//! The shared world: players, beasts and gathering spots, ticked 10 times a second.
//! See `src/data/beasts.js` for client stats and `src/game/beasts.js` for offline behaviour.

use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashSet, VecDeque};
use tokio::sync::mpsc::{error::TrySendError, Sender};
use tracing::{debug, info, warn};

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

/// Raise it, and BUILD in src/main.js with it, when a deploy of the server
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

    fn send(&mut self, id: u32, msg: &Value) {
        let Some(p) = self.players.get(&id) else {
            return;
        };
        if let Err(TrySendError::Full(_)) = p.tx.try_send(msg.to_string()) {
            self.kicked.push(id);
        }
    }

    /// Sends to everybody, or everybody but `except`.
    fn broadcast(&mut self, msg: &Value, except: u32) {
        let text = msg.to_string();
        for p in self.players.values().filter(|p| p.id != except) {
            if let Err(TrySendError::Full(_)) = p.tx.try_send(text.clone()) {
                self.kicked.push(p.id);
            }
        }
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

    pub fn handle(&mut self, now: f64, id: u32, msg: ClientMsg) {
        match msg {
            ClientMsg::Move {
                x,
                y,
                z,
                face,
                speed,
                dead,
                mount,
            } => self.on_move(now, id, [x, y, z, face, speed], dead, mount),
            ClientMsg::Level { level } => self.on_level(id, level),
            ClientMsg::Look { gear } => self.on_look(id, gear),
            ClientMsg::Chat { text } => self.on_chat(now, id, &text),
            ClientMsg::Hit { mob, dmg, crit, spell } => self.on_hit(now, id, mob, dmg, crit, spell),
            ClientMsg::Gather { item } => self.on_gather(now, id, item),
            ClientMsg::Hello { .. } => debug!("drop id={id} reason=\"second hello\""),
            // kept on disk by the connection, not the world
            ClientMsg::Cast { target, spell } => self.on_cast(now, id, target, &spell),
            ClientMsg::Phase { quests } => {
                if let Some(p) = self.players.get_mut(&id) {
                    p.phases = quests.into_iter().filter(|q| !q.is_empty() && q.len() <= 32).take(20).collect();
                }
            }
            ClientMsg::Save { .. } | ClientMsg::Loot { .. } | ClientMsg::Sold { .. } | ClientMsg::Bought { .. } | ClientMsg::Other => {}
        }
    }

    fn on_move(&mut self, now: f64, id: u32, v: [f64; 5], dead: bool, mount: u32) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        if v.iter().any(|n| !n.is_finite()) {
            debug!("drop move id={id} reason=\"not finite\"");
            return;
        }
        if now - p.move_window >= 1.0 {
            p.move_window = now;
            p.moves = 0;
        }
        p.moves += 1;
        if p.moves > 20 {
            debug!("drop move id={id} reason=\"too many\"");
            return;
        }
        let [x, y, z, face, speed] = v;
        // 15 m per move, plus some slack after a pause so a stalled client is not stuck forever.
        let allowed = MAX_JUMP + 10.0 * (now - p.moved_at);
        if p.placed && !p.dead && dist(x, y, p.x, p.y) > allowed && dist(x, y, HOME.0, HOME.1) > HOME_R {
            debug!("drop move id={id} reason=\"jump\"");
            return;
        }
        (p.x, p.y, p.z, p.face, p.speed, p.dead) = (x, y, z, face, speed, dead);
        // the dead do not ride
        p.mount = if dead { 0 } else { mount };
        p.placed = true;
        p.moved_at = now;
    }

    fn on_level(&mut self, id: u32, level: i64) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        if !(1..=20).contains(&level) {
            debug!("drop level id={id} level={level}");
            return;
        }
        if p.level == level as u32 {
            return;
        }
        p.level = level as u32;
        info!("level id={id} name={:?} level={level}", p.name);
        self.broadcast(&json!({"t": "level", "id": id, "level": level}), id);
    }

    fn on_look(&mut self, id: u32, gear: Vec<String>) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        // one item per slot, item ids as the game writes them
        let ok = |g: &String| (1..=20).contains(&g.len()) && g.bytes().all(|b| b.is_ascii_lowercase() || b == b'_');
        if gear.len() > 5 || !gear.iter().all(ok) {
            debug!("drop look id={id}");
            return;
        }
        if p.look == gear {
            return;
        }
        let msg = json!({"t": "look", "id": id, "gear": gear});
        p.look = gear;
        self.broadcast(&msg, id);
    }

    fn on_chat(&mut self, now: f64, id: u32, text: &str) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        let text = text.trim();
        let len = text.chars().count();
        if len == 0 || len > 200 || text.chars().any(char::is_control) {
            debug!("drop chat id={id} reason=\"bad text\"");
            return;
        }
        while p.chats.front().is_some_and(|&t| now - t >= 10.0) {
            p.chats.pop_front();
        }
        if p.chats.back().is_some_and(|&t| now - t < 1.0) || p.chats.len() >= 5 {
            debug!("drop chat id={id} reason=\"too fast\"");
            self.send(id, &json!({"t": "error", "text": "Nicht so schnell"}));
            return;
        }
        p.chats.push_back(now);
        info!("chat {}: {text}", p.name);
        let msg = json!({"t": "chat", "id": id, "name": p.name, "text": text});
        self.broadcast(&msg, 0);
    }

    /// A friendly spell on another player near enough: sent on to them, whose
    /// game heals or strengthens them. One a second at most.
    fn on_cast(&mut self, now: f64, id: u32, target: u32, spell: &str) {
        if !matches!(spell, "heal" | "regen" | "might") || target == id {
            debug!("drop cast id={id} reason=\"bad spell or self\"");
            return;
        }
        let Some((x, y, name, at, dead)) = self.players.get(&id).map(|p| (p.x, p.y, p.name.clone(), p.cast_at, p.dead)) else {
            return;
        };
        let near = self.players.get(&target).is_some_and(|t| t.placed && !t.dead && dist(x, y, t.x, t.y) <= CAST_RANGE);
        if dead || now - at < 1.0 || !near {
            debug!("drop cast id={id} target={target} reason=\"too fast, too far or dead\"");
            return;
        }
        if let Some(p) = self.players.get_mut(&id) {
            p.cast_at = now;
        }
        self.send(target, &json!({"t": "buff", "from": id, "name": name, "spell": spell}));
    }

    fn on_hit(&mut self, now: f64, id: u32, mob: u32, dmg: f64, crit: bool, spell: bool) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        // a critical heavy blow with the best weapon, all Stärke of gear and
        // Bärenkraft: 2 · (1.6 · (1.6 · weapon + 15) + 6)
        let max = 5.5 * (12.0 + 4.0 * p.level as f64) + 70.0;
        let dmg = dmg.round();
        let why = if !p.placed || p.dead {
            "not placed or dead"
        } else if now - p.hit_at < HIT_EVERY {
            "too fast"
        } else if !(0.0..=max).contains(&dmg) {
            "too strong"
        } else {
            ""
        };
        if !why.is_empty() {
            debug!("drop hit id={id} mob={mob} dmg={dmg} reason=\"{why}\"");
            return;
        }
        let Some(m) = self.mobs.iter_mut().find(|m| m.id == mob) else {
            debug!("drop hit id={id} mob={mob} reason=\"no such mob\"");
            return;
        };
        // a beast on its way home evades
        if m.state == State::Dead || m.state == State::Home {
            debug!("drop hit id={id} mob={mob} reason=\"{}\"", m.state.name());
            return;
        }
        if dist(m.x, m.y, p.x, p.y) > if spell { SPELL_RANGE } else { HIT_RANGE } {
            debug!("drop hit id={id} mob={mob} reason=\"too far\"");
            return;
        }
        p.hit_at = now;
        if m.tag == 0 {
            m.tag = id;
        }
        if !m.hitters.contains(&id) {
            m.hitters.push(id);
        }
        if m.state == State::Idle {
            m.state = State::Fight;
            m.target = id;
        }
        m.hp = (m.hp - dmg as i32).max(0);
        let hit = json!({"t": "mobhit", "mob": mob, "by": id, "dmg": dmg as i32, "crit": crit, "hp": m.hp});
        if m.hp > 0 {
            self.broadcast(&hit, 0);
            return;
        }
        m.state = State::Dead;
        (m.dead_for, m.target, m.speed) = (0.0, 0, 0.0);
        let (tag, kind, level) = (m.tag, m.kind.clone(), m.level);
        // the tagger, and everyone else who fought it (if still here)
        let with: Vec<u32> = m.hitters.iter().copied().filter(|h| *h != tag).collect();
        let with: Vec<u32> = with.into_iter().filter(|h| self.players.contains_key(h)).collect();
        let killer = self.players.get(&tag).map_or("?", |p| p.name.as_str());
        info!("kill id={tag} name={killer:?} killed={kind} level={level} mob={mob} with={with:?}");
        self.kills += 1;
        self.broadcast(&hit, 0);
        self.broadcast(&json!({"t": "kill", "mob": mob, "by": tag, "with": with}), 0);
    }

    fn on_gather(&mut self, now: f64, id: u32, item: u32) {
        let Some(p) = self.players.get(&id) else {
            return;
        };
        let Some(it) = self.items.iter_mut().find(|i| i.id == item) else {
            debug!("drop gather id={id} item={item} reason=\"no such item\"");
            return;
        };
        let range = match it.what.as_str() {
            "henne" => HEN_RANGE,
            "sau" => SOW_RANGE,
            _ => HIT_RANGE,
        };
        if it.back_at.is_some() || !p.placed || dist(it.x, it.y, p.x, p.y) > range {
            debug!("drop gather id={id} item={item} reason=\"away or too far\"");
            return;
        }
        it.back_at = Some(now + ITEM_AWAY);
        self.broadcast(&json!({"t": "item", "id": item, "away": true}), 0);
        self.send(id, &json!({"t": "gathered", "item": item}));
    }

    pub fn tick(&mut self, now: f64) {
        let dt = (now - self.last_tick).clamp(0.0, 1.0);
        self.last_tick = now;
        self.wake_quest_beasts();
        self.move_beasts(dt);
        let rng = &mut self.rng;
        let back: Vec<Value> = self
            .items
            .iter_mut()
            .filter(|i| i.back_at.is_some_and(|t| now >= t))
            .map(|i| {
                i.back_at = None;
                // a herb grows again somewhere else in its patch
                if !i.spots.is_empty() {
                    let k = ((rng.next() * i.spots.len() as f64) as usize).min(i.spots.len() - 1);
                    [i.x, i.y] = i.spots[k];
                }
                json!({"t": "item", "id": i.id, "away": false, "x": r2(i.x), "y": r2(i.y)})
            })
            .collect();
        for msg in back {
            self.broadcast(&msg, 0);
        }
        self.send_players();
        self.send_mobs(now);
        if now - self.last_summary >= SUMMARY_EVERY {
            self.last_summary = now;
            self.summary();
        }
        for id in std::mem::take(&mut self.kicked) {
            if self.players.contains_key(&id) {
                warn!("kick id={id} reason=\"too slow\"");
                self.leave(now, id);
            }
        }
    }

    /// A quest's beasts come while a player online has the quest, and go when
    /// nobody has it any more (handed in, or the last one left).
    fn wake_quest_beasts(&mut self) {
        let mut events = Vec::new();
        for m in self.mobs.iter_mut() {
            let Some(q) = &self.dens[m.den].quest else {
                continue;
            };
            let wanted = self.players.values().any(|p| p.phases.iter().any(|x| x == q));
            if wanted && m.dormant {
                m.dormant = false;
                spawn(m, &self.dens[m.den], &mut self.rng);
                events.push(json!({"t": "spawn", "mob": m.object()}));
            } else if !wanted && !m.dormant {
                m.dormant = true;
                (m.state, m.dead_for, m.target, m.speed, m.tag) = (State::Dead, 0.0, 0, 0.0, 0);
                events.push(json!({"t": "kill", "mob": m.id, "by": 0}));
            }
        }
        for e in events {
            self.broadcast(&e, 0);
        }
    }

    /// The beasts: graze, notice a player, chase, bite, give up and go home.
    fn move_beasts(&mut self, dt: f64) {
        let mut events = Vec::new();
        // how many online have each quest: its beasts come back the sooner
        let mut on_quest: BTreeMap<&str, usize> = BTreeMap::new();
        for q in self.players.values().flat_map(|p| p.phases.iter()) {
            *on_quest.entry(q.as_str()).or_default() += 1;
        }
        for m in self.mobs.iter_mut() {
            m.speed = 0.0;
            let s = stats(&m.kind, m.level);
            match m.state {
                State::Dead => {
                    m.dead_for += dt;
                    // a quest's beasts come back sooner the more players have it, at most every 30 s
                    let respawn = match &self.dens[m.den].quest {
                        Some(q) => (s.respawn / on_quest.get(q.as_str()).copied().unwrap_or(1).max(1) as f64).max(QUEST_RESPAWN_MIN),
                        None => s.respawn,
                    };
                    if m.dead_for > respawn && !m.dormant {
                        spawn(m, &self.dens[m.den], &mut self.rng);
                        events.push(json!({"t": "spawn", "mob": m.object()}));
                    }
                }
                State::Idle => {
                    m.wait -= dt;
                    if m.wait <= 0.0 {
                        if dist(m.tx, m.ty, m.x, m.y) < 0.5 {
                            let a = self.rng.next() * std::f64::consts::TAU;
                            let r = self.rng.next() * s.roam;
                            m.tx = m.hx + a.cos() * r;
                            m.ty = m.hy + a.sin() * r;
                            m.wait = 2.0 + self.rng.next() * 5.0;
                        } else {
                            let (tx, ty) = (m.tx, m.ty);
                            m.walk(tx, ty, 1.6, dt);
                        }
                    }
                    // a quest's beasts go for a player however high
                    let any = self.dens[m.den].quest.is_some();
                    let nearest = self
                        .players
                        .values()
                        .filter(|p| p.placed && !p.dead && (any || p.level <= m.level + 4))
                        .map(|p| (dist(p.x, p.y, m.x, m.y), p.id))
                        .filter(|&(d, _)| d < s.aggro)
                        .min_by(|a, b| a.0.total_cmp(&b.0));
                    if let Some((_, id)) = nearest {
                        m.state = State::Fight;
                        m.target = id;
                    }
                }
                State::Fight => {
                    let target = self.players.get(&m.target).filter(|p| !p.dead);
                    let Some(p) = target else {
                        m.go_home();
                        continue;
                    };
                    if dist(m.x, m.y, m.hx, m.hy) > LEASH {
                        m.go_home();
                        continue;
                    }
                    if m.kind == "fuerst" {
                        let near = |q: &Player, lo: f64, hi: f64| q.placed && !q.dead && (lo..=hi).contains(&dist(q.x, q.y, m.x, m.y));
                        if m.casting > 0.0 {
                            // he stands and howls: whoever is still near when it ends is hit
                            (m.speed, m.casting) = (0.0, m.casting - dt);
                            if m.casting <= 0.0 {
                                let dmg = (s.bite.1 as f64 * HOWL_HIT).round() as u32;
                                for q in self.players.values().filter(|q| near(q, 0.0, HOWL_R)) {
                                    events.push(json!({"t": "bite", "mob": m.id, "target": q.id, "dmg": dmg, "spell": "heulen"}));
                                }
                            }
                            continue;
                        }
                        (m.howl, m.frost) = (m.howl - dt, m.frost - dt);
                        if m.howl <= 0.0 {
                            (m.howl, m.casting, m.speed) = (HOWL_EVERY, HOWL_CAST, 0.0);
                            events.push(json!({"t": "mobcast", "mob": m.id, "spell": "heulen", "time": HOWL_CAST}));
                            continue;
                        }
                        if m.frost <= 0.0 {
                            m.frost = FROST_EVERY;
                            let far: Vec<u32> = self.players.values().filter(|q| near(q, FROST_NEAR, FROST_FAR)).map(|q| q.id).collect();
                            if !far.is_empty() {
                                let id = far[((self.rng.next() * far.len() as f64) as usize).min(far.len() - 1)];
                                events.push(json!({"t": "bite", "mob": m.id, "target": id, "dmg": s.bite.1, "spell": "frost"}));
                            }
                        }
                    }
                    if dist(m.x, m.y, p.x, p.y) > 2.4 + s.size - 0.4 {
                        m.walk(p.x, p.y, s.run, dt);
                        m.swing = m.swing.max(0.6);
                        continue;
                    }
                    m.face = (p.x - m.x).atan2(p.y - m.y);
                    m.swing -= dt;
                    if m.swing <= 0.0 {
                        m.swing = 2.0;
                        let dmg = self.rng.range(s.bite.0, s.bite.1);
                        events.push(json!({"t": "bite", "mob": m.id, "target": p.id, "dmg": dmg}));
                    }
                }
                State::Home => {
                    m.hp = m.max_hp;
                    let (hx, hy) = (m.hx, m.hy);
                    m.walk(hx, hy, 11.0, dt);
                    if dist(m.x, m.y, hx, hy) < 1.0 {
                        m.state = State::Idle;
                        (m.tx, m.ty) = (m.x, m.y);
                    }
                }
            }
        }
        for e in events {
            self.broadcast(&e, 0);
        }
    }

    fn send_players(&mut self) {
        let rows: Vec<(u32, Value)> = self
            .players
            .values()
            .filter(|p| p.placed)
            .map(|p| (p.id, p.row()))
            .collect();
        let ids: Vec<u32> = self.players.keys().copied().collect();
        for id in ids {
            let list: Vec<&Value> = rows.iter().filter(|r| r.0 != id).map(|r| &r.1).collect();
            if !list.is_empty() {
                self.send(id, &json!({"t": "players", "list": list}));
            }
        }
    }

    /// Each player hears of the beasts near them: those that changed, all of
    /// them every 5 s, one that comes near at once, and which went out of
    /// sight (`out`), so the game hides them rather than show them stale.
    fn send_mobs(&mut self, now: f64) {
        let full = now - self.last_full >= FULL_MOBS_EVERY;
        if full {
            self.last_full = now;
        }
        let rows: Vec<(u32, f64, f64, Value, bool)> = self
            .mobs
            .iter_mut()
            .map(|m| {
                let row = m.row();
                let changed = row != m.last;
                if changed {
                    m.last = row.clone();
                }
                (m.id, m.x, m.y, row, changed)
            })
            .collect();
        let ids: Vec<u32> = self.players.keys().copied().collect();
        for id in ids {
            let Some(p) = self.players.get_mut(&id).filter(|p| p.placed) else {
                continue;
            };
            let mut list = Vec::new();
            let mut out = Vec::new();
            for (mob, x, y, row, changed) in &rows {
                let d = (x - p.x).hypot(y - p.y);
                let known = p.seen.contains(mob);
                if d <= VIEW || (known && d <= VIEW_LEAVE) {
                    if full || *changed || !known {
                        list.push(row);
                    }
                    p.seen.insert(*mob);
                } else if known {
                    p.seen.remove(mob);
                    out.push(*mob);
                }
            }
            let msg = match (list.is_empty(), out.is_empty()) {
                // every 5 s even with nothing to tell: the game hangs up on a line silent for 15 s
                (true, true) if !full => continue,
                (_, true) => json!({"t": "mobs", "list": list}),
                _ => json!({"t": "mobs", "list": list, "out": out}),
            };
            self.send(id, &msg);
        }
    }

    fn summary(&self) {
        let list: Vec<String> = self
            .players
            .values()
            .map(|p| format!("{} lvl={} at {:.0},{:.0}", p.name, p.level, p.x, p.y))
            .collect();
        info!("online n={} {}", self.players.len(), list.join("; "));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::mpsc::{channel, Receiver};

    fn world() -> World {
        let spawns = Spawns {
            dens: vec![Den {
                kind: "boar".into(),
                x: 100.0,
                y: 100.0,
                spots: vec![[100.0, 100.0]],
                n: 1,
                levels: None,
                quest: None,
            }],
            items: vec![
                ItemSpot {
                    id: 7,
                    what: "sheaf".into(),
                    x: 0.0,
                    y: 0.0,
                    spots: vec![],
                },
                ItemSpot {
                    id: 8,
                    what: "kraut".into(),
                    x: 2.0,
                    y: 0.0,
                    spots: vec![[3.0, 0.0], [4.0, 0.0]],
                },
                ItemSpot {
                    id: 9,
                    what: "henne".into(),
                    x: 0.0,
                    y: 0.0,
                    spots: vec![],
                },
            ],
        };
        let mut w = World::new(spawns, 50, "hi".into(), 42);
        let m = &mut w.mobs[0];
        m.level = 1;
        m.max_hp = stats("boar", 1).max_hp;
        m.hp = m.max_hp;
        m.wait = 100.0;
        w
    }

    /// Joins a player and puts them at (x, y).
    fn join(w: &mut World, level: i64, x: f64, y: f64) -> (u32, Receiver<String>) {
        let (tx, rx) = channel(10_000);
        let name = format!("Test{}", w.players.len());
        let id = w.hello(0.0, &name, "", level, 1, "test", tx, Value::Null).unwrap();
        w.on_move(0.0, id, [x, y, 0.0, 0.0, 0.0], false, 0);
        (id, rx)
    }

    fn got(rx: &mut Receiver<String>, t: &str) -> Vec<Value> {
        let mut out = Vec::new();
        while let Ok(s) = rx.try_recv() {
            let v: Value = serde_json::from_str(&s).unwrap();
            if v["t"] == t {
                out.push(v);
            }
        }
        out
    }

    /// Ticks from `from` to `to` seconds in steps of 0.1 s.
    fn run(w: &mut World, from: f64, to: f64) {
        let mut t = from;
        while t < to - 1e-9 {
            t += 0.1;
            w.tick(t);
        }
    }

    #[test]
    fn stats_match_the_game() {
        let s = stats("keiler", 6);
        assert_eq!(s.max_hp, 602);
        assert_eq!(s.bite, (18, 29));
        assert_eq!(stats("boar", 2).max_hp, 84);
        assert_eq!(stats("wolf", 4).bite, (10, 16));
        // softer and slower than a boar of its level, short-sighted, a homebody
        let w = stats("wolpertinger", 10);
        assert_eq!((w.max_hp, w.bite, w.aggro, w.size, w.respawn), (1560, (35, 54), 16.0, 1.6, 300.0));
        let m = stats("maggot", 3);
        assert_eq!((m.max_hp, m.bite), (64, (5, 8)));
        assert_eq!((m.aggro, m.run, m.roam), (3.0, 3.5, 3.0));
        let m = stats("maggot", 2);
        assert_eq!((m.max_hp, m.bite), (50, (4, 6)));
        let f = stats("fuerst", 15);
        assert_eq!((f.max_hp, f.bite), (11100, (83, 127)));
    }

    #[test]
    fn the_fuerst_howls_at_whoever_stays_near_and_freezes_who_stands_back() {
        let den = Den { kind: "fuerst".into(), x: 100.0, y: 100.0, spots: vec![[100.0, 100.0]], n: 1, levels: None, quest: None };
        let mut w = World::new(Spawns { dens: vec![den], items: vec![] }, 50, "hi".into(), 42);
        let (near, mut rx) = join(&mut w, 15, 102.0, 100.0);
        let (far, _rf) = join(&mut w, 15, 120.0, 100.0);
        // 6 s in he starts to howl: a cast for all to see
        run(&mut w, 0.0, 6.3);
        let all: Vec<Value> = std::iter::from_fn(|| rx.try_recv().ok()).map(|m| serde_json::from_str(&m).unwrap()).collect();
        let casts: Vec<&Value> = all.iter().filter(|v| v["t"] == "mobcast").collect();
        assert_eq!(casts.len(), 1);
        assert_eq!(casts[0]["spell"], "heulen");
        // meanwhile his frost has found the one standing back
        let frost: Vec<&Value> = all.iter().filter(|v| v["t"] == "bite" && v["spell"] == "frost").collect();
        assert_eq!(frost.len(), 1);
        assert_eq!(frost[0]["target"], far);
        assert_eq!(frost[0]["dmg"], 127);
        // he does not move while he howls; then only who is within 12 m is hit
        let at = (w.mobs[0].x, w.mobs[0].y);
        run(&mut w, 6.3, 9.0);
        assert_eq!((w.mobs[0].x, w.mobs[0].y), at);
        let howls: Vec<Value> = got(&mut rx, "bite").into_iter().filter(|b| b["spell"] == "heulen").collect();
        assert_eq!(howls.len(), 1);
        assert_eq!(howls[0]["target"], near);
        assert_eq!(howls[0]["dmg"], 229);
    }

    #[test]
    fn the_others_see_what_a_player_wears() {
        let mut w = World::new(Spawns { dens: vec![], items: vec![] }, 50, "hi".into(), 42);
        let (a, _) = join(&mut w, 5, 0.0, 0.0);
        let (_, mut rx) = join(&mut w, 5, 1.0, 1.0);
        w.handle(1.0, a, ClientMsg::Look { gear: vec!["schwert".into(), "kettenhemd".into()] });
        let looks = got(&mut rx, "look");
        assert_eq!(looks.len(), 1);
        assert_eq!(looks[0]["gear"], json!(["schwert", "kettenhemd"]));
        assert_eq!(w.players[&a].object()["look"], json!(["schwert", "kettenhemd"]));
        // nothing that is not an item id, and no more than five
        w.handle(2.0, a, ClientMsg::Look { gear: vec!["<b>".into()] });
        w.handle(2.0, a, ClientMsg::Look { gear: vec!["a".into(); 6] });
        assert!(got(&mut rx, "look").is_empty());
        assert_eq!(w.players[&a].look, vec!["schwert", "kettenhemd"]);
    }

    #[test]
    fn a_quests_beasts_are_there_only_while_somebody_has_it() {
        let thieves = Den { kind: "dieb".into(), x: 50.0, y: 50.0, spots: vec![[50.0, 50.0]], n: 2, levels: None, quest: Some("diebe".into()) };
        let mut w = World::new(Spawns { dens: vec![thieves], items: vec![] }, 50, "hi".into(), 42);
        assert!(w.mobs.iter().all(|m| m.dormant && m.state == State::Dead), "nobody has the quest yet");
        let (a, mut rx) = join(&mut w, 5, 0.0, 0.0);
        w.tick(1.0);
        assert!(w.mobs.iter().all(|m| m.dormant), "a player without the quest calls nobody");
        w.handle(1.1, a, ClientMsg::Phase { quests: vec!["diebe".into()] });
        w.tick(1.2);
        assert!(w.mobs.iter().all(|m| !m.dormant && m.state == State::Idle), "the quest calls them");
        assert_eq!(got(&mut rx, "spawn").len(), 2);
        // killed while somebody has the quest: back after 120 s for one player, 60 s for two
        let (b, _rb) = join(&mut w, 5, 0.0, 0.0);
        w.handle(1.25, b, ClientMsg::Phase { quests: vec!["diebe".into()] });
        for m in w.mobs.iter_mut() {
            (m.state, m.dead_for) = (State::Dead, 0.0);
        }
        for k in 1..=55 {
            w.tick(1.25 + k as f64);
        }
        assert!(w.mobs.iter().all(|m| m.state == State::Dead), "not yet after 55 s");
        for k in 56..=65 {
            w.tick(1.25 + k as f64);
        }
        assert!(w.mobs.iter().all(|m| m.state != State::Dead), "back after a minute with two on the quest");
        w.leave(70.0, b);
        // they do not come back by themselves while away
        w.handle(1.3, a, ClientMsg::Phase { quests: vec![] });
        w.tick(1.4);
        assert!(w.mobs.iter().all(|m| m.dormant && m.state == State::Dead));
        assert_eq!(got(&mut rx, "kill").len(), 2);
        for k in 0..20 {
            w.tick(2.0 + k as f64);
        }
        assert!(w.mobs.iter().all(|m| m.state == State::Dead), "no respawn while nobody has the quest");
        // the last one with the quest leaving sends them away too
        w.handle(30.0, a, ClientMsg::Phase { quests: vec!["diebe".into()] });
        w.tick(30.1);
        w.leave(30.2, a);
        w.tick(30.3);
        assert!(w.mobs.iter().all(|m| m.dormant));
    }

    #[test]
    fn a_den_can_set_the_levels() {
        let den = |levels| Den { kind: "buck".into(), x: 0.0, y: 0.0, spots: vec![], n: 20, levels, quest: None };
        let spawns = Spawns { dens: vec![den(Some([7, 9])), den(None)], items: vec![] };
        let w = World::new(spawns, 50, "hi".into(), 42);
        assert!(w.mobs[..20].iter().all(|m| (7..=9).contains(&m.level)));
        assert!(w.mobs[..20].iter().any(|m| m.level == 7) && w.mobs[..20].iter().any(|m| m.level == 9));
        assert!(w.mobs[20..].iter().all(|m| m.level == 6));
        // a buck is as tough as a boar of its level
        assert_eq!(stats("buck", 7).max_hp, stats("boar", 7).max_hp);
    }

    #[test]
    fn aggro_picks_the_nearest_valid_player() {
        let mut w = world();
        let (_high, _r1) = join(&mut w, 20, 103.0, 100.0); // too high for a level 1 boar
        let (dead, _r2) = join(&mut w, 1, 101.0, 100.0);
        w.on_move(0.0, dead, [101.0, 100.0, 0.0, 0.0, 0.0], true, 0);
        let (far, _r3) = join(&mut w, 1, 108.0, 100.0);
        let (near, _r4) = join(&mut w, 5, 106.0, 100.0); // 5 <= 1 + 4
        let (_out, _r5) = join(&mut w, 1, 110.0, 100.0); // outside 9 m
        w.tick(0.1);
        assert_eq!(w.mobs[0].state, State::Fight);
        assert_eq!(w.mobs[0].target, near);
        assert_ne!(w.mobs[0].target, far);
    }

    #[test]
    fn no_aggro_on_players_too_high() {
        let mut w = world();
        let (_id, _rx) = join(&mut w, 6, 102.0, 100.0);
        run(&mut w, 0.0, 1.0);
        assert_eq!(w.mobs[0].state, State::Idle);
    }

    #[test]
    fn a_quests_beasts_go_for_players_too_high() {
        let thieves = Den { kind: "dieb".into(), x: 50.0, y: 50.0, spots: vec![[50.0, 50.0]], n: 2, levels: None, quest: Some("diebe".into()) };
        let mut w = World::new(Spawns { dens: vec![thieves], items: vec![] }, 50, "hi".into(), 42);
        let (a, _rx) = join(&mut w, 20, 52.0, 50.0);
        w.handle(0.1, a, ClientMsg::Phase { quests: vec!["diebe".into()] });
        run(&mut w, 0.2, 1.0);
        assert!(w.mobs.iter().all(|m| m.state == State::Fight && m.target == a));
    }

    #[test]
    fn leash_sends_a_beast_home_and_heals_it() {
        let mut w = world();
        let (id, _rx) = join(&mut w, 1, 105.0, 100.0);
        w.on_hit(1.0, id, 1, 10.0, false, false);
        assert_eq!(w.mobs[0].tag, id);
        let m = &mut w.mobs[0];
        (m.x, m.y) = (160.0, 100.0);
        w.players.get_mut(&id).unwrap().x = 160.0; // chased far away
        w.tick(1.1);
        let m = &w.mobs[0];
        assert_eq!(m.state, State::Home);
        assert_eq!(m.hp, m.max_hp);
        assert_eq!(m.tag, 0);
        run(&mut w, 1.1, 8.0);
        let m = &w.mobs[0];
        assert_eq!(m.state, State::Idle);
        assert!(dist(m.x, m.y, 100.0, 100.0) < 1.0);
    }

    #[test]
    fn beast_bites_its_target() {
        let mut w = world();
        let (id, mut rx) = join(&mut w, 1, 101.0, 100.0);
        run(&mut w, 0.0, 0.5);
        assert!(got(&mut rx, "bite").is_empty());
        run(&mut w, 0.5, 2.5);
        let bites = got(&mut rx, "bite");
        assert_eq!(bites.len(), 1);
        assert_eq!(bites[0]["target"], id);
        let dmg = bites[0]["dmg"].as_u64().unwrap();
        assert!((4..=7).contains(&dmg));
    }

    #[test]
    fn target_leaving_sends_the_beast_home() {
        let mut w = world();
        let (id, _rx) = join(&mut w, 1, 101.0, 100.0);
        w.tick(0.1);
        assert_eq!(w.mobs[0].target, id);
        w.leave(0.2, id);
        assert_eq!(w.mobs[0].state, State::Home);
    }

    #[test]
    fn the_first_hitter_gets_the_kill() {
        let mut w = world();
        let (a, mut ra) = join(&mut w, 20, 102.0, 100.0);
        let (b, mut rb) = join(&mut w, 20, 98.0, 100.0);
        w.on_hit(1.0, a, 1, 5.0, false, false);
        w.on_hit(1.0, b, 1, 200.0, true, false);
        assert_eq!(w.mobs[0].state, State::Dead);
        for rx in [&mut ra, &mut rb] {
            let kills = got(rx, "kill");
            assert_eq!(kills.len(), 1);
            assert_eq!(kills[0]["by"], a);
        }
        let m = w.metrics(5.0);
        for line in [
            "wow_players 2\n",
            "wow_beasts_alive 0\n",
            "wow_joins_total 2\n",
            "wow_kills_total 1\n",
            "wow_uptime_seconds 5\n",
        ] {
            assert!(m.contains(line), "{line:?} missing in\n{m}");
        }
    }

    #[test]
    fn the_server_says_how_many_play() {
        let mut w = world();
        assert_eq!(w.info(), json!({"t": "info", "players": 0, "max": 50, "build": BUILD, "commit": COMMIT}));
        let _a = join(&mut w, 1, 300.0, 300.0);
        assert_eq!(w.info()["players"], 1);
    }

    #[test]
    fn the_others_see_what_a_player_rides() {
        let mut w = world();
        let (a, _ra) = join(&mut w, 1, 300.0, 300.0);
        let (_b, mut rb) = join(&mut w, 1, 310.0, 300.0);
        w.on_move(0.1, a, [301.0, 300.0, 0.0, 0.0, 15.0], false, 7);
        run(&mut w, 0.1, 0.5);
        let rows = got(&mut rb, "players");
        assert_eq!(rows.last().unwrap()["list"][0][7], 7);
        // falling dead takes him off it
        w.on_move(0.3, a, [301.0, 300.0, 0.0, 0.0, 0.0], true, 7);
        assert_eq!(w.players[&a].mount, 0);
    }

    #[test]
    fn a_spell_reaches_farther_than_the_axe() {
        let mut w = world();
        let (a, mut rx) = join(&mut w, 20, 125.0, 100.0); // 25 m away
        w.on_hit(1.0, a, 1, 5.0, false, false);
        assert!(got(&mut rx, "mobhit").is_empty());
        w.on_hit(1.0, a, 1, 5.0, false, true);
        assert_eq!(got(&mut rx, "mobhit").len(), 1);
        // and wakes the beast, which comes for the caster
        assert_eq!(w.mobs[0].state, State::Fight);
    }

    #[test]
    fn a_dead_beast_respawns_after_its_timer() {
        let mut w = world();
        let (a, mut rx) = join(&mut w, 20, 102.0, 100.0);
        w.on_hit(0.0, a, 1, 200.0, false, false);
        run(&mut w, 0.0, 24.9);
        assert_eq!(w.mobs[0].state, State::Dead);
        assert!(got(&mut rx, "spawn").is_empty());
        run(&mut w, 24.9, 25.5);
        let m = &w.mobs[0];
        assert_eq!(m.state, State::Idle);
        assert_eq!((m.hp, m.tag), (m.max_hp, 0));
        let spawns = got(&mut rx, "spawn");
        assert_eq!(spawns.len(), 1);
        assert_eq!(spawns[0]["mob"]["id"], 1);
    }

    #[test]
    fn everybody_who_fought_shares_the_kill() {
        let mut w = world();
        let (a, mut ra) = join(&mut w, 20, 102.0, 100.0);
        let (b, _rb) = join(&mut w, 20, 98.0, 100.0);
        let (c, _rc) = join(&mut w, 20, 99.0, 100.0);
        w.on_hit(1.0, a, 1, 5.0, false, false);
        w.on_hit(1.0, b, 1, 5.0, false, false);
        w.on_hit(1.0, c, 1, 400.0, true, false);
        let kills = got(&mut ra, "kill");
        assert_eq!(kills[0]["by"], a, "the first hitter still tags it");
        assert_eq!(kills[0]["with"], json!([b, c]));
    }

    #[test]
    fn friendly_spells_reach_near_players_only() {
        let mut w = world();
        let (a, _ra) = join(&mut w, 5, 100.0, 100.0);
        let (b, mut rb) = join(&mut w, 5, 130.0, 100.0);
        let (c, mut rc) = join(&mut w, 5, 300.0, 100.0);
        w.on_cast(1.0, a, b, "regen");
        let buffs = got(&mut rb, "buff");
        assert_eq!((buffs[0]["spell"].as_str(), buffs[0]["from"].as_u64()), (Some("regen"), Some(a as u64)));
        w.on_cast(1.5, a, b, "heal");
        assert!(got(&mut rb, "buff").is_empty(), "one a second");
        w.on_cast(3.0, a, c, "heal");
        assert!(got(&mut rc, "buff").is_empty(), "too far");
        w.on_cast(4.0, a, b, "bolt");
        assert!(got(&mut rb, "buff").is_empty(), "only friendly spells");
    }

    #[test]
    fn a_herb_grows_again_elsewhere_in_its_patch() {
        let mut w = world();
        let (a, mut rx) = join(&mut w, 1, 2.0, 0.0);
        w.on_gather(1.0, a, 8);
        run(&mut w, 1.0, 31.5);
        let back = got(&mut rx, "item").into_iter().find(|m| m["id"] == 8 && m["away"] == false).unwrap();
        let x = back["x"].as_f64().unwrap();
        assert!(x == 3.0 || x == 4.0, "at one of its spots, not {x}");
        assert_eq!(w.items[1].x, x);
    }

    #[test]
    fn hits_are_checked() {
        let mut w = world();
        let (a, _rx) = join(&mut w, 1, 109.0, 100.0);
        let full = w.mobs[0].max_hp;
        w.on_hit(1.0, a, 1, 5.0, false, false); // 9 m away
        assert_eq!(w.mobs[0].hp, full);
        w.on_move(1.0, a, [105.0, 100.0, 0.0, 0.0, 0.0], false, 0);
        w.on_hit(1.0, a, 1, 5.5 * 16.0 + 71.0, false, false); // too strong for level 1
        assert_eq!(w.mobs[0].hp, full);
        w.on_hit(1.0, a, 1, 5.0, false, false);
        assert_eq!(w.mobs[0].hp, full - 5);
        w.on_hit(1.5, a, 1, 5.0, false, false); // too fast
        assert_eq!(w.mobs[0].hp, full - 5);
        w.on_hit(1.7, a, 1, 5.0, false, false);
        assert_eq!(w.mobs[0].hp, full - 10);
        w.on_hit(1.7, a, 99, 5.0, false, false); // no such mob: no panic
    }

    #[test]
    fn gathering_takes_an_item_away_for_30_s() {
        let mut w = world();
        let (a, mut rx) = join(&mut w, 1, 3.0, 0.0);
        let (b, _rb) = join(&mut w, 1, 9.0, 0.0);
        w.on_gather(1.0, b, 7); // too far
        assert!(w.items[0].back_at.is_none());
        w.on_gather(1.0, b, 9); // a hen may have run that far
        assert!(w.items[2].back_at.is_some());
        w.on_gather(1.0, a, 7);
        assert!(w.items[0].back_at.is_some());
        assert_eq!(got(&mut rx, "gathered").len(), 1);
        w.on_gather(2.0, a, 7); // already away
        assert!(got(&mut rx, "gathered").is_empty());
        run(&mut w, 1.0, 30.9);
        assert!(w.items[0].back_at.is_some());
        run(&mut w, 30.9, 31.1);
        assert!(w.items[0].back_at.is_none());
        let items = got(&mut rx, "item");
        assert_eq!(items.last().unwrap()["away"], false);
    }

    #[test]
    fn chat_is_rate_limited() {
        let mut w = world();
        let (a, mut rx) = join(&mut w, 1, 0.0, 0.0);
        let mut sent = 0;
        for t in [0.0, 0.5, 1.0, 2.0, 3.0, 4.0, 5.0, 10.5] {
            w.on_chat(t, a, "Servus");
            let n = got(&mut rx, "chat").len();
            sent += n;
            let expect = !matches!(t, 0.5 | 5.0);
            assert_eq!(n == 1, expect, "at {t}");
        }
        assert_eq!(sent, 6);
        w.on_chat(20.0, a, "   ");
        w.on_chat(21.0, a, &"x".repeat(201));
        assert!(got(&mut rx, "chat").is_empty());
    }

    #[test]
    fn hello_is_checked() {
        let mut w = world();
        let (tx, _rx) = channel(10);
        assert!(w.hello(0.0, "  ", "", 1, 1, "t", tx.clone(), Value::Null).is_err());
        assert!(w.hello(0.0, "a\nb", "", 1, 1, "t", tx.clone(), Value::Null).is_err());
        assert!(w
            .hello(0.0, &"x".repeat(17), "", 1, 1, "t", tx.clone(), Value::Null)
            .is_err());
        assert!(w
            .hello(0.0, "Gromsch", "Bande", 1, 1, "t", tx.clone(), Value::Null)
            .is_err());
        assert!(w.hello(0.0, "Gromsch", "", 21, 1, "t", tx.clone(), Value::Null).is_err());
        assert!(w.hello(0.0, "Gromsch", "", 1, 2, "t", tx.clone(), Value::Null).is_err());
        assert!(w
            .hello(0.0, " Gromsch ", "Schwallclub", 4, 1, "t", tx.clone(), Value::Null)
            .is_ok());
        assert_eq!(w.players.values().next().unwrap().name, "Gromsch");
        // one hero, one player: the same name in any case is refused while online
        assert!(w.hello(0.0, "gromsch", "", 1, 1, "t", tx, Value::Null).is_err());
    }

    #[test]
    fn far_jumps_are_ignored_unless_dead() {
        let mut w = world();
        let (a, _rx) = join(&mut w, 1, 0.0, 0.0);
        w.on_move(0.1, a, [20.0, 0.0, 0.0, 0.0, 0.0], false, 0);
        assert_eq!(w.players[&a].x, 0.0);
        w.on_move(0.2, a, [0.0, 0.0, 0.0, 0.0, 0.0], true, 0);
        w.on_move(0.3, a, [500.0, 0.0, 0.0, 0.0, 0.0], false, 0);
        assert_eq!(w.players[&a].x, 500.0);
    }

    #[test]
    fn the_stone_brings_a_hero_home_to_the_inn_from_anywhere() {
        let mut w = world();
        let (a, _rx) = join(&mut w, 1, 0.0, 0.0);
        w.on_move(0.1, a, [HOME.0 + 3.0, HOME.1 - 2.0, 0.0, 0.0, 0.0], false, 0);
        assert_eq!(w.players[&a].x, HOME.0 + 3.0);
        // and nowhere else
        w.on_move(0.2, a, [HOME.0 + 300.0, HOME.1, 0.0, 0.0, 0.0], false, 0);
        assert_eq!(w.players[&a].x, HOME.0 + 3.0);
    }

    #[test]
    fn only_changed_mobs_are_sent() {
        let mut w = world();
        let (_a, mut rx) = join(&mut w, 20, 0.0, 0.0);
        w.tick(0.1);
        assert_eq!(got(&mut rx, "mobs").len(), 1); // first sight
        w.tick(0.2);
        assert!(got(&mut rx, "mobs").is_empty()); // the boar waits
        run(&mut w, 0.2, 5.2);
        assert_eq!(got(&mut rx, "mobs").len(), 1); // all of them every 5 s
    }

    #[test]
    fn a_player_hears_only_of_beasts_near_them() {
        let mut w = world();
        let boar = w.mobs[0].id;
        let (a, mut rx) = join(&mut w, 20, 500.0, 100.0);
        w.tick(0.1);
        // 400 m off: the welcome told of it, now it goes out of sight
        let m = got(&mut rx, "mobs");
        assert_eq!(m.len(), 1);
        assert_eq!(m[0]["out"], json!([boar]));
        assert_eq!(m[0]["list"], json!([]));
        run(&mut w, 0.1, 5.2);
        // nothing of it, not even every 5 s: only a sign of life, or the game hangs up
        assert_eq!(got(&mut rx, "mobs"), [json!({"t": "mobs", "list": []})]);
        // walking near: it is sent at once, though it has not moved
        for (t, x) in [(30.0, 380.0), (45.0, 260.0), (46.0, 270.0)] {
            w.on_move(t, a, [x, 100.0, 0.0, 0.0, 0.0], false, 0);
        }
        w.tick(47.0);
        let m = got(&mut rx, "mobs");
        assert_eq!(m.len(), 1);
        assert_eq!(m[0]["list"][0][0], json!(boar));
        assert!(m[0].get("out").is_none());
        // a step back past 170 m but within 185 m: still heard of, no flicker
        w.on_move(48.0, a, [280.0, 100.0, 0.0, 0.0, 0.0], false, 0);
        run(&mut w, 47.0, 53.0);
        assert!(got(&mut rx, "mobs").iter().all(|m| m.get("out").is_none()));
    }
}

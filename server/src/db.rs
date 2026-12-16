//! The heroes on disk: SQLite, one file. Accounts are names; a password, once
//! given, locks the name to it. See `docs/multiplayer.md`.

use argon2::{
    password_hash::{phc::PasswordHash, PasswordHasher, PasswordVerifier},
    Argon2,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Map, Value};
use std::{
    fmt::Write,
    sync::{Mutex, MutexGuard},
    time::{SystemTime, UNIX_EPOCH},
};

/// The schema, step by step. A step runs once, in order; `PRAGMA user_version`
/// counts the steps done. Never change a step that is out: add a new one.
const MIGRATIONS: &[&str] = &[
    // 1: accounts, heroes, their quests and bags, and what they looted and sold
    "CREATE TABLE accounts (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password TEXT,
        created INTEGER NOT NULL,
        seen INTEGER NOT NULL,
        claimed INTEGER
    );
    CREATE TABLE heroes (
        account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        level INTEGER NOT NULL,
        xp INTEGER NOT NULL,
        x REAL,
        y REAL,
        copper INTEGER NOT NULL,
        saved INTEGER NOT NULL
    );
    CREATE TABLE quests (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        quest TEXT NOT NULL,
        progress INTEGER NOT NULL,
        started INTEGER NOT NULL,
        done INTEGER,
        PRIMARY KEY (account, quest)
    );
    CREATE TABLE bag (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        slot INTEGER NOT NULL,
        item TEXT NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (account, slot)
    );
    CREATE TABLE loot (
        account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        copper INTEGER NOT NULL DEFAULT 0,
        items INTEGER NOT NULL DEFAULT 0,
        sold_copper INTEGER NOT NULL DEFAULT 0,
        sold_items INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE looted (
        item TEXT PRIMARY KEY,
        count INTEGER NOT NULL
    );",
    // 2: what heroes wear, the spells they learnt, their tips, what they spent
    "CREATE TABLE gear (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        slot TEXT NOT NULL,
        item TEXT NOT NULL,
        PRIMARY KEY (account, slot)
    );
    CREATE TABLE spells (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        spell TEXT NOT NULL,
        learned INTEGER NOT NULL,
        PRIMARY KEY (account, spell)
    );
    ALTER TABLE heroes ADD COLUMN tips TEXT;
    ALTER TABLE loot ADD COLUMN spent_copper INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE loot ADD COLUMN bought_items INTEGER NOT NULL DEFAULT 0;",
    // 3: the action bar, twelve slots of [kind, id] or null, as JSON: a bar
    // with every slot empty is not the same as none kept
    "ALTER TABLE heroes ADD COLUMN bar TEXT;",
    // 4: bags bought at Murk make the bag longer
    "ALTER TABLE heroes ADD COLUMN bag_slots INTEGER NOT NULL DEFAULT 16;",
    // 5: only an explicit empty gear object means the hero took everything off
    "ALTER TABLE heroes ADD COLUMN gear_empty INTEGER NOT NULL DEFAULT 0;",
];

/// Slots of the action bar (src/spells.js BAR_SIZE).
const BAR_SIZE: usize = 12;

/// Where gear is worn (src/loot.js SLOTS).
const SLOTS: &[&str] = &["weapon", "head", "chest", "legs", "feet"];

const BAG_SLOTS: usize = 16;
/// With every bag bought (src/loot.js BAG_MAX).
const BAG_MAX: usize = 32;
const STACK: i64 = 20;
const MAX_QUESTS: usize = 200;
const MAX_ID: usize = 32;
/// Most copper or items one loot or sale may bring; a slain Keiler gives a few silver.
const MAX_GAIN: i64 = 100_000;

pub struct Db {
    conn: Mutex<Connection>,
}

/// Why a hero may not come in.
#[derive(Debug, PartialEq)]
pub enum Refused {
    /// The name has a password and this is not it.
    Password,
    /// The password is too short or too long.
    BadPassword,
    Broken(String),
}

impl From<String> for Refused {
    fn from(e: String) -> Self {
        Refused::Broken(e)
    }
}

impl From<rusqlite::Error> for Refused {
    fn from(e: rusqlite::Error) -> Self {
        Refused::Broken(e.to_string())
    }
}

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
}

impl Db {
    /// Opens (or makes) the file and brings its schema up to date.
    pub fn open(path: &str) -> Result<Db, String> {
        let conn = Connection::open(path).map_err(|e| format!("{path}: {e}"))?;
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
            .map_err(|e| format!("{path}: {e}"))?;
        migrate(&conn).map_err(|e| format!("{path}: {e}"))?;
        Ok(Db { conn: Mutex::new(conn) })
    }

    fn conn(&self) -> MutexGuard<'_, Connection> {
        self.conn.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Lets a hero in by name. A new name becomes an account, with `save` (the
    /// browser's hero) as its hero if one came. A name with a password needs
    /// it; a name without one takes the password given, if any, and is locked
    /// to it from then on. Returns the account, its name as first written, and
    /// its hero (null for a new hero who starts from nothing).
    pub fn login(&self, name: &str, password: &str, save: Option<&Value>) -> Result<(i64, String, Value), Refused> {
        if !password.is_empty() && !(4..=128).contains(&password.chars().count()) {
            return Err(Refused::BadPassword);
        }
        let mut conn = self.conn();
        let found: Option<(i64, Option<String>)> = conn
            .query_row("SELECT id, password FROM accounts WHERE name = ?1", [name], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()?;
        let t = now();
        let id = match found {
            Some((id, Some(hash))) => {
                if !verify(password, &hash) {
                    return Err(Refused::Password);
                }
                id
            }
            Some((id, None)) => {
                if !password.is_empty() {
                    conn.execute(
                        "UPDATE accounts SET password = ?1, claimed = ?2 WHERE id = ?3",
                        params![hash(password), t, id],
                    )?;
                }
                id
            }
            None => {
                let pw = (!password.is_empty()).then(|| hash(password));
                let tx = conn.transaction()?;
                tx.execute(
                    "INSERT INTO accounts (name, password, created, seen, claimed) VALUES (?1, ?2, ?3, ?3, ?4)",
                    params![name, pw, t, pw.as_ref().map(|_| t)],
                )?;
                let id = tx.last_insert_rowid();
                if let Some(save) = save {
                    store(&tx, id, save)?;
                }
                tx.commit()?;
                id
            }
        };
        conn.execute("UPDATE accounts SET seen = ?1 WHERE id = ?2", params![t, id])?;
        let name: String = conn.query_row("SELECT name FROM accounts WHERE id = ?1", [id], |r| r.get(0))?;
        Ok((id, name, hero(&conn, id)?))
    }

    /// Keeps the hero as the game has it now.
    pub fn save(&self, account: i64, save: &Value) -> Result<(), String> {
        let mut conn = self.conn();
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        store(&tx, account, save)?;
        tx.commit().map_err(|e| e.to_string())
    }

    /// Counts what a hero looted: copper, and items by their id.
    pub fn looted(&self, account: i64, copper: i64, items: &[String]) -> Result<(), String> {
        let copper = copper.clamp(0, MAX_GAIN);
        let items: Vec<&String> = items.iter().filter(|i| valid_id(i)).take(10).collect();
        let mut conn = self.conn();
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        tx.execute(
            "INSERT INTO loot (account, copper, items) VALUES (?1, ?2, ?3)
             ON CONFLICT(account) DO UPDATE SET copper = copper + ?2, items = items + ?3",
            params![account, copper, items.len() as i64],
        )
        .map_err(|e| e.to_string())?;
        for item in items {
            tx.execute(
                "INSERT INTO looted (item, count) VALUES (?1, 1) ON CONFLICT(item) DO UPDATE SET count = count + 1",
                [item],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())
    }

    /// Counts what a hero paid a trader or the inn.
    pub fn bought(&self, account: i64, copper: i64, items: i64) -> Result<(), String> {
        self.conn()
            .execute(
                "INSERT INTO loot (account, spent_copper, bought_items) VALUES (?1, ?2, ?3)
                 ON CONFLICT(account) DO UPDATE SET spent_copper = spent_copper + ?2, bought_items = bought_items + ?3",
                params![account, copper.clamp(0, MAX_GAIN), items.clamp(0, 10)],
            )
            .map(|_| ())
            .map_err(|e| e.to_string())
    }

    /// Counts what a hero sold to a trader.
    pub fn sold(&self, account: i64, copper: i64, items: i64) -> Result<(), String> {
        self.conn()
            .execute(
                "INSERT INTO loot (account, sold_copper, sold_items) VALUES (?1, ?2, ?3)
                 ON CONFLICT(account) DO UPDATE SET sold_copper = sold_copper + ?2, sold_items = sold_items + ?3",
                params![account, copper.clamp(0, MAX_GAIN), items.clamp(0, BAG_MAX as i64 * STACK)],
            )
            .map(|_| ())
            .map_err(|e| e.to_string())
    }

    /// The numbers of all heroes for /metrics, Prometheus text. Money in copper:
    /// 100 copper make a silver, 10000 a gold.
    pub fn metrics(&self) -> Result<String, String> {
        self.metrics_inner().map_err(|e| e.to_string())
    }

    fn metrics_inner(&self) -> rusqlite::Result<String> {
        let conn = self.conn();
        let one = |sql: &str| conn.query_row(sql, [], |r| r.get::<_, i64>(0));
        let mut out = String::new();
        let mut put = |name: &str, kind: &str, value: i64| {
            let _ = writeln!(out, "# TYPE {name} {kind}\n{name} {value}");
        };
        put("wow_accounts", "gauge", one("SELECT COUNT(*) FROM accounts")?);
        put("wow_accounts_claimed", "gauge", one("SELECT COUNT(*) FROM accounts WHERE password IS NOT NULL")?);
        put("wow_accounts_seen_today", "gauge", one(&format!("SELECT COUNT(*) FROM accounts WHERE seen > {}", now() - 86400))?);
        put("wow_copper_held", "gauge", one("SELECT COALESCE(SUM(copper), 0) FROM heroes")?);
        put("wow_copper_looted_total", "counter", one("SELECT COALESCE(SUM(copper), 0) FROM loot")?);
        put("wow_items_looted_total", "counter", one("SELECT COALESCE(SUM(items), 0) FROM loot")?);
        put("wow_copper_sold_total", "counter", one("SELECT COALESCE(SUM(sold_copper), 0) FROM loot")?);
        put("wow_items_sold_total", "counter", one("SELECT COALESCE(SUM(sold_items), 0) FROM loot")?);
        put("wow_quests_started_total", "counter", one("SELECT COUNT(*) FROM quests")?);
        put("wow_quests_completed_total", "counter", one("SELECT COUNT(*) FROM quests WHERE done IS NOT NULL")?);
        put("wow_bag_items", "gauge", one("SELECT COALESCE(SUM(count), 0) FROM bag")?);
        put("wow_copper_spent_total", "counter", one("SELECT COALESCE(SUM(spent_copper), 0) FROM loot")?);
        put("wow_items_bought_total", "counter", one("SELECT COALESCE(SUM(bought_items), 0) FROM loot")?);
        // what the pages hold and what is free inside the file (VACUUM gives it back)
        let page = one("PRAGMA page_size")?;
        let free = one("PRAGMA freelist_count")?;
        put("wow_db_used_bytes", "gauge", (one("PRAGMA page_count")? - free) * page);
        put("wow_db_free_bytes", "gauge", free * page);
        let mut lines = |head: &str, sql: &str, label: &str| -> rusqlite::Result<()> {
            let _ = writeln!(out, "{head}");
            let mut q = conn.prepare(sql)?;
            let rows = q.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?, r.get::<_, String>(2)?)))?;
            for row in rows {
                let (key, n, metric) = row?;
                let _ = writeln!(out, "{metric}{{{label}=\"{}\"}} {n}", key.replace(['"', '\\', '\n'], ""));
            }
            Ok(())
        };
        lines(
            "# TYPE wow_heroes_by_level gauge",
            "SELECT CAST(level AS TEXT), COUNT(*), 'wow_heroes_by_level' FROM heroes GROUP BY level ORDER BY level",
            "level",
        )?;
        lines(
            "# TYPE wow_quest_started_total counter",
            "SELECT quest, COUNT(*), 'wow_quest_started_total' FROM quests GROUP BY quest ORDER BY quest",
            "quest",
        )?;
        lines(
            "# TYPE wow_quest_completed_total counter",
            "SELECT quest, COUNT(*), 'wow_quest_completed_total' FROM quests WHERE done IS NOT NULL GROUP BY quest ORDER BY quest",
            "quest",
        )?;
        lines(
            "# TYPE wow_spell_learned gauge",
            "SELECT spell, COUNT(*), 'wow_spell_learned' FROM spells GROUP BY spell ORDER BY spell",
            "spell",
        )?;
        lines(
            "# TYPE wow_gear_worn gauge",
            "SELECT item, COUNT(*), 'wow_gear_worn' FROM gear GROUP BY item ORDER BY item",
            "item",
        )?;
        lines(
            "# TYPE wow_item_looted_total counter",
            "SELECT item, count, 'wow_item_looted_total' FROM looted ORDER BY item",
            "item",
        )?;
        Ok(out)
    }
}

/// Runs the steps of the schema not yet done, each in its own transaction.
fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    let done: usize = conn.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? as usize;
    for (i, step) in MIGRATIONS.iter().enumerate().skip(done) {
        conn.execute_batch(&format!("BEGIN; {step}; PRAGMA user_version = {}; COMMIT;", i + 1))?;
    }
    Ok(())
}

fn hash(password: &str) -> String {
    Argon2::default()
        .hash_password(password.as_bytes())
        .map(|h| h.to_string())
        .unwrap_or_default()
}

fn verify(password: &str, hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|h| Argon2::default().verify_password(password.as_bytes(), &h).is_ok())
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= MAX_ID && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

fn int(v: &Value, key: &str, lo: i64, hi: i64) -> i64 {
    v.get(key).and_then(Value::as_i64).unwrap_or(lo).clamp(lo, hi)
}

fn coord(v: &Value, key: &str) -> Option<f64> {
    v.get(key).and_then(Value::as_f64).filter(|n| n.is_finite() && n.abs() < 1e5)
}

/// Writes a hero as the game sends it (`level`, `xp`, `x`, `y`, `copper`,
/// `log` {active: {quest: progress}, done: [quest]}, `bag` [[item, count] or
/// null]); anything odd in it is left out or held to its bounds.
fn store(tx: &rusqlite::Transaction, account: i64, save: &Value) -> Result<(), String> {
    let e = |e: rusqlite::Error| e.to_string();
    let t = now();
    tx.execute(
        "INSERT INTO heroes (account, level, xp, x, y, copper, saved, gear_empty) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(account) DO UPDATE SET level = ?2, xp = ?3, x = ?4, y = ?5, copper = ?6, saved = ?7, gear_empty = ?8",
        params![
            account,
            int(save, "level", 1, 60),
            int(save, "xp", 0, 1_000_000_000),
            coord(save, "x"),
            coord(save, "y"),
            int(save, "copper", 0, 1_000_000_000),
            t,
            save.get("gear").and_then(Value::as_object).is_some_and(Map::is_empty),
        ],
    )
    .map_err(e)?;
    let log = save.get("log");
    let active: Vec<(&String, i64)> = log
        .and_then(|l| l.get("active"))
        .and_then(Value::as_object)
        .map(|m| m.iter().filter(|(q, _)| valid_id(q)).map(|(q, n)| (q, n.as_i64().unwrap_or(0).clamp(0, 10_000))).take(MAX_QUESTS).collect())
        .unwrap_or_default();
    let done: Vec<&str> = log
        .and_then(|l| l.get("done"))
        .and_then(Value::as_array)
        .map(|a| a.iter().filter_map(Value::as_str).filter(|q| valid_id(q)).take(MAX_QUESTS).collect())
        .unwrap_or_default();
    // the game's log is the truth: quests it no longer has go, the rest keep their start
    let keep: Vec<&str> = active.iter().map(|(q, _)| q.as_str()).chain(done.iter().copied()).collect();
    let mut have = tx.prepare("SELECT quest FROM quests WHERE account = ?1").map_err(e)?;
    let gone: Vec<String> = have
        .query_map([account], |r| r.get::<_, String>(0))
        .map_err(e)?
        .filter_map(Result::ok)
        .filter(|q| !keep.contains(&q.as_str()))
        .collect();
    for q in gone {
        tx.execute("DELETE FROM quests WHERE account = ?1 AND quest = ?2", params![account, q]).map_err(e)?;
    }
    for (q, n) in active {
        tx.execute(
            "INSERT INTO quests (account, quest, progress, started) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(account, quest) DO UPDATE SET progress = ?3, done = NULL",
            params![account, q, n, t],
        )
        .map_err(e)?;
    }
    for q in done {
        tx.execute(
            "INSERT INTO quests (account, quest, progress, started, done) VALUES (?1, ?2, 0, ?3, ?3)
             ON CONFLICT(account, quest) DO UPDATE SET done = COALESCE(done, ?3)",
            params![account, q, t],
        )
        .map_err(e)?;
    }
    tx.execute("DELETE FROM gear WHERE account = ?1", [account]).map_err(e)?;
    if let Some(gear) = save.get("gear").and_then(Value::as_object) {
        for (slot, item) in gear {
            if let (true, Some(item)) = (SLOTS.contains(&slot.as_str()), item.as_str().filter(|i| valid_id(i))) {
                tx.execute("INSERT INTO gear (account, slot, item) VALUES (?1, ?2, ?3)", params![account, slot, item]).map_err(e)?;
            }
        }
    }
    let known: Vec<&str> = save
        .get("spells")
        .and_then(Value::as_array)
        .map(|a| a.iter().filter_map(Value::as_str).filter(|id| valid_id(id)).take(50).collect())
        .unwrap_or_default();
    let mut q = tx.prepare("SELECT spell FROM spells WHERE account = ?1").map_err(e)?;
    let forgot: Vec<String> = q
        .query_map([account], |r| r.get::<_, String>(0))
        .map_err(e)?
        .filter_map(Result::ok)
        .filter(|id| !known.contains(&id.as_str()))
        .collect();
    for id in forgot {
        tx.execute("DELETE FROM spells WHERE account = ?1 AND spell = ?2", params![account, id]).map_err(e)?;
    }
    for id in known {
        tx.execute("INSERT OR IGNORE INTO spells (account, spell, learned) VALUES (?1, ?2, ?3)", params![account, id, t]).map_err(e)?;
    }
    // the tips: off for good, and which were shown; as JSON, it is small
    let tips = save.get("tips").map(|v| {
        let seen: Vec<&str> = v.get("seen").and_then(Value::as_array).map(|a| a.iter().filter_map(Value::as_str).filter(|id| valid_id(id)).take(30).collect()).unwrap_or_default();
        json!({"off": v.get("off").and_then(Value::as_bool).unwrap_or(false), "seen": seen}).to_string()
    });
    tx.execute("UPDATE heroes SET tips = ?1 WHERE account = ?2", params![tips, account]).map_err(e)?;
    // the action bar, if the game sent one: anything odd in a slot empties it
    if let Some(bar) = save.get("bar").and_then(Value::as_array) {
        let slot = |s: &Value| match (s.get(0).and_then(Value::as_str), s.get(1).and_then(Value::as_str)) {
            (Some(kind), Some(id)) if matches!(kind, "skill" | "spell" | "item") && valid_id(id) => json!([kind, id]),
            _ => Value::Null,
        };
        let slots: Vec<Value> = (0..BAR_SIZE).map(|i| bar.get(i).map_or(Value::Null, slot)).collect();
        tx.execute("UPDATE heroes SET bar = ?1 WHERE account = ?2", params![Value::Array(slots).to_string(), account])
            .map_err(e)?;
    }
    tx.execute("DELETE FROM bag WHERE account = ?1", [account]).map_err(e)?;
    if let Some(bag) = save.get("bag").and_then(Value::as_array) {
        // as long as the game's: 16 slots, more with bags bought
        let slots = bag.len().clamp(BAG_SLOTS, BAG_MAX);
        tx.execute("UPDATE heroes SET bag_slots = ?1 WHERE account = ?2", params![slots as i64, account]).map_err(e)?;
        for (slot, s) in bag.iter().enumerate().take(slots) {
            let (Some(item), Some(count)) = (s.get(0).and_then(Value::as_str), s.get(1).and_then(Value::as_i64)) else {
                continue;
            };
            if valid_id(item) && count > 0 {
                tx.execute(
                    "INSERT INTO bag (account, slot, item, count) VALUES (?1, ?2, ?3, ?4)",
                    params![account, slot as i64, item, count.min(STACK)],
                )
                .map_err(e)?;
            }
        }
    }
    Ok(())
}

/// A hero as the game reads it, or null if the account has none yet.
fn hero(conn: &Connection, account: i64) -> rusqlite::Result<Value> {
    type Row = (i64, i64, Option<f64>, Option<f64>, i64, Option<String>, Option<String>, i64, bool);
    let row: Option<Row> = conn
        .query_row("SELECT level, xp, x, y, copper, tips, bar, bag_slots, gear_empty FROM heroes WHERE account = ?1", [account], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?))
        })
        .optional()?;
    let Some((level, xp, x, y, copper, tips, bar, slots, gear_empty)) = row else {
        return Ok(Value::Null);
    };
    let mut active = Map::new();
    let mut done = Vec::new();
    let mut q = conn.prepare("SELECT quest, progress, done FROM quests WHERE account = ?1 ORDER BY done, started, rowid")?;
    for row in q.query_map([account], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?, r.get::<_, Option<i64>>(2)?)))? {
        let (quest, progress, finished) = row?;
        if finished.is_some() {
            done.push(Value::String(quest));
        } else {
            active.insert(quest, json!(progress));
        }
    }
    let mut bag = vec![Value::Null; (slots as usize).clamp(BAG_SLOTS, BAG_MAX)];
    let mut b = conn.prepare("SELECT slot, item, count FROM bag WHERE account = ?1")?;
    for row in b.query_map([account], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, i64>(2)?)))? {
        let (slot, item, count) = row?;
        if let Some(s) = bag.get_mut(slot as usize) {
            *s = json!([item, count]);
        }
    }
    let mut gear = Map::new();
    let mut g = conn.prepare("SELECT slot, item FROM gear WHERE account = ?1")?;
    for row in g.query_map([account], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
        let (slot, item) = row?;
        gear.insert(slot, Value::String(item));
    }
    let mut sp = conn.prepare("SELECT spell FROM spells WHERE account = ?1 ORDER BY learned, rowid")?;
    let spells: Vec<String> = sp.query_map([account], |r| r.get(0))?.collect::<Result<_, _>>()?;
    let tips: Value = tips.and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null);
    // a hero with no bar kept (null) gets the game's own
    let bar: Value = bar.and_then(|b| serde_json::from_str(&b).ok()).unwrap_or(Value::Null);
    // a hero kept before gear came has none: the game gives them the old axe
    let gear = if gear.is_empty() && !gear_empty { Value::Null } else { Value::Object(gear) };
    Ok(json!({
        "level": level, "xp": xp, "x": x, "y": y, "copper": copper,
        "log": {"active": active, "done": done},
        "bag": bag, "gear": gear, "spells": spells, "tips": tips, "bar": bar,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn db() -> Db {
        Db::open(":memory:").unwrap()
    }

    #[test]
    fn migrations_run_once() {
        let d = db();
        let conn = d.conn();
        migrate(&conn).unwrap();
        let v: i64 = conn.query_row("PRAGMA user_version", [], |r| r.get(0)).unwrap();
        assert_eq!(v, MIGRATIONS.len() as i64);
    }

    #[test]
    fn a_new_name_brings_its_hero_along() {
        let d = db();
        let save = json!({"level": 4, "xp": 120, "x": 1500.5, "y": 980.0, "copper": 1234,
            "log": {"active": {"boars": 3}, "done": ["welcome"]},
            "bag": [["zahn", 5], null, ["pelz", 99], ["", 1], ["bad id!", 1]]});
        let (id, _, hero) = d.login("Gromsch", "", Some(&save)).unwrap();
        assert_eq!(hero["level"], 4);
        assert_eq!(hero["copper"], 1234);
        assert_eq!(hero["log"]["active"]["boars"], 3);
        assert_eq!(hero["log"]["done"], json!(["welcome"]));
        assert_eq!(hero["bag"][0], json!(["zahn", 5]));
        assert_eq!(hero["bag"][2], json!(["pelz", STACK]), "a stack holds 20 at most");
        assert_eq!(hero["bag"][3], Value::Null, "an empty id is left out");
        assert_eq!(hero["bag"][4], Value::Null, "an odd id is left out");
        // the next time the server's hero counts, not what the browser brings
        let (again, name, hero) = d.login("gromsch", "", Some(&json!({"level": 20}))).unwrap();
        assert_eq!(again, id, "names are the same in any case");
        assert_eq!(name, "Gromsch", "and keep how they were first written");
        assert_eq!(hero["level"], 4);
    }

    #[test]
    fn a_bag_is_as_long_as_the_bags_bought_make_it() {
        let d = db();
        let (id, _, _) = d.login("Thrall", "", None).unwrap();
        let bag = |d: &Db| d.login("Thrall", "", None).unwrap().2["bag"].as_array().unwrap().clone();
        d.save(id, &json!({"level": 5, "bag": [["zahn", 1]]})).unwrap();
        assert_eq!(bag(&d).len(), BAG_SLOTS);
        let mut long = vec![Value::Null; 20];
        long[17] = json!(["zahn", 2]);
        d.save(id, &json!({"level": 5, "bag": long})).unwrap();
        assert_eq!(bag(&d).len(), 20);
        assert_eq!(bag(&d)[17], json!(["zahn", 2]));
        d.save(id, &json!({"level": 5, "bag": vec![Value::Null; 99]})).unwrap();
        assert_eq!(bag(&d).len(), BAG_MAX, "no longer than with every bag bought");
    }

    #[test]
    fn gear_spells_and_tips_are_kept() {
        let d = db();
        let (id, _, _) = d.login("Rexxar", "", None).unwrap();
        d.save(id, &json!({"level": 5, "gear": {"weapon": "beil", "head": "kappe", "ring": "magic", "feet": "<x>"},
            "spells": ["bolt", "heal", "bad id!"], "tips": {"off": true, "seen": ["start", "loot"]}})).unwrap();
        let (_, _, hero) = d.login("Rexxar", "", None).unwrap();
        assert_eq!(hero["gear"], json!({"weapon": "beil", "head": "kappe"}), "only real slots and ids");
        assert_eq!(hero["spells"], json!(["bolt", "heal"]));
        assert_eq!(hero["tips"], json!({"off": true, "seen": ["start", "loot"]}));
        d.save(id, &json!({"level": 5, "gear": {}, "spells": ["bolt"]})).unwrap();
        let (_, _, hero) = d.login("Rexxar", "", None).unwrap();
        assert_eq!(hero["gear"], json!({}), "taking off the last item keeps the hero unequipped");
        assert_eq!(hero["spells"], json!(["bolt"]));
        d.bought(id, 120, 1).unwrap();
        let m = d.metrics().unwrap();
        assert!(m.lines().any(|l| l == "wow_copper_spent_total 120"), "{m}");
        assert!(m.lines().any(|l| l == "wow_spell_learned{spell=\"bolt\"} 1"), "{m}");
    }

    #[test]
    fn importing_empty_gear_is_different_from_a_legacy_save() {
        let d = db();
        let (id, _, hero) = d.login("Arni", "", Some(&json!({"level": 3, "gear": {}}))).unwrap();
        assert_eq!(hero["gear"], json!({}));
        for old in [json!({"level": 3}), json!({"level": 3, "gear": null})] {
            d.save(id, &old).unwrap();
            assert_eq!(d.login("Arni", "", None).unwrap().2["gear"], Value::Null);
        }
    }

    #[test]
    fn the_action_bar_is_kept() {
        let d = db();
        let (id, _, _) = d.login("Varok", "", None).unwrap();
        d.save(id, &json!({"level": 2, "bar": [["skill", "attack"], null, ["spell", "bolt"], ["item", "heiltrank"], ["weird", "x"], ["spell", "<b>"]]})).unwrap();
        let (_, _, hero) = d.login("Varok", "", None).unwrap();
        let bar = hero["bar"].as_array().unwrap();
        assert_eq!(bar.len(), BAR_SIZE);
        assert_eq!(bar[0], json!(["skill", "attack"]));
        assert_eq!(bar[1], Value::Null);
        assert_eq!(bar[2], json!(["spell", "bolt"]));
        assert_eq!(bar[3], json!(["item", "heiltrank"]));
        assert_eq!(bar[4], Value::Null, "an unknown kind is left out");
        assert_eq!(bar[5], Value::Null, "an odd id is left out");
        // a save without a bar keeps the one there is
        d.save(id, &json!({"level": 2})).unwrap();
        let (_, _, hero) = d.login("Varok", "", None).unwrap();
        assert_eq!(hero["bar"][0], json!(["skill", "attack"]));
        // an emptied bar stays empty, it does not come back as the game's own
        d.save(id, &json!({"level": 2, "bar": []})).unwrap();
        let (_, _, hero) = d.login("Varok", "", None).unwrap();
        assert_eq!(hero["bar"], json!(vec![Value::Null; BAR_SIZE]));
    }

    #[test]
    fn a_database_of_the_first_schema_grows_to_the_last() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(&format!("BEGIN; {}; PRAGMA user_version = 1; COMMIT;", MIGRATIONS[0])).unwrap();
        conn.execute("INSERT INTO accounts (name, created, seen) VALUES ('Alt', 1, 1)", []).unwrap();
        conn.execute("INSERT INTO heroes (account, level, xp, copper, saved) VALUES (1, 7, 0, 3, 1)", []).unwrap();
        migrate(&conn).unwrap();
        let hero = hero(&conn, 1).unwrap();
        assert_eq!(hero["level"], 7, "the hero from before is still there");
        assert_eq!(hero["gear"], Value::Null);
    }

    #[test]
    fn a_new_name_without_a_save_starts_from_nothing() {
        let (_, _, hero) = db().login("Neu", "", None).unwrap();
        assert_eq!(hero, Value::Null);
    }

    #[test]
    fn a_password_locks_the_name() {
        let d = db();
        let (id, _, _) = d.login("Urgra", "", None).unwrap();
        // anyone may use it until a password comes
        assert_eq!(d.login("Urgra", "", None).unwrap().0, id);
        assert_eq!(d.login("Urgra", "geheim1", None).unwrap().0, id);
        assert_eq!(d.login("Urgra", "", None), Err(Refused::Password));
        assert_eq!(d.login("Urgra", "falsch", None), Err(Refused::Password));
        assert_eq!(d.login("URGRA", "geheim1", None).unwrap().0, id);
        assert_eq!(d.login("Kurz", "abc", None), Err(Refused::BadPassword));
        // a new name with a password is claimed at once
        d.login("Thrall", "lokthar", None).unwrap();
        assert_eq!(d.login("Thrall", "", None), Err(Refused::Password));
        let stored: String = d.conn().query_row("SELECT password FROM accounts WHERE name = 'Thrall'", [], |r| r.get(0)).unwrap();
        assert!(stored.starts_with("$argon2"), "only the hash is kept");
    }

    #[test]
    fn quests_keep_their_start_and_get_done() {
        let d = db();
        let (id, _, _) = d.login("Garosh", "", None).unwrap();
        d.save(id, &json!({"log": {"active": {"boars": 1, "carp": 0}, "done": []}})).unwrap();
        d.conn().execute("UPDATE quests SET started = 5", []).unwrap();
        d.save(id, &json!({"log": {"active": {"carp": 2}, "done": ["boars"]}})).unwrap();
        let rows: Vec<(String, i64, Option<i64>)> = d
            .conn()
            .prepare("SELECT quest, started, done FROM quests ORDER BY quest")
            .unwrap()
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(rows[0].0, "boars");
        assert_eq!(rows[0].1, 5, "a quest keeps the day it was taken");
        assert!(rows[0].2.is_some(), "and is done now");
        assert_eq!((rows[1].0.as_str(), rows[1].1, rows[1].2), ("carp", 5, None));
        // a quest the game no longer has goes
        d.save(id, &json!({"log": {"active": {}, "done": ["boars"]}})).unwrap();
        let n: i64 = d.conn().query_row("SELECT COUNT(*) FROM quests", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 1);
    }

    #[test]
    fn metrics_count_loot_sales_and_quests() {
        let d = db();
        let (a, _, _) = d.login("Eins", "", None).unwrap();
        let (b, _, _) = d.login("Zwei", "passwort", None).unwrap();
        d.save(a, &json!({"level": 3, "copper": 250, "log": {"active": {"boars": 2}, "done": ["welcome"]}})).unwrap();
        d.save(b, &json!({"level": 3, "copper": 50, "log": {"active": {}, "done": ["welcome"]}})).unwrap();
        d.looted(a, 37, &["zahn".into(), "pelz".into()]).unwrap();
        d.looted(b, 5, &["zahn".into(), "<script>".into()]).unwrap();
        d.looted(b, -9, &[]).unwrap();
        d.sold(a, 44, 2).unwrap();
        let m = d.metrics().unwrap();
        for line in [
            "wow_accounts 2",
            "wow_accounts_claimed 1",
            "wow_copper_held 300",
            "wow_copper_looted_total 42",
            "wow_items_looted_total 3",
            "wow_copper_sold_total 44",
            "wow_items_sold_total 2",
            "wow_quests_started_total 3",
            "wow_quests_completed_total 2",
            "wow_heroes_by_level{level=\"3\"} 2",
            "wow_quest_completed_total{quest=\"welcome\"} 2",
            "wow_quest_started_total{quest=\"boars\"} 1",
            "wow_item_looted_total{item=\"zahn\"} 2",
        ] {
            assert!(m.lines().any(|l| l == line), "missing {line:?} in\n{m}");
        }
        assert!(!m.contains("script"));
    }
}

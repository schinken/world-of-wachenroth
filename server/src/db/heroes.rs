use super::{now, valid_id, Db};
use crate::rules::RULES;
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Map, Value};

const MAX_QUESTS: usize = 200;

impl Db {
    /// Keeps the hero as the game has it now.
    pub fn save(&self, account: i64, save: &Value) -> Result<(), String> {
        let mut conn = self.conn();
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        store(&tx, account, save)?;
        tx.commit().map_err(|e| e.to_string())
    }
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
pub(super) fn store(tx: &rusqlite::Transaction, account: i64, save: &Value) -> Result<(), String> {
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
            if let (true, Some(item)) = (RULES.gear_slots.contains(slot), item.as_str().filter(|i| valid_id(i))) {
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
        let slots: Vec<Value> = (0..RULES.bar_size).map(|i| bar.get(i).map_or(Value::Null, slot)).collect();
        tx.execute("UPDATE heroes SET bar = ?1 WHERE account = ?2", params![Value::Array(slots).to_string(), account])
            .map_err(e)?;
    }
    tx.execute("DELETE FROM bag WHERE account = ?1", [account]).map_err(e)?;
    if let Some(bag) = save.get("bag").and_then(Value::as_array) {
        // as long as the game's: 16 slots, more with bags bought
        let slots = bag.len().clamp(RULES.bag_slots, RULES.bag_max);
        tx.execute("UPDATE heroes SET bag_slots = ?1 WHERE account = ?2", params![slots as i64, account]).map_err(e)?;
        for (slot, s) in bag.iter().enumerate().take(slots) {
            let (Some(item), Some(count)) = (s.get(0).and_then(Value::as_str), s.get(1).and_then(Value::as_i64)) else {
                continue;
            };
            if valid_id(item) && count > 0 {
                tx.execute(
                    "INSERT INTO bag (account, slot, item, count) VALUES (?1, ?2, ?3, ?4)",
                    params![account, slot as i64, item, count.min(RULES.stack)],
                )
                .map_err(e)?;
            }
        }
    }
    Ok(())
}

/// A hero as the game reads it, or null if the account has none yet.
pub(super) fn hero(conn: &Connection, account: i64) -> rusqlite::Result<Value> {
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
    let mut bag = vec![Value::Null; (slots as usize).clamp(RULES.bag_slots, RULES.bag_max)];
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

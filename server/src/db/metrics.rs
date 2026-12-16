use super::{now, valid_id, Db};
use crate::rules::RULES;
use rusqlite::params;
use std::fmt::Write;

/// Most copper or items one loot or sale may bring; a slain Keiler gives a few silver.
const MAX_GAIN: i64 = 100_000;

impl Db {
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
                params![account, copper.clamp(0, MAX_GAIN), items.clamp(0, RULES.bag_max as i64 * RULES.stack)],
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

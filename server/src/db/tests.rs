use super::{heroes::hero, migrations::{migrate, MIGRATIONS}, Db, Refused};
use crate::rules::RULES;
use rusqlite::Connection;
use serde_json::{json, Value};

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
    assert_eq!(hero["bag"][2], json!(["pelz", RULES.stack]), "a stack holds 20 at most");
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
    assert_eq!(bag(&d).len(), RULES.bag_slots);
    let mut long = vec![Value::Null; 20];
    long[17] = json!(["zahn", 2]);
    d.save(id, &json!({"level": 5, "bag": long})).unwrap();
    assert_eq!(bag(&d).len(), 20);
    assert_eq!(bag(&d)[17], json!(["zahn", 2]));
    d.save(id, &json!({"level": 5, "bag": vec![Value::Null; 99]})).unwrap();
    assert_eq!(bag(&d).len(), RULES.bag_max, "no longer than with every bag bought");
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
    assert_eq!(bar.len(), RULES.bar_size);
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
    assert_eq!(hero["bar"], json!(vec![Value::Null; RULES.bar_size]));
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

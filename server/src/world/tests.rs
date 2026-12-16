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
    m.max_hp = m.profile.max_hp(1);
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
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Example {
        kind: String,
        level: u32,
        max_hp: i32,
        hit: (u32, u32),
        aggro: f64,
        run: f64,
        roam: f64,
        respawn: f64,
        size: f64,
    }

    let cases: Vec<Example> = serde_json::from_str(include_str!("../../tests/beast-stats.json")).unwrap();
    for c in cases {
        let s = &RULES.beasts[&c.kind];
        assert_eq!(
            (s.max_hp(c.level), s.bite(c.level), s.aggro, s.run, s.roam, s.respawn, s.size),
            (c.max_hp, c.hit, c.aggro, c.run, c.roam, c.respawn, c.size),
            "{} level {}", c.kind, c.level
        );
    }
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
fn progress_uses_the_stored_hero_then_only_broadcasts_changes() {
    let mut w = world();
    let (_, mut observer) = join(&mut w, 2, 0.0, 0.0);
    let (tx, mut sender) = channel(10);
    let hero = json!({"level": 4, "log": {"done": ["schwallclub"]}});
    let id = w.hello(0.0, "Anna", "", 1, 1, "test", tx, hero.clone()).unwrap();
    let join = got(&mut observer, "join");
    assert_eq!(join[0]["player"]["level"], 4);
    assert_eq!(join[0]["player"]["guild"], "Schwallclub");

    w.sync_hero(id, &hero);
    w.sync_hero(id, &json!({"level": 0, "log": {"done": "invalid"}}));
    assert!(got(&mut observer, "level").is_empty());

    w.handle(1.0, id, ClientMsg::Level { level: 5 });
    w.sync_hero(id, &json!({"level": 5}));
    w.sync_hero(id, &json!({"log": {"done": []}}));
    let updates = got(&mut observer, "level");
    assert_eq!(updates.len(), 2);
    assert_eq!(updates[0]["guild"], "Schwallclub");
    assert_eq!(updates[1]["guild"], "");
    assert_eq!(updates[1]["level"], 5);
    assert!(got(&mut sender, "level").is_empty());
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
fn shipped_dens_spawn_at_their_configured_levels() {
    let spawns = load_spawns(concat!(env!("CARGO_MANIFEST_DIR"), "/spawns.json")).unwrap();
    let w = World::new(spawns, 50, "hi".into(), 42);
    for m in &w.mobs {
        let den = &w.dens[m.den];
        let profile = &RULES.beasts[&den.kind];
        let [lo, hi] = den.levels.unwrap_or(profile.levels);
        assert!((lo..=hi).contains(&m.level), "{}", den.kind);
        assert_eq!(m.max_hp, profile.max_hp(m.level), "{}", den.kind);
    }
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
    assert_eq!(RULES.beasts["buck"].max_hp(7), RULES.beasts["boar"].max_hp(7));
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
    assert_eq!(w.info(), json!({"t": "info", "players": 0, "max": 50, "build": RULES.build, "commit": COMMIT}));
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

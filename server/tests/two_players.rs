//! Starts the real server and plays a short scene with two WebSocket clients.

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::time::Duration;
use tokio::net::TcpStream;
use tokio_tungstenite::{connect_async, tungstenite::Message, MaybeTlsStream, WebSocketStream};

type Ws = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// Kills the server when the test ends, also on panic.
struct Server(Child, PathBuf);

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
        for ext in ["sqlite", "sqlite-wal", "sqlite-shm"] {
            let _ = std::fs::remove_file(self.1.with_extension(ext));
        }
    }
}

fn start() -> (Server, String) {
    let port = std::net::TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let db = std::env::temp_dir().join(format!("wow-test-{}-{port}.sqlite", std::process::id()));
    let child = Command::new(env!("CARGO_BIN_EXE_wow-server"))
        .env("PORT", port.to_string())
        .env(
            "SPAWNS",
            concat!(env!("CARGO_MANIFEST_DIR"), "/spawns.json"),
        )
        .env("RUST_LOG", "warn")
        .env("DB", &db)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    (Server(child, db), format!("ws://127.0.0.1:{port}/ws"))
}

async fn connect(url: &str) -> Ws {
    for _ in 0..100 {
        if let Ok((ws, _)) = connect_async(url).await {
            return ws;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    panic!("server did not come up at {url}");
}

async fn send(ws: &mut Ws, msg: Value) {
    ws.send(Message::Text(msg.to_string().into()))
        .await
        .unwrap();
}

/// Reads until a message matches, skipping the rest; fails after 5 s.
async fn expect(ws: &mut Ws, what: &str, ok: impl Fn(&Value) -> bool) -> Value {
    let wait = async {
        while let Some(Ok(frame)) = ws.next().await {
            let Message::Text(text) = frame else { continue };
            let v: Value = serde_json::from_str(text.as_str()).unwrap();
            if ok(&v) {
                return v;
            }
        }
        panic!("connection closed while waiting for {what}");
    };
    tokio::time::timeout(Duration::from_secs(5), wait)
        .await
        .unwrap_or_else(|_| panic!("no {what} within 5 s"))
}

async fn hello(ws: &mut Ws, name: &str) -> Value {
    let msg = json!({"t": "hello", "name": name, "guild": "", "level": 20, "version": 1});
    send(ws, msg).await;
    expect(ws, "welcome", |v| v["t"] == "welcome").await
}

#[tokio::test]
async fn two_players_share_a_world() {
    let (_server, url) = start();
    let mut a = connect(&url).await;
    let wa = hello(&mut a, "Anna").await;
    let mut b = connect(&url).await;
    let wb = hello(&mut b, "Bert").await;
    let (ia, ib) = (wa["id"].as_u64().unwrap(), wb["id"].as_u64().unwrap());
    assert_eq!(wb["players"][0]["name"], "Anna");
    assert!(!wa["mobs"].as_array().unwrap().is_empty());
    assert!(!wa["items"].as_array().unwrap().is_empty());
    let join = expect(&mut a, "join", |v| v["t"] == "join").await;
    assert_eq!(join["player"]["id"], ib);

    // both stand next to the first beast and see each other move
    let mob = &wa["mobs"][0];
    let (id, mx, my) = (
        mob["id"].clone(),
        mob["x"].as_f64().unwrap(),
        mob["y"].as_f64().unwrap(),
    );
    let mv = |x: f64| json!({"t": "move", "x": x, "y": my, "z": 0, "face": 0, "speed": 0, "dead": false});
    send(&mut a, mv(mx + 2.0)).await;
    send(&mut b, mv(mx - 2.0)).await;
    let sees = |other: u64| move |v: &Value| v["t"] == "players" && v["list"][0][0] == other;
    let pa = expect(&mut a, "players with Bert", sees(ib)).await;
    assert_eq!(pa["list"].as_array().unwrap().len(), 1);
    expect(&mut b, "players with Anna", sees(ia)).await;

    send(&mut a, json!({"t": "chat", "text": "Servus"})).await;
    for ws in [&mut a, &mut b] {
        let chat = expect(ws, "chat", |v| v["t"] == "chat").await;
        assert_eq!(
            (chat["id"].as_u64(), chat["text"].as_str()),
            (Some(ia), Some("Servus"))
        );
    }

    // Bert tags the beast, Anna kills it, Bert gets the kill
    send(
        &mut b,
        json!({"t": "hit", "mob": id, "dmg": 1, "crit": false}),
    )
    .await;
    for ws in [&mut a, &mut b] {
        let hit = expect(ws, "mobhit by Bert", |v| v["t"] == "mobhit").await;
        assert_eq!(
            (hit["mob"].clone(), hit["by"].as_u64()),
            (id.clone(), Some(ib))
        );
    }
    send(
        &mut a,
        json!({"t": "hit", "mob": id, "dmg": 282, "crit": true}),
    )
    .await;
    for ws in [&mut a, &mut b] {
        let hit = expect(ws, "mobhit by Anna", |v| v["t"] == "mobhit").await;
        assert_eq!(
            (hit["by"].as_u64(), hit["hp"].as_u64()),
            (Some(ia), Some(0))
        );
        let kill = expect(ws, "kill", |v| v["t"] == "kill").await;
        assert_eq!(
            (kill["mob"].clone(), kill["by"].as_u64()),
            (id.clone(), Some(ib))
        );
    }

    drop(b);
    let leave = expect(&mut a, "leave", |v| v["t"] == "leave").await;
    assert_eq!(leave["id"].as_u64(), Some(ib));
}

/// Reads the first message that has a type, e.g. an error after a hello.
async fn first(ws: &mut Ws, what: &str) -> Value {
    expect(ws, what, |v| v["t"] == "welcome" || v["t"] == "error").await
}

#[tokio::test]
async fn reconnect_and_guild_progress_reach_other_players() {
    let (_server, url) = start();
    let mut observer = connect(&url).await;
    hello(&mut observer, "Bert").await;

    let mut a = connect(&url).await;
    send(&mut a, json!({"t":"hello", "name":"Anna", "level":3, "guild":"", "version":1,
        "save":{"level":3, "log":{"done":[]}}})).await;
    first(&mut a, "welcome").await;
    a.close(None).await.unwrap();
    expect(&mut observer, "leave", |m| m["t"] == "leave").await;

    // Anna levelled up offline. The welcome still carries her older hero.
    let mut a = connect(&url).await;
    let mut hero = json!({"level":4, "log":{"done":[]}});
    send(&mut a, json!({"t":"hello", "name":"Anna", "level":4, "guild":"", "version":1, "save":hero})).await;
    let welcome = first(&mut a, "welcome").await;
    assert_eq!(welcome["hero"]["level"], 3);
    send(&mut a, json!({"t":"save", "hero":hero})).await;
    let level = expect(&mut observer, "offline level", |m| m["t"] == "level").await;
    assert_eq!(level["id"], welcome["id"]);
    assert_eq!(level["level"], 4);

    // Completing the guild quest can leave the level unchanged.
    hero["log"]["done"] = json!(["schwallclub"]);
    send(&mut a, json!({"t":"save", "hero":hero})).await;
    let guild = expect(&mut observer, "guild update", |m| m["t"] == "level").await;
    assert_eq!(guild["level"], 4);
    assert_eq!(guild["guild"], "Schwallclub");

    let mut late = connect(&url).await;
    let snapshot = hello(&mut late, "Clara").await;
    let anna = snapshot["players"].as_array().unwrap().iter().find(|p| p["name"] == "Anna").unwrap();
    assert_eq!(anna["level"], 4);
    assert_eq!(anna["guild"], "Schwallclub");
}

#[tokio::test]
async fn heroes_are_kept_and_names_can_be_claimed() {
    let (_server, url) = start();
    // a new name brings the browser's hero along
    let mut a = connect(&url).await;
    send(&mut a, json!({"t": "hello", "name": "Gromsch", "guild": "", "level": 3, "version": 1,
        "save": {"level": 3, "xp": 40, "x": 1500, "y": 980, "copper": 77, "log": {"active": {"boars": 2}, "done": ["welcome"]}, "bag": [["zahn", 2]]}})).await;
    let w = first(&mut a, "welcome").await;
    assert_eq!(w["hero"]["copper"], 77);
    assert_eq!(w["hero"]["gear"], Value::Null);
    assert_eq!(w["hero"]["log"]["done"][0], "welcome");
    // the game saves; on leaving the last save is written
    send(&mut a, json!({"t": "save", "hero": {"level": 4, "xp": 10, "x": 1501, "y": 981, "copper": 120, "gear": {},
        "log": {"active": {}, "done": ["welcome", "boars"]}, "bag": [["zahn", 2], ["pelz", 1]]}})).await;
    send(&mut a, json!({"t": "loot", "copper": 43, "items": ["pelz"]})).await;
    // the same name cannot come in twice
    let mut twice = connect(&url).await;
    send(&mut twice, json!({"t": "hello", "name": "gromsch", "guild": "", "level": 1, "version": 1})).await;
    assert_eq!(first(&mut twice, "error").await["t"], "error");
    a.close(None).await.unwrap();
    tokio::time::sleep(Duration::from_millis(400)).await;

    // back again: the server's hero, not the browser's, and the name gets a password
    let mut b = connect(&url).await;
    send(&mut b, json!({"t": "hello", "name": "Gromsch", "guild": "", "level": 1, "version": 1, "password": "lokthar",
        "save": {"level": 1, "copper": 0}})).await;
    let w = first(&mut b, "welcome").await;
    assert_eq!(w["hero"]["level"], 4);
    assert_eq!(w["hero"]["copper"], 120);
    assert_eq!(w["hero"]["gear"], json!({}));
    assert_eq!(w["hero"]["bag"][1], json!(["pelz", 1]));
    b.close(None).await.unwrap();
    tokio::time::sleep(Duration::from_millis(400)).await;

    // now it takes the password
    for wrong in [json!(""), json!("falsch!")] {
        let mut c = connect(&url).await;
        send(&mut c, json!({"t": "hello", "name": "Gromsch", "guild": "", "level": 1, "version": 1, "password": wrong})).await;
        assert_eq!(first(&mut c, "error").await["t"], "error");
    }
    let mut d = connect(&url).await;
    send(&mut d, json!({"t": "hello", "name": "Gromsch", "guild": "", "level": 1, "version": 1, "password": "lokthar"})).await;
    assert_eq!(first(&mut d, "welcome").await["hero"]["level"], 4);

    // and the numbers know it all
    let port = url.trim_start_matches("ws://127.0.0.1:").trim_end_matches("/ws");
    let metrics = metrics_text(port).await;
    for line in ["wow_accounts 1", "wow_accounts_claimed 1", "wow_copper_looted_total 43", "wow_quests_completed_total 2",
        "wow_item_looted_total{item=\"pelz\"} 1", "wow_copper_held 120"] {
        assert!(metrics.lines().any(|l| l == line), "missing {line:?} in\n{metrics}");
    }
}

// The observer confirms receipt before a disconnect or SIGTERM. The first
// save goes straight to disk, the other two fall in the same throttle window.
async fn pending_saves(url: &str) -> (Ws, Ws) {
    let mut observer = connect(url).await;
    hello(&mut observer, "Bert").await;
    let mut a = connect(url).await;
    hello(&mut a, "Anna").await;
    for level in 2..=4 {
        send(&mut a, json!({"t":"save", "hero":{"level":level, "copper":level*10}})).await;
    }
    expect(&mut observer, "last save", |m| m["t"] == "level" && m["level"] == 4).await;
    (a, observer)
}

fn stored_copper(db: &rusqlite::Connection) -> i64 {
    db.query_row("SELECT copper FROM heroes", [], |row| row.get(0)).unwrap()
}

fn block_updates(server: &Server) -> rusqlite::Connection {
    let db = rusqlite::Connection::open(&server.1).unwrap();
    assert_eq!(stored_copper(&db), 20);
    db.execute_batch("CREATE TRIGGER fail_save BEFORE UPDATE ON heroes BEGIN SELECT RAISE(FAIL, 'test'); END;").unwrap();
    db
}

async fn allow_retry(url: &str, db: &rusqlite::Connection) {
    let port = url.trim_start_matches("ws://127.0.0.1:").trim_end_matches("/ws");
    tokio::time::timeout(Duration::from_secs(5), async {
        while metrics_text(port).await.contains("wow_db_errors_total 0\n") {
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    }).await.expect("expected a failed save");
    assert_eq!(stored_copper(db), 20);
    db.execute_batch("DROP TRIGGER fail_save").unwrap();
}

#[tokio::test]
async fn a_quiet_socket_retries_failed_writes_without_another_message() {
    let (server, url) = start();
    let (_a, _observer) = pending_saves(&url).await;
    let db = block_updates(&server);
    allow_retry(&url, &db).await;
    tokio::time::timeout(Duration::from_secs(5), async {
        while stored_copper(&db) != 40 {
            tokio::time::sleep(Duration::from_millis(50)).await;
        }
    }).await.expect("latest save was not retried");
    let port = url.trim_start_matches("ws://127.0.0.1:").trim_end_matches("/ws");
    assert!(metrics_text(port).await.contains("wow_saves_total 2\n"));
}

#[tokio::test]
async fn disconnect_retries_the_final_write_before_announcing_leave() {
    let (server, url) = start();
    let (mut a, mut observer) = pending_saves(&url).await;
    let db = block_updates(&server);
    a.close(None).await.unwrap();
    allow_retry(&url, &db).await;
    expect(&mut observer, "leave", |m| m["t"] == "leave").await;
    assert_eq!(stored_copper(&db), 40);
}

#[tokio::test]
async fn a_rejoin_cannot_read_the_old_hero_during_the_final_write() {
    let (server, url) = start();
    let (mut a, mut observer) = pending_saves(&url).await;
    let db = rusqlite::Connection::open(&server.1).unwrap();
    db.execute_batch("BEGIN IMMEDIATE").unwrap();
    a.close(None).await.unwrap();
    let mut duplicate = connect(&url).await;
    send(&mut duplicate, json!({"t":"hello", "name":" anna ", "level":1, "version":1})).await;
    let rejected = tokio::time::timeout(Duration::from_secs(2), first(&mut duplicate, "busy")).await.unwrap();
    assert_eq!(rejected["t"], "error");
    assert_eq!(rejected["text"], "Dieser Held ist schon online");
    db.execute_batch("ROLLBACK").unwrap();
    expect(&mut observer, "leave", |m| m["t"] == "leave").await;
    let mut back = connect(&url).await;
    assert_eq!(hello(&mut back, "Anna").await["hero"]["copper"], 40);
}

#[tokio::test]
async fn sigterm_flushes_the_latest_save_from_an_open_socket() {
    let (mut server, url) = start();
    let (_a, _observer) = pending_saves(&url).await;
    let db = rusqlite::Connection::open(&server.1).unwrap();
    assert_eq!(stored_copper(&db), 20);
    assert!(Command::new("kill").arg("-TERM").arg(server.0.id().to_string()).status().unwrap().success());
    tokio::time::timeout(Duration::from_secs(8), async {
        loop {
            if let Some(status) = server.0.try_wait().unwrap() {
                assert!(status.success());
                break;
            }
            tokio::time::sleep(Duration::from_millis(20)).await;
        }
    }).await.expect("server did not stop");
    assert_eq!(stored_copper(&db), 40);
}

/// GET /metrics by hand: a plain HTTP request over a socket.
async fn metrics_text(port: &str) -> String {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let mut s = TcpStream::connect(format!("127.0.0.1:{port}")).await.unwrap();
    s.write_all(b"GET /metrics HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n").await.unwrap();
    let mut out = String::new();
    s.read_to_string(&mut out).await.unwrap();
    out
}

//! Starts the real server and plays a short scene with two WebSocket clients.

use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::process::{Child, Command, Stdio};
use std::time::Duration;
use tokio::net::TcpStream;
use tokio_tungstenite::{connect_async, tungstenite::Message, MaybeTlsStream, WebSocketStream};

type Ws = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// Kills the server when the test ends, also on panic.
struct Server(Child);

impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.0.kill();
    }
}

fn start() -> (Server, String) {
    let port = std::net::TcpListener::bind("127.0.0.1:0")
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let child = Command::new(env!("CARGO_BIN_EXE_wow-server"))
        .env("PORT", port.to_string())
        .env(
            "SPAWNS",
            concat!(env!("CARGO_MANIFEST_DIR"), "/spawns.json"),
        )
        .env("RUST_LOG", "warn")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    (Server(child), format!("ws://127.0.0.1:{port}/ws"))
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

//! World of Wachenroth multiplayer server: one WebSocket endpoint `/ws`, see `docs/multiplayer.md`.

mod world;

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        ConnectInfo, State,
    },
    http::HeaderMap,
    response::IntoResponse,
    routing::get,
    Router,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::json;
use std::{
    env,
    io::IsTerminal,
    net::SocketAddr,
    str::FromStr,
    sync::{Arc, Mutex},
    time::{Duration, Instant, SystemTime},
};
use tokio::{sync::mpsc, time::MissedTickBehavior};
use tracing::{debug, error, info, warn};
use tracing_subscriber::EnvFilter;
use world::{ClientMsg, World};

/// Malformed messages a client may send before it is kicked.
const MAX_BAD: u32 = 20;

struct App {
    world: Mutex<World>,
    start: Instant,
}

impl App {
    fn now(&self) -> f64 {
        self.start.elapsed().as_secs_f64()
    }

    fn world(&self) -> std::sync::MutexGuard<'_, World> {
        self.world.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn env_or<T: FromStr>(key: &str, default: T) -> T {
    env::var(key)
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(default)
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .with_target(false)
        .with_ansi(std::io::stdout().is_terminal())
        .init();
    let port: u16 = env_or("PORT", 7777);
    let max_players: usize = env_or("MAX_PLAYERS", 50);
    let path: String = env_or("SPAWNS", "spawns.json".to_string());
    let motd: String = env_or("MOTD", "Servus in Wachenroth!".to_string());
    let spawns = match world::load_spawns(&path) {
        Ok(s) => s,
        Err(e) => {
            error!("cannot load spawns: {e}");
            std::process::exit(1);
        }
    };
    let seed = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map_or(1, |d| d.as_nanos() as u64);
    let world = World::new(spawns, max_players, motd, seed);
    info!(
        "start port={port} spawns={path} beasts={} items={} max_players={max_players}",
        world.mobs.len(),
        world.item_count()
    );
    let app = Arc::new(App {
        world: Mutex::new(world),
        start: Instant::now(),
    });
    tokio::spawn(tick(app.clone()));
    let router = Router::new()
        .route("/ws", get(upgrade))
        .route("/health", get(health))
        .route("/metrics", get(metrics))
        .with_state(app);
    let listener = match tokio::net::TcpListener::bind(("0.0.0.0", port)).await {
        Ok(l) => l,
        Err(e) => {
            error!("cannot listen on port {port}: {e}");
            std::process::exit(1);
        }
    };
    let service = router.into_make_service_with_connect_info::<SocketAddr>();
    if let Err(e) = axum::serve(listener, service)
        .with_graceful_shutdown(shutdown())
        .await
    {
        error!("server: {e}");
    }
    info!("stop");
}

/// Waits for Ctrl-C or SIGTERM (docker stop).
async fn shutdown() {
    let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        .expect("SIGTERM handler");
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {}
        _ = term.recv() => {}
    }
}

async fn tick(app: Arc<App>) {
    let mut every = tokio::time::interval(Duration::from_millis(100));
    every.set_missed_tick_behavior(MissedTickBehavior::Skip);
    loop {
        every.tick().await;
        let now = app.now();
        app.world().tick(now);
    }
}

async fn health(State(app): State<Arc<App>>) -> String {
    format!("ok players={}\n", app.world().players.len())
}

async fn metrics(State(app): State<Arc<App>>) -> String {
    let uptime = app.now();
    app.world().metrics(uptime)
}

async fn upgrade(
    ws: WebSocketUpgrade,
    ConnectInfo(addr): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    State(app): State<Arc<App>>,
) -> impl IntoResponse {
    let from = headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(',').next())
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| addr.ip().to_string());
    ws.max_message_size(4096)
        .on_upgrade(move |socket| client(socket, from, app))
}

/// One connection: a writer task drains the player's queue, this loop reads.
async fn client(socket: WebSocket, from: String, app: Arc<App>) {
    let (mut sink, mut stream) = socket.split();
    let (tx, mut rx) = mpsc::channel::<String>(world::QUEUE);
    let mut writer = tokio::spawn(async move {
        // pings keep nginx and half-open connections honest; browsers answer them
        let mut ping = tokio::time::interval(Duration::from_secs(20));
        loop {
            let msg = tokio::select! {
                text = rx.recv() => match text {
                    Some(text) => Message::Text(text.into()),
                    None => break,
                },
                _ = ping.tick() => Message::Ping(Default::default()),
            };
            if sink.send(msg).await.is_err() {
                break;
            }
        }
        let _ = sink.close().await;
    });

    // how many play, for the title screen of whoever only looks
    let _ = tx.try_send(app.world().info().to_string());

    let mut id = 0;
    let mut bad = 0;
    loop {
        let frame = match tokio::time::timeout(Duration::from_secs(60), stream.next()).await {
            Ok(Some(Ok(frame))) => frame,
            Ok(_) => break,
            Err(_) => {
                warn!("kick id={id} from={from} reason=\"silent for 60 s\"");
                break;
            }
        };
        let text = match frame {
            Message::Text(text) => text,
            Message::Close(_) => break,
            _ => continue,
        };
        let msg: ClientMsg = match serde_json::from_str(text.as_str()) {
            Ok(msg) => msg,
            Err(e) => {
                bad += 1;
                debug!("drop id={id} reason=\"malformed json: {e}\"");
                if bad >= MAX_BAD {
                    warn!("kick id={id} from={from} reason=\"{bad} malformed messages\"");
                    break;
                }
                continue;
            }
        };
        let now = app.now();
        let mut world = app.world();
        if id != 0 {
            if !world.players.contains_key(&id) {
                break; // kicked by the world
            }
            world.handle(now, id, msg);
            continue;
        }
        let ClientMsg::Hello {
            name,
            guild,
            level,
            version,
        } = msg
        else {
            debug!("drop from={from} reason=\"no hello yet\"");
            continue;
        };
        match world.hello(now, &name, &guild, level, version, &from, tx.clone()) {
            Ok(new) => id = new,
            Err(text) => {
                let _ = tx.try_send(json!({"t": "error", "text": text}).to_string());
                break;
            }
        }
    }

    if id != 0 {
        let now = app.now();
        app.world().leave(now, id);
    }
    drop(tx);
    // let the writer flush (e.g. an error) and close, but not forever
    if tokio::time::timeout(Duration::from_secs(5), &mut writer)
        .await
        .is_err()
    {
        writer.abort();
    }
}

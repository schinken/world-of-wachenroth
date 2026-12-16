//! World of Wachenroth multiplayer server: one WebSocket endpoint `/ws`, see `docs/multiplayer.md`.

mod db;
mod ops;
mod rules;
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
use db::{Db, Refused};
use std::sync::atomic::Ordering::Relaxed;
use tokio::{
    sync::{mpsc, Semaphore},
    time::MissedTickBehavior,
};
use tracing::{debug, error, info, warn};
use tracing_subscriber::EnvFilter;
use world::{ClientMsg, World};

/// Malformed messages a client may send before it is kicked.
const MAX_BAD: u32 = 20;
/// A hero is written to disk at most this often while playing, and on leaving.
const SAVE_EVERY: Duration = Duration::from_secs(2);

struct App {
    world: Mutex<World>,
    start: Instant,
    db: Db,
    /// Password hashes are slow on purpose: only a few at once.
    logins: Semaphore,
    db_path: String,
    ops: ops::Counters,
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
    let db_path: String = env_or("DB", "wow.sqlite".to_string());
    let db = match Db::open(&db_path) {
        Ok(db) => db,
        Err(e) => {
            error!("cannot open the database: {e}");
            std::process::exit(1);
        }
    };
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
        "start commit={} port={port} spawns={path} db={db_path} beasts={} items={} max_players={max_players}",
        world::COMMIT,
        world.mobs.len(),
        world.item_count()
    );
    let app = Arc::new(App {
        world: Mutex::new(world),
        start: Instant::now(),
        db,
        logins: Semaphore::new(2),
        db_path,
        ops: ops::Counters::default(),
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
        let started = Instant::now();
        app.world().tick(now);
        app.ops.tick(started.elapsed());
    }
}

async fn health(State(app): State<Arc<App>>) -> String {
    format!("ok players={} commit={}\n", app.world().players.len(), world::COMMIT)
}

async fn metrics(State(app): State<Arc<App>>) -> String {
    let uptime = app.now();
    let live = app.world().metrics(uptime) + &ops::metrics(&app.ops, &app.db_path);
    let stored = tokio::task::spawn_blocking(move || app.db.metrics()).await;
    match stored {
        Ok(Ok(text)) => live + &text,
        Ok(Err(e)) => {
            error!("metrics from the database: {e}");
            live
        }
        Err(e) => {
            error!("metrics from the database: {e}");
            live
        }
    }
}

/// Runs a database call off the async threads; logs what goes wrong.
async fn on_disk<F: FnOnce(&Db) -> Result<(), String> + Send + 'static>(app: &Arc<App>, what: &'static str, f: F) {
    let a = app.clone();
    let started = Instant::now();
    let result = tokio::task::spawn_blocking(move || f(&a.db)).await;
    app.ops.db(started.elapsed());
    if what == "save" {
        app.ops.saves.fetch_add(1, Relaxed);
    }
    let e = match result {
        Ok(Ok(())) => return,
        Ok(Err(e)) => e,
        Err(e) => e.to_string(),
    };
    app.ops.db_errors.fetch_add(1, Relaxed);
    error!("db {what}: {e}");
}

/// Lets a hero in by name and password: their account and hero, or the
/// error text for the client.
async fn login(app: &Arc<App>, name: &str, password: String, save: Option<serde_json::Value>, from: &str) -> Result<(i64, String, serde_json::Value), String> {
    let name = name.trim().to_string();
    if !world::valid_name(&name) {
        return Err("Ungültiger Name".into());
    }
    let Ok(_turn) = app.logins.acquire().await else {
        return Err("Der Server fährt herunter".into());
    };
    let a = app.clone();
    let who = name.clone();
    let started = Instant::now();
    let result = tokio::task::spawn_blocking(move || a.db.login(&who, &password, save.as_ref())).await;
    app.ops.login(started.elapsed());
    if !matches!(result, Ok(Ok(_))) {
        app.ops.logins_failed.fetch_add(1, Relaxed);
    }
    match result {
        Ok(Ok(hero)) => Ok(hero),
        Ok(Err(Refused::Password)) => {
            warn!("reject hello from={from} name={name:?} reason=\"wrong password\"");
            // a guess costs a second
            tokio::time::sleep(Duration::from_secs(1)).await;
            Err("Dieser Name ist mit einem Passwort gesichert, und es stimmt nicht".into())
        }
        Ok(Err(Refused::BadPassword)) => Err("Ein Passwort braucht 4 bis 128 Zeichen".into()),
        Ok(Err(Refused::Broken(e))) => {
            error!("db login name={name:?}: {e}");
            Err("Der Server kann deinen Helden gerade nicht laden".into())
        }
        Err(e) => {
            error!("db login name={name:?}: {e}");
            Err("Der Server kann deinen Helden gerade nicht laden".into())
        }
    }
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
    // a hero's save with its quest log and bag is a few kilobytes
    ws.max_message_size(16384)
        .on_upgrade(move |socket| client(socket, from, app))
}

/// One connection: a writer task drains the player's queue, this loop reads.
async fn client(socket: WebSocket, from: String, app: Arc<App>) {
    app.ops.connections.fetch_add(1, Relaxed);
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
    let mut account = 0;
    let mut bad = 0;
    // the newest save not yet on disk, and when the last one went
    let mut pending: Option<serde_json::Value> = None;
    let mut saved_at = Instant::now() - SAVE_EVERY;
    loop {
        if account != 0 && saved_at.elapsed() >= SAVE_EVERY {
            if let Some(hero) = pending.take() {
                saved_at = Instant::now();
                on_disk(&app, "save", move |db| db.save(account, &hero)).await;
            }
        }
        let frame = match tokio::time::timeout(Duration::from_secs(60), stream.next()).await {
            Ok(Some(Ok(frame))) => frame,
            Ok(_) => break,
            Err(_) => {
                warn!("kick id={id} from={from} reason=\"silent for 60 s\"");
                app.ops.kicks.fetch_add(1, Relaxed);
                break;
            }
        };
        let text = match frame {
            Message::Text(text) => text,
            Message::Close(_) => break,
            _ => continue,
        };
        app.ops.messages.fetch_add(1, Relaxed);
        let msg: ClientMsg = match serde_json::from_str(text.as_str()) {
            Ok(msg) => msg,
            Err(e) => {
                bad += 1;
                app.ops.malformed.fetch_add(1, Relaxed);
                debug!("drop id={id} reason=\"malformed json: {e}\"");
                if bad >= MAX_BAD {
                    warn!("kick id={id} from={from} reason=\"{bad} malformed messages\"");
                    app.ops.kicks.fetch_add(1, Relaxed);
                    break;
                }
                continue;
            }
        };
        if id != 0 {
            match msg {
                ClientMsg::Save { hero } => {
                    // The live world must see offline progress even while disk writes are throttled.
                    app.world().sync_hero(id, &hero);
                    pending = Some(hero);
                }
                ClientMsg::Loot { copper, items } => on_disk(&app, "loot", move |db| db.looted(account, copper, &items)).await,
                ClientMsg::Sold { copper, items } => on_disk(&app, "sold", move |db| db.sold(account, copper, items)).await,
                ClientMsg::Bought { copper, items } => on_disk(&app, "bought", move |db| db.bought(account, copper, items)).await,
                msg => {
                    let now = app.now();
                    let mut world = app.world();
                    if !world.players.contains_key(&id) {
                        break; // kicked by the world
                    }
                    world.handle(now, id, msg);
                }
            }
            continue;
        }
        let ClientMsg::Hello {
            name,
            guild,
            level,
            version,
            password,
            save,
        } = msg
        else {
            debug!("drop from={from} reason=\"no hello yet\"");
            continue;
        };
        let (who, name, hero) = match login(&app, &name, password, save, &from).await {
            Ok(found) => found,
            Err(text) => {
                let _ = tx.try_send(json!({"t": "error", "text": text}).to_string());
                break;
            }
        };
        let now = app.now();
        let joined = app.world().hello(now, &name, &guild, level, version, &from, tx.clone(), hero);
        match joined {
            Ok(new) => {
                id = new;
                account = who;
            }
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
    if let Some(hero) = pending.take() {
        on_disk(&app, "save", move |db| db.save(account, &hero)).await;
    }
    drop(tx);
    // let the writer flush (e.g. an error) and close, but not forever
    if tokio::time::timeout(Duration::from_secs(5), &mut writer)
        .await
        .is_err()
    {
        writer.abort();
    }
    app.ops.connections.fetch_sub(1, Relaxed);
}

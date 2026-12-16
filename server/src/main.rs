//! World of Wachenroth multiplayer server: one WebSocket endpoint `/ws`, see `docs/multiplayer.md`.

mod db;
mod ops;
mod protocol;
mod rules;
mod session;
mod world;

use axum::{extract::State, routing::get, Router};
use db::Db;
use std::{
    collections::HashSet,
    env,
    io::IsTerminal,
    net::SocketAddr,
    str::FromStr,
    sync::{Arc, Mutex},
    time::{Duration, Instant, SystemTime},
};
use tokio::{
    sync::{watch, Semaphore},
    time::MissedTickBehavior,
};
use tracing::{error, info};
use tracing_subscriber::EnvFilter;
use world::World;

struct App {
    world: Mutex<World>,
    start: Instant,
    db: Db,
    /// Password hashes are slow on purpose: only a few at once.
    logins: Semaphore,
    active_names: Mutex<HashSet<String>>,
    stopping: watch::Sender<bool>,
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
        active_names: Mutex::default(),
        stopping: watch::Sender::new(false),
        db_path,
        ops: ops::Counters::default(),
    });
    tokio::spawn(tick(app.clone()));
    let router = Router::new()
        .route("/ws", get(session::upgrade))
        .route("/health", get(health))
        .route("/metrics", get(metrics))
        .with_state(app.clone());
    let listener = match tokio::net::TcpListener::bind(("0.0.0.0", port)).await {
        Ok(l) => l,
        Err(e) => {
            error!("cannot listen on port {port}: {e}");
            std::process::exit(1);
        }
    };
    let service = router.into_make_service_with_connect_info::<SocketAddr>();
    if let Err(e) = axum::serve(listener, service)
        .with_graceful_shutdown(shutdown(app.clone()))
        .await
    {
        error!("server: {e}");
    }
    // Upgraded WebSockets run independently of the HTTP service. Each holds
    // a receiver until its final write and socket cleanup have finished.
    app.stopping.closed().await;
    info!("stop");
}

/// Waits for Ctrl-C or SIGTERM (docker stop).
async fn shutdown(app: Arc<App>) {
    let mut term = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        .expect("SIGTERM handler");
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {}
        _ = term.recv() => {}
    }
    app.logins.close();
    app.stopping.send_replace(true);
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

//! WebSocket handshake, login and the lifetime of a single game session.
use crate::{
    db::{Db, Refused},
    protocol::{valid_name, ClientMsg},
    world, App,
};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        ConnectInfo, State,
    },
    http::HeaderMap,
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::{
    net::SocketAddr,
    sync::{atomic::Ordering::Relaxed, Arc},
    time::Duration,
};
use tokio::{
    sync::{mpsc, watch},
    time::{sleep, sleep_until, Instant},
};
use tracing::{debug, error, warn};

/// Malformed messages a client may send before it is kicked.
const MAX_BAD: u32 = 20;
/// A hero is written to disk at most this often while playing, and on leaving.
const SAVE_EVERY: Duration = Duration::from_secs(2);
const SILENCE: Duration = Duration::from_secs(60);

// Reserve before reading SQLite. A world membership check after login would
// allow a reconnect to read the old hero and join just after the final write.
struct ActiveName<'a> {
    app: &'a App,
    key: String,
}

impl<'a> ActiveName<'a> {
    fn reserve(app: &'a App, name: &str) -> Result<Self, &'static str> {
        if !valid_name(name) {
            return Err("Ungültiger Name");
        }
        let key = name.to_lowercase();
        if !app.active_names.lock().unwrap().insert(key.clone()) {
            return Err("Dieser Held ist schon online");
        }
        Ok(Self { app, key })
    }
}

impl Drop for ActiveName<'_> {
    fn drop(&mut self) {
        self.app.active_names.lock().unwrap().remove(&self.key);
    }
}

/// Runs a database call off the async threads; logs what goes wrong.
async fn on_disk<F: FnOnce(&Db) -> Result<(), String> + Send + 'static>(app: &Arc<App>, what: &'static str, f: F) -> bool {
    let a = app.clone();
    let started = Instant::now();
    let result = tokio::task::spawn_blocking(move || f(&a.db)).await;
    app.ops.db(started.elapsed());
    let e = match result {
        Ok(Ok(())) => return true,
        Ok(Err(e)) => e,
        Err(e) => e.to_string(),
    };
    app.ops.db_errors.fetch_add(1, Relaxed);
    error!("db {what}: {e}");
    false
}

async fn save_hero(app: &Arc<App>, account: i64, hero: Arc<Value>) -> bool {
    if on_disk(app, "save", move |db| db.save(account, &hero)).await {
        app.ops.saves.fetch_add(1, Relaxed);
        return true;
    }
    false
}

async fn final_save(app: &Arc<App>, account: i64, hero: Arc<Value>) {
    for delay in [0, 100, 500] {
        if delay > 0 {
            sleep(Duration::from_millis(delay)).await;
        }
        if save_hero(app, account, hero.clone()).await {
            return;
        }
    }
    error!("final save failed after three attempts account={account}");
}

/// Lets a hero in by name and password: their account and hero, or the
/// error text for the client.
async fn login(app: &Arc<App>, name: &str, password: String, save: Option<Value>, from: &str) -> Result<(i64, String, Value), String> {
    let Ok(_turn) = app.logins.acquire().await else {
        return Err("Der Server fährt herunter".into());
    };
    let a = app.clone();
    let who = name.to_owned();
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

pub async fn upgrade(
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
    let stopping = app.stopping.subscribe();
    // a hero's save with its quest log and bag is a few kilobytes
    ws.max_message_size(16384)
        .on_upgrade(move |socket| client(socket, from, app, stopping))
}

/// One connection: a writer task drains the player's queue, this loop reads.
async fn client(socket: WebSocket, from: String, app: Arc<App>, mut stopping: watch::Receiver<bool>) {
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
    let mut active_name = None;
    let mut pending: Option<Arc<Value>> = None;
    let mut next_save = Instant::now() - SAVE_EVERY;
    let mut idle = Instant::now() + SILENCE;
    while !*stopping.borrow() {
        let frame = tokio::select! {
            biased;
            _ = stopping.changed() => break,
            _ = sleep_until(idle) => {
                warn!("kick id={id} from={from} reason=\"silent for 60 s\"");
                app.ops.kicks.fetch_add(1, Relaxed);
                break;
            }
            // A quiet browser may send nothing else after the tab is hidden.
            _ = sleep_until(next_save), if pending.is_some() => {
                if save_hero(&app, account, pending.as_ref().unwrap().clone()).await {
                    pending = None;
                }
                next_save = Instant::now() + SAVE_EVERY;
                continue;
            }
            frame = stream.next() => match frame {
                Some(Ok(frame)) => frame,
                _ => break,
            }
        };
        idle = Instant::now() + SILENCE;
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
                    pending = Some(Arc::new(hero));
                }
                ClientMsg::Loot { copper, items } => {
                    on_disk(&app, "loot", move |db| db.looted(account, copper, &items)).await;
                }
                ClientMsg::Sold { copper, items } => {
                    on_disk(&app, "sold", move |db| db.sold(account, copper, items)).await;
                }
                ClientMsg::Bought { copper, items } => {
                    on_disk(&app, "bought", move |db| db.bought(account, copper, items)).await;
                }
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
        let name = name.trim();
        let joined = async {
            let reservation = ActiveName::reserve(&app, name)?;
            let (who, name, hero) = login(&app, name, password, save, &from).await?;
            let new = app.world().hello(app.now(), &name, &guild, level, version, &from, tx.clone(), hero)?;
            Ok::<_, String>((new, who, reservation))
        }.await;
        match joined {
            Ok((new, who, reservation)) => {
                id = new;
                account = who;
                active_name = Some(reservation);
            }
            Err(text) => {
                let _ = tx.try_send(json!({"t": "error", "text": text}).to_string());
                break;
            }
        }
    }

    if let Some(hero) = pending {
        final_save(&app, account, hero).await;
    }
    if id != 0 {
        let now = app.now();
        app.world().leave(now, id);
    }
    drop(active_name);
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

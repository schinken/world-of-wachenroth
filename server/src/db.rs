//! The heroes on disk: SQLite, one file. Accounts are names; a password, once
//! given, locks the name to it. See `docs/multiplayer.md`.

mod accounts;
mod heroes;
mod metrics;
mod migrations;
#[cfg(test)]
mod tests;

pub use accounts::Refused;
use migrations::migrate;
use rusqlite::Connection;
use std::{
    sync::{Mutex, MutexGuard},
    time::{SystemTime, UNIX_EPOCH},
};

const MAX_ID: usize = 32;

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= MAX_ID && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '_')
}

pub struct Db {
    conn: Mutex<Connection>,
}

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64)
}

impl Db {
    /// Opens (or makes) the file and brings its schema up to date.
    pub fn open(path: &str) -> Result<Db, String> {
        let conn = Connection::open(path).map_err(|e| format!("{path}: {e}"))?;
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
            .map_err(|e| format!("{path}: {e}"))?;
        migrate(&conn).map_err(|e| format!("{path}: {e}"))?;
        Ok(Db { conn: Mutex::new(conn) })
    }

    fn conn(&self) -> MutexGuard<'_, Connection> {
        self.conn.lock().unwrap_or_else(|e| e.into_inner())
    }
}

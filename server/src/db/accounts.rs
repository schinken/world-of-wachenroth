use super::{heroes::{hero, store}, now, Db};
use argon2::{
    password_hash::{phc::PasswordHash, PasswordHasher, PasswordVerifier},
    Argon2,
};
use rusqlite::{params, OptionalExtension};
use serde_json::Value;

/// Why a hero may not come in.
#[derive(Debug, PartialEq)]
pub enum Refused {
    /// The name has a password and this is not it.
    Password,
    /// The password is too short or too long.
    BadPassword,
    Broken(String),
}

impl From<String> for Refused {
    fn from(e: String) -> Self {
        Refused::Broken(e)
    }
}

impl From<rusqlite::Error> for Refused {
    fn from(e: rusqlite::Error) -> Self {
        Refused::Broken(e.to_string())
    }
}

impl Db {
    /// Lets a hero in by name. A new name becomes an account, with `save` (the
    /// browser's hero) as its hero if one came. A name with a password needs
    /// it; a name without one takes the password given, if any, and is locked
    /// to it from then on. Returns the account, its name as first written, and
    /// its hero (null for a new hero who starts from nothing).
    pub fn login(&self, name: &str, password: &str, save: Option<&Value>) -> Result<(i64, String, Value), Refused> {
        if !password.is_empty() && !(4..=128).contains(&password.chars().count()) {
            return Err(Refused::BadPassword);
        }
        let mut conn = self.conn();
        let found: Option<(i64, Option<String>)> = conn
            .query_row("SELECT id, password FROM accounts WHERE name = ?1", [name], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()?;
        let t = now();
        let id = match found {
            Some((id, Some(hash))) => {
                if !verify(password, &hash) {
                    return Err(Refused::Password);
                }
                id
            }
            Some((id, None)) => {
                if !password.is_empty() {
                    conn.execute(
                        "UPDATE accounts SET password = ?1, claimed = ?2 WHERE id = ?3",
                        params![hash(password), t, id],
                    )?;
                }
                id
            }
            None => {
                let pw = (!password.is_empty()).then(|| hash(password));
                let tx = conn.transaction()?;
                tx.execute(
                    "INSERT INTO accounts (name, password, created, seen, claimed) VALUES (?1, ?2, ?3, ?3, ?4)",
                    params![name, pw, t, pw.as_ref().map(|_| t)],
                )?;
                let id = tx.last_insert_rowid();
                if let Some(save) = save {
                    store(&tx, id, save)?;
                }
                tx.commit()?;
                id
            }
        };
        conn.execute("UPDATE accounts SET seen = ?1 WHERE id = ?2", params![t, id])?;
        let name: String = conn.query_row("SELECT name FROM accounts WHERE id = ?1", [id], |r| r.get(0))?;
        Ok((id, name, hero(&conn, id)?))
    }
}

fn hash(password: &str) -> String {
    Argon2::default()
        .hash_password(password.as_bytes())
        .map(|h| h.to_string())
        .unwrap_or_default()
}

fn verify(password: &str, hash: &str) -> bool {
    PasswordHash::new(hash).is_ok_and(|h| Argon2::default().verify_password(password.as_bytes(), &h).is_ok())
}

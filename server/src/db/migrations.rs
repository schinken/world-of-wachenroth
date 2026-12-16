use rusqlite::Connection;

/// The schema, step by step. A step runs once, in order; `PRAGMA user_version`
/// counts the steps done. Never change a step that is out: add a new one.
pub(super) const MIGRATIONS: &[&str] = &[
    // 1: accounts, heroes, their quests and bags, and what they looted and sold
    "CREATE TABLE accounts (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password TEXT,
        created INTEGER NOT NULL,
        seen INTEGER NOT NULL,
        claimed INTEGER
    );
    CREATE TABLE heroes (
        account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        level INTEGER NOT NULL,
        xp INTEGER NOT NULL,
        x REAL,
        y REAL,
        copper INTEGER NOT NULL,
        saved INTEGER NOT NULL
    );
    CREATE TABLE quests (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        quest TEXT NOT NULL,
        progress INTEGER NOT NULL,
        started INTEGER NOT NULL,
        done INTEGER,
        PRIMARY KEY (account, quest)
    );
    CREATE TABLE bag (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        slot INTEGER NOT NULL,
        item TEXT NOT NULL,
        count INTEGER NOT NULL,
        PRIMARY KEY (account, slot)
    );
    CREATE TABLE loot (
        account INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        copper INTEGER NOT NULL DEFAULT 0,
        items INTEGER NOT NULL DEFAULT 0,
        sold_copper INTEGER NOT NULL DEFAULT 0,
        sold_items INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE looted (
        item TEXT PRIMARY KEY,
        count INTEGER NOT NULL
    );",
    // 2: what heroes wear, the spells they learnt, their tips, what they spent
    "CREATE TABLE gear (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        slot TEXT NOT NULL,
        item TEXT NOT NULL,
        PRIMARY KEY (account, slot)
    );
    CREATE TABLE spells (
        account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
        spell TEXT NOT NULL,
        learned INTEGER NOT NULL,
        PRIMARY KEY (account, spell)
    );
    ALTER TABLE heroes ADD COLUMN tips TEXT;
    ALTER TABLE loot ADD COLUMN spent_copper INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE loot ADD COLUMN bought_items INTEGER NOT NULL DEFAULT 0;",
    // 3: the action bar, twelve slots of [kind, id] or null, as JSON: a bar
    // with every slot empty is not the same as none kept
    "ALTER TABLE heroes ADD COLUMN bar TEXT;",
    // 4: bags bought at Murk make the bag longer
    "ALTER TABLE heroes ADD COLUMN bag_slots INTEGER NOT NULL DEFAULT 16;",
    // 5: only an explicit empty gear object means the hero took everything off
    "ALTER TABLE heroes ADD COLUMN gear_empty INTEGER NOT NULL DEFAULT 0;",
];

/// Runs the steps of the schema not yet done, each in its own transaction.
pub(super) fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    let done: usize = conn.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? as usize;
    for (i, step) in MIGRATIONS.iter().enumerate().skip(done) {
        conn.execute_batch(&format!("BEGIN; {step}; PRAGMA user_version = {}; COMMIT;", i + 1))?;
    }
    Ok(())
}

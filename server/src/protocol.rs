//! Messages accepted from a game client.
use serde::Deserialize;
use serde_json::Value;

/// A name a hero may have: 1 to 16 characters, none of them a control character.
pub fn valid_name(name: &str) -> bool {
    let len = name.chars().count();
    (1..=16).contains(&len) && !name.chars().any(char::is_control)
}

#[derive(Deserialize, Debug)]
#[serde(tag = "t", rename_all = "lowercase")]
pub enum ClientMsg {
    Hello {
        name: String,
        #[serde(default)]
        guild: String,
        level: i64,
        #[serde(default)]
        version: i64,
        /// Empty to play without one; locks the name to it if it has none yet.
        #[serde(default)]
        password: String,
        /// The hero the browser kept, taken over by a name that is new here.
        #[serde(default)]
        save: Option<Value>,
    },
    /// The hero as the game has it now: kept on disk (session.rs, db/heroes.rs).
    Save {
        hero: Value,
    },
    /// Coins and items the hero took from a corpse, for the numbers.
    Loot {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: Vec<String>,
    },
    /// What the hero sold to a trader, for the numbers.
    Sold {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: i64,
    },
    /// What the hero paid a trader or the inn, for the numbers.
    Bought {
        #[serde(default)]
        copper: i64,
        #[serde(default)]
        items: i64,
    },
    /// The quests under way that have beasts of their own.
    Phase {
        #[serde(default)]
        quests: Vec<String>,
    },
    /// A friendly spell on another player: the server carries it to them.
    Cast {
        target: u32,
        spell: String,
    },
    Move {
        x: f64,
        y: f64,
        #[serde(default)]
        z: f64,
        #[serde(default)]
        face: f64,
        #[serde(default)]
        speed: f64,
        #[serde(default)]
        dead: bool,
        /// The machine the player rides: its number in the game's list, 0 on foot.
        #[serde(default)]
        mount: u32,
    },
    Level {
        level: i64,
    },
    /// The gear the player wears, item ids, for the others to see.
    Look {
        #[serde(default)]
        gear: Vec<String>,
    },
    Chat {
        text: String,
    },
    Hit {
        mob: u32,
        dmg: f64,
        #[serde(default)]
        crit: bool,
        /// From afar, as the Blitzschlag.
        #[serde(default)]
        spell: bool,
    },
    Gather {
        item: u32,
    },
    #[serde(other)]
    Other,
}

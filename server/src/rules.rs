//! Shared game values exported by tools/export-rules.js and embedded at build time.
use serde::Deserialize;
use std::collections::BTreeMap;
use std::sync::LazyLock;

pub static RULES: LazyLock<Rules> = LazyLock::new(|| {
    serde_json::from_str(include_str!("rules.json")).expect("invalid bundled game rules")
});

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Rules {
    pub build: u32,
    pub version: i64,
    pub max_level: i64,
    pub guild: String,
    pub guild_quest: String,
    pub friendly_spells: Vec<String>,
    pub gear_slots: Vec<String>,
    pub bag_slots: usize,
    pub bag_max: usize,
    pub stack: i64,
    pub bar_size: usize,
    pub leash: f64,
    pub fury: Fury,
    pub beasts: BTreeMap<String, Beast>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Fury {
    pub howl_every: f64,
    pub howl_cast: f64,
    pub howl_r: f64,
    pub howl_hit: f64,
    pub frost_every: f64,
    pub frost_near: f64,
    pub frost_far: f64,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Beast {
    pub levels: [u32; 2],
    pub hp: f64,
    pub bite: f64,
    pub aggro: f64,
    pub run: f64,
    pub roam: f64,
    pub respawn: f64,
    pub size: f64,
    pub boss: bool,
}

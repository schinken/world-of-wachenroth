//! Shared game values exported by tools/export-rules.js and embedded at build time.
use serde::Deserialize;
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
    pub friendly_spells: Vec<String>,
    pub gear_slots: Vec<String>,
    pub bag_slots: usize,
    pub bag_max: usize,
    pub stack: i64,
    pub bar_size: usize,
}

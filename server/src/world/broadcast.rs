//! Queue messages and send per-player snapshots of nearby entities.
use super::*;

impl World {
    pub(super) fn send(&mut self, id: u32, msg: &Value) {
        let Some(p) = self.players.get(&id) else {
            return;
        };
        if let Err(TrySendError::Full(_)) = p.tx.try_send(msg.to_string()) {
            self.kicked.push(id);
        }
    }

    /// Sends to everybody, or everybody but `except`.
    pub(super) fn broadcast(&mut self, msg: &Value, except: u32) {
        let text = msg.to_string();
        for p in self.players.values().filter(|p| p.id != except) {
            if let Err(TrySendError::Full(_)) = p.tx.try_send(text.clone()) {
                self.kicked.push(p.id);
            }
        }
    }

    pub(super) fn send_players(&mut self) {
        let rows: Vec<(u32, Value)> = self
            .players
            .values()
            .filter(|p| p.placed)
            .map(|p| (p.id, p.row()))
            .collect();
        let ids: Vec<u32> = self.players.keys().copied().collect();
        for id in ids {
            let list: Vec<&Value> = rows.iter().filter(|r| r.0 != id).map(|r| &r.1).collect();
            if !list.is_empty() {
                self.send(id, &json!({"t": "players", "list": list}));
            }
        }
    }

    /// Each player hears of the beasts near them: those that changed, all of
    /// them every 5 s, one that comes near at once, and which went out of
    /// sight (`out`), so the game hides them rather than show them stale.
    pub(super) fn send_mobs(&mut self, now: f64) {
        let full = now - self.last_full >= FULL_MOBS_EVERY;
        if full {
            self.last_full = now;
        }
        let rows: Vec<(u32, f64, f64, Value, bool)> = self
            .mobs
            .iter_mut()
            .map(|m| {
                let row = m.row();
                let changed = row != m.last;
                if changed {
                    m.last = row.clone();
                }
                (m.id, m.x, m.y, row, changed)
            })
            .collect();
        let ids: Vec<u32> = self.players.keys().copied().collect();
        for id in ids {
            let Some(p) = self.players.get_mut(&id).filter(|p| p.placed) else {
                continue;
            };
            let mut list = Vec::new();
            let mut out = Vec::new();
            for (mob, x, y, row, changed) in &rows {
                let d = (x - p.x).hypot(y - p.y);
                let known = p.seen.contains(mob);
                if d <= VIEW || (known && d <= VIEW_LEAVE) {
                    if full || *changed || !known {
                        list.push(row);
                    }
                    p.seen.insert(*mob);
                } else if known {
                    p.seen.remove(mob);
                    out.push(*mob);
                }
            }
            let msg = match (list.is_empty(), out.is_empty()) {
                // every 5 s even with nothing to tell: the game hangs up on a line silent for 15 s
                (true, true) if !full => continue,
                (_, true) => json!({"t": "mobs", "list": list}),
                _ => json!({"t": "mobs", "list": list, "out": out}),
            };
            self.send(id, &msg);
        }
    }
}

//! Advance the world clock, respawns and beast behaviour.
use super::*;

impl World {
    pub fn tick(&mut self, now: f64) {
        let dt = (now - self.last_tick).clamp(0.0, 1.0);
        self.last_tick = now;
        self.wake_quest_beasts();
        self.move_beasts(dt);
        let rng = &mut self.rng;
        let back: Vec<Value> = self
            .items
            .iter_mut()
            .filter(|i| i.back_at.is_some_and(|t| now >= t))
            .map(|i| {
                i.back_at = None;
                // a herb grows again somewhere else in its patch
                if !i.spots.is_empty() {
                    let k = ((rng.next() * i.spots.len() as f64) as usize).min(i.spots.len() - 1);
                    [i.x, i.y] = i.spots[k];
                }
                json!({"t": "item", "id": i.id, "away": false, "x": r2(i.x), "y": r2(i.y)})
            })
            .collect();
        for msg in back {
            self.broadcast(&msg, 0);
        }
        self.send_players();
        self.send_mobs(now);
        if now - self.last_summary >= SUMMARY_EVERY {
            self.last_summary = now;
            self.summary();
        }
        for id in std::mem::take(&mut self.kicked) {
            if self.players.contains_key(&id) {
                warn!("kick id={id} reason=\"too slow\"");
                self.leave(now, id);
            }
        }
    }

    /// A quest's beasts come while a player online has the quest, and go when
    /// nobody has it any more (handed in, or the last one left).
    fn wake_quest_beasts(&mut self) {
        let mut events = Vec::new();
        for m in self.mobs.iter_mut() {
            let Some(q) = &self.dens[m.den].quest else {
                continue;
            };
            let wanted = self.players.values().any(|p| p.phases.iter().any(|x| x == q));
            if wanted && m.dormant {
                m.dormant = false;
                spawn(m, &self.dens[m.den], &mut self.rng);
                events.push(json!({"t": "spawn", "mob": m.object()}));
            } else if !wanted && !m.dormant {
                m.dormant = true;
                (m.state, m.dead_for, m.target, m.speed, m.tag) = (State::Dead, 0.0, 0, 0.0, 0);
                events.push(json!({"t": "kill", "mob": m.id, "by": 0}));
            }
        }
        for e in events {
            self.broadcast(&e, 0);
        }
    }

    /// The beasts: graze, notice a player, chase, bite, give up and go home.
    fn move_beasts(&mut self, dt: f64) {
        let mut events = Vec::new();
        // how many online have each quest: its beasts come back the sooner
        let mut on_quest: BTreeMap<&str, usize> = BTreeMap::new();
        for q in self.players.values().flat_map(|p| p.phases.iter()) {
            *on_quest.entry(q.as_str()).or_default() += 1;
        }
        for m in self.mobs.iter_mut() {
            m.speed = 0.0;
            let s = m.profile;
            match m.state {
                State::Dead => {
                    m.dead_for += dt;
                    // a quest's beasts come back sooner the more players have it, at most every 30 s
                    let respawn = match &self.dens[m.den].quest {
                        Some(q) => (s.respawn / on_quest.get(q.as_str()).copied().unwrap_or(1).max(1) as f64).max(QUEST_RESPAWN_MIN),
                        None => s.respawn,
                    };
                    if m.dead_for > respawn && !m.dormant {
                        spawn(m, &self.dens[m.den], &mut self.rng);
                        events.push(json!({"t": "spawn", "mob": m.object()}));
                    }
                }
                State::Idle => {
                    m.wait -= dt;
                    if m.wait <= 0.0 {
                        if dist(m.tx, m.ty, m.x, m.y) < 0.5 {
                            let a = self.rng.next() * std::f64::consts::TAU;
                            let r = self.rng.next() * s.roam;
                            m.tx = m.hx + a.cos() * r;
                            m.ty = m.hy + a.sin() * r;
                            m.wait = 2.0 + self.rng.next() * 5.0;
                        } else {
                            let (tx, ty) = (m.tx, m.ty);
                            m.walk(tx, ty, 1.6, dt);
                        }
                    }
                    // a quest's beasts go for a player however high
                    let any = self.dens[m.den].quest.is_some();
                    let nearest = self
                        .players
                        .values()
                        .filter(|p| p.placed && !p.dead && (any || p.level <= m.level + 4))
                        .map(|p| (dist(p.x, p.y, m.x, m.y), p.id))
                        .filter(|&(d, _)| d < s.aggro)
                        .min_by(|a, b| a.0.total_cmp(&b.0));
                    if let Some((_, id)) = nearest {
                        m.state = State::Fight;
                        m.target = id;
                    }
                }
                State::Fight => {
                    let target = self.players.get(&m.target).filter(|p| !p.dead);
                    let Some(p) = target else {
                        m.go_home();
                        continue;
                    };
                    if dist(m.x, m.y, m.hx, m.hy) > RULES.leash {
                        m.go_home();
                        continue;
                    }
                    if s.boss {
                        let fury = &RULES.fury;
                        let near = |q: &Player, lo: f64, hi: f64| q.placed && !q.dead && (lo..=hi).contains(&dist(q.x, q.y, m.x, m.y));
                        if m.casting > 0.0 {
                            // he stands and howls: whoever is still near when it ends is hit
                            (m.speed, m.casting) = (0.0, m.casting - dt);
                            if m.casting <= 0.0 {
                                let dmg = (s.bite(m.level).1 as f64 * fury.howl_hit).round() as u32;
                                for q in self.players.values().filter(|q| near(q, 0.0, fury.howl_r)) {
                                    events.push(json!({"t": "bite", "mob": m.id, "target": q.id, "dmg": dmg, "spell": "heulen"}));
                                }
                            }
                            continue;
                        }
                        (m.howl, m.frost) = (m.howl - dt, m.frost - dt);
                        if m.howl <= 0.0 {
                            (m.howl, m.casting, m.speed) = (fury.howl_every, fury.howl_cast, 0.0);
                            events.push(json!({"t": "mobcast", "mob": m.id, "spell": "heulen", "time": fury.howl_cast}));
                            continue;
                        }
                        if m.frost <= 0.0 {
                            m.frost = fury.frost_every;
                            let far: Vec<u32> = self.players.values().filter(|q| near(q, fury.frost_near, fury.frost_far)).map(|q| q.id).collect();
                            if !far.is_empty() {
                                let id = far[((self.rng.next() * far.len() as f64) as usize).min(far.len() - 1)];
                                events.push(json!({"t": "bite", "mob": m.id, "target": id, "dmg": s.bite(m.level).1, "spell": "frost"}));
                            }
                        }
                    }
                    if dist(m.x, m.y, p.x, p.y) > 2.4 + s.size - 0.4 {
                        m.walk(p.x, p.y, s.run, dt);
                        m.swing = m.swing.max(0.6);
                        continue;
                    }
                    m.face = (p.x - m.x).atan2(p.y - m.y);
                    m.swing -= dt;
                    if m.swing <= 0.0 {
                        m.swing = 2.0;
                        let (lo, hi) = s.bite(m.level);
                        let dmg = self.rng.range(lo, hi);
                        events.push(json!({"t": "bite", "mob": m.id, "target": p.id, "dmg": dmg}));
                    }
                }
                State::Home => {
                    m.hp = m.max_hp;
                    let (hx, hy) = (m.hx, m.hy);
                    m.walk(hx, hy, 11.0, dt);
                    if dist(m.x, m.y, hx, hy) < 1.0 {
                        m.state = State::Idle;
                        (m.tx, m.ty) = (m.x, m.y);
                    }
                }
            }
        }
        for e in events {
            self.broadcast(&e, 0);
        }
    }

    fn summary(&self) {
        let list: Vec<String> = self
            .players
            .values()
            .map(|p| format!("{} lvl={} at {:.0},{:.0}", p.name, p.level, p.x, p.y))
            .collect();
        info!("online n={} {}", self.players.len(), list.join("; "));
    }
}

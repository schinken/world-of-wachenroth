//! Validate and apply messages from connected players.
use super::*;

impl World {
    pub fn handle(&mut self, now: f64, id: u32, msg: ClientMsg) {
        match msg {
            ClientMsg::Move {
                x,
                y,
                z,
                face,
                speed,
                dead,
                mount,
            } => self.on_move(now, id, [x, y, z, face, speed], dead, mount),
            ClientMsg::Level { level } => self.update_progress(id, Some(level), None),
            ClientMsg::Look { gear } => self.on_look(id, gear),
            ClientMsg::Chat { text } => self.on_chat(now, id, &text),
            ClientMsg::Hit { mob, dmg, crit, spell } => self.on_hit(now, id, mob, dmg, crit, spell),
            ClientMsg::Gather { item } => self.on_gather(now, id, item),
            ClientMsg::Hello { .. } => debug!("drop id={id} reason=\"second hello\""),
            ClientMsg::Cast { target, spell } => self.on_cast(now, id, target, &spell),
            ClientMsg::Phase { quests } => {
                if let Some(p) = self.players.get_mut(&id) {
                    p.phases = quests.into_iter().filter(|q| !q.is_empty() && q.len() <= 32).take(20).collect();
                }
            }
            ClientMsg::Save { .. } | ClientMsg::Loot { .. } | ClientMsg::Sold { .. } | ClientMsg::Bought { .. } | ClientMsg::Other => {}
        }
    }

    pub(super) fn on_move(&mut self, now: f64, id: u32, v: [f64; 5], dead: bool, mount: u32) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        if v.iter().any(|n| !n.is_finite()) {
            debug!("drop move id={id} reason=\"not finite\"");
            return;
        }
        if now - p.move_window >= 1.0 {
            p.move_window = now;
            p.moves = 0;
        }
        p.moves += 1;
        if p.moves > 20 {
            debug!("drop move id={id} reason=\"too many\"");
            return;
        }
        let [x, y, z, face, speed] = v;
        // 15 m per move, plus some slack after a pause so a stalled client is not stuck forever.
        let allowed = MAX_JUMP + 10.0 * (now - p.moved_at);
        if p.placed && !p.dead && dist(x, y, p.x, p.y) > allowed && dist(x, y, HOME.0, HOME.1) > HOME_R {
            debug!("drop move id={id} reason=\"jump\"");
            return;
        }
        (p.x, p.y, p.z, p.face, p.speed, p.dead) = (x, y, z, face, speed, dead);
        // the dead do not ride
        p.mount = if dead { 0 } else { mount };
        p.placed = true;
        p.moved_at = now;
    }

    pub fn sync_hero(&mut self, id: u32, hero: &Value) {
        self.update_progress(id, hero_level(hero), hero_guild(hero));
    }

    fn update_progress(&mut self, id: u32, level: Option<i64>, guild: Option<&str>) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        let level = level.unwrap_or(p.level as i64);
        if !(1..=RULES.max_level).contains(&level) {
            debug!("drop level id={id} level={level}");
            return;
        }
        if p.level == level as u32 && guild.is_none_or(|g| g == p.guild) {
            return;
        }
        p.level = level as u32;
        if let Some(guild) = guild {
            guild.clone_into(&mut p.guild);
        }
        info!("progress id={id} name={:?} level={level} guild={:?}", p.name, p.guild);
        let msg = json!({"t": "level", "id": id, "level": level, "guild": p.guild});
        self.broadcast(&msg, id);
    }

    fn on_look(&mut self, id: u32, gear: Vec<String>) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        // one item per slot, item ids as the game writes them
        let ok = |g: &String| (1..=20).contains(&g.len()) && g.bytes().all(|b| b.is_ascii_lowercase() || b == b'_');
        if gear.len() > RULES.gear_slots.len() || !gear.iter().all(ok) {
            debug!("drop look id={id}");
            return;
        }
        if p.look == gear {
            return;
        }
        let msg = json!({"t": "look", "id": id, "gear": gear});
        p.look = gear;
        self.broadcast(&msg, id);
    }

    pub(super) fn on_chat(&mut self, now: f64, id: u32, text: &str) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        let text = text.trim();
        let len = text.chars().count();
        if len == 0 || len > 200 || text.chars().any(char::is_control) {
            debug!("drop chat id={id} reason=\"bad text\"");
            return;
        }
        while p.chats.front().is_some_and(|&t| now - t >= 10.0) {
            p.chats.pop_front();
        }
        if p.chats.back().is_some_and(|&t| now - t < 1.0) || p.chats.len() >= 5 {
            debug!("drop chat id={id} reason=\"too fast\"");
            self.send(id, &json!({"t": "error", "text": "Nicht so schnell"}));
            return;
        }
        p.chats.push_back(now);
        info!("chat {}: {text}", p.name);
        let msg = json!({"t": "chat", "id": id, "name": p.name, "text": text});
        self.broadcast(&msg, 0);
    }

    /// A friendly spell on another player near enough: sent on to them, whose
    /// game heals or strengthens them. One a second at most.
    pub(super) fn on_cast(&mut self, now: f64, id: u32, target: u32, spell: &str) {
        if !RULES.friendly_spells.iter().any(|id| id == spell) || target == id {
            debug!("drop cast id={id} reason=\"bad spell or self\"");
            return;
        }
        let Some((x, y, name, at, dead)) = self.players.get(&id).map(|p| (p.x, p.y, p.name.clone(), p.cast_at, p.dead)) else {
            return;
        };
        let near = self.players.get(&target).is_some_and(|t| t.placed && !t.dead && dist(x, y, t.x, t.y) <= CAST_RANGE);
        if dead || now - at < 1.0 || !near {
            debug!("drop cast id={id} target={target} reason=\"too fast, too far or dead\"");
            return;
        }
        if let Some(p) = self.players.get_mut(&id) {
            p.cast_at = now;
        }
        self.send(target, &json!({"t": "buff", "from": id, "name": name, "spell": spell}));
    }

    pub(super) fn on_hit(&mut self, now: f64, id: u32, mob: u32, dmg: f64, crit: bool, spell: bool) {
        let Some(p) = self.players.get_mut(&id) else {
            return;
        };
        // a critical heavy blow with the best weapon, all Stärke of gear and
        // Bärenkraft: 2 · (1.6 · (1.6 · weapon + 15) + 6)
        let max = 5.5 * (12.0 + 4.0 * p.level as f64) + 70.0;
        let dmg = dmg.round();
        let why = if !p.placed || p.dead {
            "not placed or dead"
        } else if now - p.hit_at < HIT_EVERY {
            "too fast"
        } else if !(0.0..=max).contains(&dmg) {
            "too strong"
        } else {
            ""
        };
        if !why.is_empty() {
            debug!("drop hit id={id} mob={mob} dmg={dmg} reason=\"{why}\"");
            return;
        }
        let Some(m) = self.mobs.iter_mut().find(|m| m.id == mob) else {
            debug!("drop hit id={id} mob={mob} reason=\"no such mob\"");
            return;
        };
        // a beast on its way home evades
        if m.state == State::Dead || m.state == State::Home {
            debug!("drop hit id={id} mob={mob} reason=\"{}\"", m.state.name());
            return;
        }
        if dist(m.x, m.y, p.x, p.y) > if spell { SPELL_RANGE } else { HIT_RANGE } {
            debug!("drop hit id={id} mob={mob} reason=\"too far\"");
            return;
        }
        p.hit_at = now;
        if m.tag == 0 {
            m.tag = id;
        }
        if !m.hitters.contains(&id) {
            m.hitters.push(id);
        }
        if m.state == State::Idle {
            m.state = State::Fight;
            m.target = id;
        }
        m.hp = (m.hp - dmg as i32).max(0);
        let hit = json!({"t": "mobhit", "mob": mob, "by": id, "dmg": dmg as i32, "crit": crit, "hp": m.hp});
        if m.hp > 0 {
            self.broadcast(&hit, 0);
            return;
        }
        m.state = State::Dead;
        (m.dead_for, m.target, m.speed) = (0.0, 0, 0.0);
        let (tag, kind, level) = (m.tag, m.kind.clone(), m.level);
        // the tagger, and everyone else who fought it (if still here)
        let with: Vec<u32> = m.hitters.iter().copied().filter(|h| *h != tag).collect();
        let with: Vec<u32> = with.into_iter().filter(|h| self.players.contains_key(h)).collect();
        let killer = self.players.get(&tag).map_or("?", |p| p.name.as_str());
        info!("kill id={tag} name={killer:?} killed={kind} level={level} mob={mob} with={with:?}");
        self.kills += 1;
        self.broadcast(&hit, 0);
        self.broadcast(&json!({"t": "kill", "mob": mob, "by": tag, "with": with}), 0);
    }

    pub(super) fn on_gather(&mut self, now: f64, id: u32, item: u32) {
        let Some(p) = self.players.get(&id) else {
            return;
        };
        let Some(it) = self.items.iter_mut().find(|i| i.id == item) else {
            debug!("drop gather id={id} item={item} reason=\"no such item\"");
            return;
        };
        let range = match it.what.as_str() {
            "henne" => HEN_RANGE,
            "sau" => SOW_RANGE,
            _ => HIT_RANGE,
        };
        if it.back_at.is_some() || !p.placed || dist(it.x, it.y, p.x, p.y) > range {
            debug!("drop gather id={id} item={item} reason=\"away or too far\"");
            return;
        }
        it.back_at = Some(now + ITEM_AWAY);
        self.broadcast(&json!({"t": "item", "id": item, "away": true}), 0);
        self.send(id, &json!({"t": "gathered", "item": item}));
    }
}

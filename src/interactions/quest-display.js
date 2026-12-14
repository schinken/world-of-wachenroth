import * as THREE from 'three';
import {DENS} from '../data/spawns.js';
import * as hud from '../hud.js';
import {SPOTS, show as showProp, standAt as groundAt} from '../props/props.js';
import * as Q from '../quests.js';

const SPIRITS = DENS.find(d => d.kind === 'geist');

// The tracker, log and maypole all reflect the same live quest log.
// Restoring a hero can replace me.log, so read it at every refresh.
export function createQuestDisplay(me, scene) {
  // The maypole on the square is gone, stolen, until the hero has brought it
  // home: till then only its foot is left.
  const [poleX, poleY] = SPOTS.maypole[0];
  const poleFoot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.6, 0.7, 8),
    new THREE.MeshLambertMaterial({color: '#b8a888', flatShading: true}),
  );
  poleFoot.position.set(poleX, groundAt(poleX, poleY) + 0.35, poleY);
  poleFoot.name = 'poleFoot';
  poleFoot.castShadow = true;
  poleFoot.visible = false;
  scene.add(poleFoot);

  // One action can advance several quests. Redraw the tracker once for all of them.
  function showQuestProgress(quests) {
    if (!quests.length) {
      return;
    }
    for (const q of quests) {
      const n = Q.done(me.log, q);
      hud.warn(`${q.goal.label}: ${n}/${q.goal.n}`);
      if (n >= q.goal.n) {
        hud.log(`${q.title} abgeschlossen. Zurück zu ${Q.NPCS.find(p => p.id === q.ender).name}!`, 'quest');
      }
    }
    refreshQuests();
  }

  /** Redraws the quest tracker, and the square with or without its maypole. */
  function refreshQuests() {
    const active = underWay();
    hud.tracker(active);
    questLog(active, true);
    const home = me.log.done.includes('maibaum');
    showProp('maypole', home);
    poleFoot.visible = !home;
  }

  /**
   * The quests under way, as the tracker and the quest log show them.
   * @return {!Array<!Object>}
   */
  function underWay() {
    return Object.keys(me.log.active).map(id => {
      const q = Q.quest(id);
      const ready = Q.isReady(me.log, q);
      const end = Q.NPCS.find(n => n.id === q.ender).name;
      return {
        title: q.title,
        text: q.text,
        xp: q.xp,
        ready,
        line: ready ? `Zurück zu ${end}` : q.goal.kind === 'talk' ? q.task : `${q.goal.label}: ${Q.done(me.log, q)}/${q.goal.n}`,
      };
    });
  }

  /**
   * Toggles the quest log or refreshes an already open log.
   * @param {!Array<!Object>=} active
   * @param {boolean=} redraw
   */
  function questLog(active = underWay(), redraw = false) {
    hud.questLog(
      active,
      me.log.done.map(id => Q.quest(id).title),
      redraw,
    );
  }

  // Zul'mok's brew turns the world violet near the ghosts.
  function updateSpiritTint() {
    document.body.classList.toggle('spirit', 'gebraeu' in me.log.active && Math.hypot(me.x - SPIRITS.x, me.y - SPIRITS.y) < 70);
  }

  return {showQuestProgress, refreshQuests, questLog, updateSpiritTint};
}

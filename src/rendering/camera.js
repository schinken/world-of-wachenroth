// Follow the hero in play and orbit the village on the title screen.
import * as THREE from 'three';
import * as houses from '../buildings/houses.js';
import * as homes from '../buildings/landmark-homes.js';
import * as murk from '../buildings/landmark-murk.js';
import * as village from '../buildings/landmark-village.js';
import {standAt as groundAt} from '../props/props.js';
import {indoors} from '../world.js';

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2100);
  const view = {yaw: 0, pitch: 0.35, dist: 11};
  const ray = new THREE.Raycaster();

  /** Positions the camera and returns the point it looks at. */
  function follow(me, running) {
    const head = new THREE.Vector3(me.x, groundAt(me.x, me.y) + me.lift + 2.2, me.y);
    const back = Math.cos(view.pitch) * view.dist;
    const pos = new THREE.Vector3(
      head.x - Math.sin(view.yaw) * back,
      head.y + Math.sin(view.pitch) * view.dist,
      head.z - Math.cos(view.yaw) * back,
    );
    // pull the camera in front of walls and roofs; the title's fly-over
    // circles high above them
    for (let t = 1; running && t < view.dist; t += 0.5) {
      const k = t / view.dist;
      if (indoors(head.x + (pos.x - head.x) * k, head.z + (pos.z - head.z) * k, head.y + (pos.y - head.y) * k)) {
        pos.lerpVectors(head, pos, Math.max(0.3, t - 0.6) / view.dist);
        break;
      }
    }
    if (running) {
      houses.clampCamera(head, pos);
      homes.clampCamera(head, pos);
      village.clampCamera(head, pos);
      murk.clampCamera(head, pos);
    }
    pos.y = Math.max(pos.y, groundAt(pos.x, pos.z) + 0.8);
    camera.position.copy(pos);
    // too close to see past: look through your own head
    me.model.root.visible = pos.distanceTo(head) > 2;
    camera.lookAt(head);
    return head;
  }

  /**
   * Where a point of the world shows on the screen, or null when behind.
   * @param {number} x
   * @param {number} y
   * @param {number} up Height above the ground.
   * @return {?Array<number>}
   */
  function screenAt(x, y, up) {
    const v = new THREE.Vector3(x, groundAt(x, y) + up, y).project(camera);
    if (v.z > 1) {
      return null;
    }
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  }

  // Hits land on individual meshes. Walk up to the actor or item owning
  // the closest mesh under the pointer.
  function pick(x, y, candidates) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const roots = candidates.map(o => o.model.root || o.model).filter(root => root.visible);
    let node = ray.intersectObjects(roots, true)[0]?.object;
    while (node && !node.userData.owner) {
      node = node.parent;
    }
    return node?.userData.owner;
  }

  return {camera, view, follow, screenAt, pick};
}

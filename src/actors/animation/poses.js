// Shared gait timing, skeleton reset and pose blending.

export const TAU = Math.PI * 2;
export const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = t => t * t * (3 - 2 * t);

/**
 * Turns bones towards a pose.
 * @param {!Object} m
 * @param {!Array<!Array>} list bone, axis, angle
 * @param {number} k 0 keeps the bones, 1 is the pose.
 */
export function pose(m, list, k) {
  for (const [name, axis, v] of list) {
    const b = m.b[name];
    if (axis === 'py') {
      b.position.y += (b.userData.rest.y + v - b.position.y) * k;
    } else if (axis === 'pz') {
      b.position.z += (b.userData.rest.z + v - b.position.z) * k;
    } else {
      b.rotation[axis] += (v - b.rotation[axis]) * k;
    }
  }
}

/**
 * Swings through a blow: wind-up, hit, back to where the body was.
 * @param {!Object} m
 * @param {!Array<!Array<!Array>>} blow wind-up and hit poses
 * @param {number} t Seconds since the blow started.
 * @param {number} up Seconds of wind-up.
 * @param {number} down Seconds to hit.
 * @param {number} back Seconds to recover.
 */
export function swing(m, blow, t, up, down, back) {
  if (t >= up + down + back) {
    return;
  }
  if (t < up) {
    pose(m, blow[0], ease(t / up));
    return;
  }
  if (t < up + down) {
    pose(m, blow[0], 1);
    pose(m, blow[1], ease((t - up) / down));
    return;
  }
  pose(m, blow[1], 1 - ease((t - up - down) / back));
}

/**
 * Time, gait and the slow things every model does.
 * @param {!Object} m
 * @param {number} dt
 * @param {number} speed
 * @param {number} stride Metres per step cycle when walking.
 */
export function tick(m, dt, speed, stride) {
  m.time += dt;
  m.hit += dt;
  const k = Math.min(1, dt * 8);
  m.move += (clamp01(speed / 1.4) - m.move) * k;
  m.run += (clamp01((speed - 2) / 4) - m.run) * Math.min(1, dt * 5);
  m.phase += ((dt * speed) / (stride * (1 + 0.7 * m.run))) * TAU;
  m.fall = m.fallen > m.fall ? Math.min(m.fallen, m.fall + dt * 2.2) : m.fallen;
  m.lookIn -= dt;
  if (m.lookIn <= 0) {
    m.lookTo = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.6;
    m.lookIn = 1.5 + Math.random() * 4;
  }
  m.look += (m.lookTo * (1 - m.move) - m.look) * Math.min(1, dt * 3);
  for (const b of m.mesh.skeleton.bones) {
    b.rotation.set(0, 0, 0);
    b.position.copy(b.userData.rest);
    b.scale.set(1, 1, 1);
  }
}

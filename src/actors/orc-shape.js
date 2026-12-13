// Body measurements shared by orc models and their fitted equipment.
export const ORC = {
  hips: [0, 0.98, 0],
  spine: [0, 1.2, 0.02],
  chest: [0, 1.48, 0.04],
  neck: [0, 1.9, 0.12],
  head: [0, 1.98, 0.3],
  loin: 0.3,
  shoulder: [0.42, 1.8, 0],
  arm: [0.68, 1.74, 0],
  elbow: [0.8, 1.3, 0.02],
  wrist: [0.85, 0.9, 0.1],
  hip: [0.24, 0.98, 0],
  knee: [0.3, 0.55, 0.07],
  ankle: [0.3, 0.14, -0.02],
};

// The orc's torso as rings: height, depth, side, front and back radius, bone
// (and the bone it blends to, by how much). Gear for the chest follows it.
export const TORSO = [
  [0.86, 0.0, 0.33, 0.25, 0.25, 'hips'],
  [1.0, 0.01, 0.35, 0.27, 0.26, 'hips'],
  [1.15, 0.03, 0.38, 0.3, 0.28, 'spine'],
  [1.32, 0.05, 0.44, 0.33, 0.3, 'spine', 'chest', 0.4],
  [1.5, 0.06, 0.5, 0.37, 0.36, 'chest'],
  [1.66, 0.05, 0.55, 0.37, 0.42, 'chest'],
  [1.8, 0.02, 0.52, 0.32, 0.45, 'chest'],
  [1.92, 0.07, 0.38, 0.25, 0.36, 'chest', 'neck', 0.3],
  [2.0, 0.15, 0.2, 0.15, 0.2, 'neck'],
];

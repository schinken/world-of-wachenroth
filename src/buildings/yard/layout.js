// The parts of the yard, each with its own near and far mesh: a box.
export const PARTS = [
  [1170, 1070, 1300, 1160],
  [1288, 1088, 1372, 1170],
  [1360, 1128, 1515, 1200],
  [1500, 1095, 1640, 1215],
  [1240, 1200, 1480, 1290],
];

// Heaps of sand and gravel on the west yard (DOM: low and wide, 2 to 4 m):
// x, y, radius, height, colour, stretch, turn.
export const HEAPS = [
  [1192, 1086, 9, 5.2, '#d8c088', 1.3, 0.3],
  [1214, 1104, 10, 5.8, '#a8a49c', 1.2, -0.2],
  [1188, 1114, 8, 4.6, '#e0d4b8', 1.1, 0.8],
  [1236, 1092, 8, 4.8, '#c89a68', 1.4, 0.1],
  [1240, 1120, 9, 6.0, '#b8b4ac', 1.2, 0.5],
  [1262, 1100, 7, 4.2, '#d8c088', 1.3, -0.4],
  // 2 m west of the hall and smaller than it was: it lay before its door
  [1264, 1136, 5, 3.2, '#e8e4dc', 1.1, 0.2],
];
// Concrete aprons over the busiest yards: by the long hall, round the
// tower, west of the long hall.
export const APRONS = [
  [
    [1365, 1127],
    [1500, 1145.5],
    [1496, 1182],
    [1361, 1164],
  ],
  [
    [1497, 1146],
    [1545, 1141],
    [1552, 1252],
    [1496, 1254],
  ],
  [
    [1288, 1100],
    [1363, 1110],
    [1361, 1164],
    [1286, 1160],
  ],
];

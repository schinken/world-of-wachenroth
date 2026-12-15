/**
 * The buildings of the works, by a point inside each, and what they are.
 * Kinds: hall, tower, cabin, office, hq, front, open (a roof on posts).
 * Halls: roof fc (fibre cement) or mem (membrane), its tint, roof lights
 * in rows or lanterns on the ridge; spans across, from the surface model.
 */
export const WORKS = [
  {at: [1380.5, 1114.8], kind: 'hall', roof: 'mem', hex: '#f4f4f0', lights: 'lantern', n: 4, sign: [1430, 1090]},
  {at: [1302.5, 1192.5], kind: 'hall', roof: 'fc', hex: '#8e9296', lights: 'rows', spans: 3, wall: '#ece0c6', logo: [1200, 1200]},
  // inside the west hall's outline too: after it, so it finds its own
  {at: [1281.5, 1186.9], kind: 'silohouse'},
  {at: [1337.2, 1190], kind: 'open'},
  {at: [1377.2, 1205], kind: 'hall', roof: 'fc', hex: '#94989a', lights: 'rows', spans: 2, light: [0, 0.24], wall: '#f0e6d0'},
  {at: [1491, 1240], kind: 'tower'},
  {at: [1481.9, 1242.5], kind: 'cabin'},
  {at: [1408.8, 1261.8], kind: 'hall', roof: 'fc', hex: '#8a8e92', lights: 'rows', wall: '#e8dcc2', logo: [1300, 1255]},
  {at: [1466.8, 1275.6], kind: 'hall', roof: 'fc', hex: '#c8c8c4'},
  {at: [1484.5, 1271.3], kind: 'hall', roof: 'mem', hex: '#f2f4f4', lights: 'rows', wall: '#f2eee4'},
  {at: [1550.7, 1212.3], kind: 'hall', roof: 'fc', hex: '#8c9094', lights: 'rows', spans: 2, logo: [1640, 1200], wall: '#efe5d0'},
  {at: [1595.8, 1223.4], kind: 'hall', roof: 'fc', hex: '#868a8e', lights: 'rows', wall: '#e6ddca'},
  {at: [1623, 1206.8], kind: 'hall', roof: 'fc', hex: '#c8cac8'},
  {at: [1614.2, 1210.7], kind: 'open'},
  {at: [1514.6, 1144.5], kind: 'office', sign: 'signDepot', front: [1515, 1165], roof: '#6e7078'},
  {at: [1503.2, 1141.8], kind: 'hall', roof: 'fc', hex: '#a8aaa8'},
  {at: [1531.5, 1130.3], kind: 'hall', roof: 'fc', hex: '#8c8e90'},
  {at: [1525.3, 1130.3], kind: 'open'},
  {at: [1571.2, 1129.2], kind: 'office', sign: 'signWorks', front: [1560, 1160], roof: '#9a6a52'},
  {at: [1608.1, 1173.7], kind: 'hall', roof: 'fc', hex: '#a0a2a0'},
  {at: [1613.3, 1182.6], kind: 'hall', roof: 'fc', hex: '#9a9c9a'},
  {at: [1628.8, 1198.8], kind: 'hall', roof: 'fc', hex: '#9a7a6a'},
  {at: [1637.3, 1184.2], kind: 'hall', roof: 'fc', hex: '#7a7e7a'},
  {at: [1610.2, 1176.5], kind: 'hall', roof: 'fc', hex: '#8a8c8a'},
  {at: [1626.8, 1162.8], kind: 'hall', roof: 'fc', hex: '#8a8c8a'},
  {at: [1619.8, 1138.7], kind: 'hq'},
  {at: [1640, 1158], kind: 'front'},
];

// The head office (LoD2): the main block of five storeys under a hip roof,
// and the low wing at its north-west corner.
export const HQ_MAIN = [
  [1627.9, 1143.6],
  [1628.4, 1144.3],
  [1625.6, 1146.4],
  [1625, 1145.7],
  [1613.5, 1153.6],
  [1604.4, 1141.7],
  [1612.2, 1135.3],
  [1620.4, 1129],
  [1624.6, 1125.8],
  [1634.5, 1138.2],
];

export const HQ_WING = [
  [1612.2, 1135.3],
  [1608.8, 1131],
  [1616.9, 1124.6],
  [1620.4, 1129],
];

// The "Kaspar Röckelein" house: its hip-roofed east block (LoD2) and the
// low wing to the west.
export const FRONT_EAST = [
  [1628.2, 1156],
  [1640.6, 1146.1],
  [1651.2, 1159.6],
  [1646.8, 1169.1],
  [1639.5, 1159.9],
  [1633.1, 1164.9],
  [1626.7, 1157.1],
];

export const FRONT_WEST = [
  [1626.7, 1157.1],
  [1617.6, 1164.3],
  [1610.8, 1155.8],
  [1621.9, 1148],
  [1628.2, 1156],
];

// The batching plant round the tower, higher than the hall it stands in
// (DOM): corners and height above the ground.
export const PLANT = [
  [
    [
      [1459.6, 1208.7],
      [1460.3, 1203.5],
      [1461.1, 1197.8],
      [1481.4, 1200.4],
      [1479.8, 1211.3],
    ].reverse(),
    13.9,
  ],
  [
    [
      [1465.5, 1232.9],
      [1467.2, 1220.8],
      [1486.3, 1223.2],
      [1484.7, 1234.2],
    ].reverse(),
    12.8,
  ],
  [
    [
      [1487, 1217.9],
      [1487.6, 1210.5],
      [1489.5, 1210.7],
      [1490.7, 1223.4],
      [1494.5, 1229.7],
      [1494.7, 1234.3],
      [1486.7, 1234.5],
    ].reverse(),
    13.1,
  ],
];

// The two slim silos by the tower (DOM: 30 and 31 m), and the two cement
// silos that stand out of the roof of the west hall (19 m).
export const SILOS = [
  [1492.6, 1224.2, 1.95, 30],
  [1493.4, 1228.4, 1.95, 31],
];

export const WEST_SILOS = [
  [1275.5, 1184, 2.3, 19.2],
  [1286, 1185.2, 2.3, 19],
];

// Belts: from the hopper up into the tower (DOM: 17.6 m where it enters),
// from the tower over to the precast hall, and the stacker on the heaps.
// Foot and head, each x, y, height; closed galleries or open lattice.
export const BELTS = [
  {a: [1484.4, 1190.5, 1.4], b: [1489.6, 1232.4, 17.6], closed: true},
  {a: [1495.6, 1232, 11.2], b: [1512.6, 1224.4, 9.6], closed: true},
  {a: [1258, 1132, 0.8], b: [1242, 1121, 7.6], closed: false},
];

// Gantry cranes: two runways (a, b) of pillars, their height, and the
// stretch the bridge rides along (from the shadows in the aerial photo).
export const GANTRIES = [
  {
    a: [
      [1296, 1137.5],
      [1361, 1144],
    ],
    b: [
      [1294, 1158],
      [1359, 1164.5],
    ],
    h: 7.5,
  },
  {
    a: [
      [1365, 1150],
      [1500, 1164],
    ],
    b: [
      [1362, 1176],
      [1497, 1190],
    ],
    h: 7.6,
  },
  {
    a: [
      [1540, 1150],
      [1604, 1132],
    ],
    b: [
      [1546, 1171],
      [1610, 1153],
    ],
    h: 7.4,
  },
];

// Both the crane builder and yard placement need the same pillar positions.
export function runwayPillars([[ax, ay], [bx, by]]) {
  const n = Math.round(Math.hypot(bx - ax, by - ay) / 8);
  return Array.from({length: n + 1}, (_, k) => [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
}

// Floodlight masts over the yards.
export const MASTS = [
  [1432, 1166],
  [1330, 1135],
  [1574, 1166],
  [1508, 1196],
  [1300, 1240],
];

// The fence along the fields, west and south.
export const FENCE = [
  [1182, 1132],
  [1230, 1155],
  [1250, 1178],
  [1268, 1212],
  [1286, 1266],
  [1356, 1272],
  [1450, 1282],
  [1478, 1284],
];

export const BUNKER = {x: 1462, y: 1166, w: 6.4, d: 7, n: 4, colors: ['#e0c080', '#a8a49c', '#ece8e0', '#c89060']};

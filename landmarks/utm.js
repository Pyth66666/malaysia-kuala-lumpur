// Universiti Teknologi Malaysia, Kuala Lumpur campus: which plain blocks it replaces, the walls you cannot walk through, and when each part is built.
import { OSM, MAP } from './utm_data.js';
import { fit, at, night } from './utm_kit.js';
import { razak, gate, halls, inn, school, solar, mosque, mjiit } from './utm_south.js';
import { library, centre, college, blocks, works, residensi, grounds } from './utm_north.js';
import { NEAR, NEAR_TALL, semarak, jupem, felda, mindef, pulapol } from './utm_near.js';

// what the models cover: outline, height of the solid, or 0 for an open roof one can walk under
const TALL = { R: 60, T1: 18, T2: 18, T3: 18, S1: 14, S2: 14, S3: 14, S4: 9, S5: 9, R1: 4, MJIIT: 40, MQHALL: 12, U: 8, HUT: 3, U2: 3, X1: 5, X2: 5,
  PA6: 18, PA: 15, PA1: 10, PA2: 8, PA3: 9, PA4: 5, PA5: 8, PA7: 5, PA8: 4, GS1: 4, GS2: 4, GUARD2: 4, TNB: 4, SERV: 4, J1: 9, J2: 9, J3: 9, J4: 9, A: 9, B: 9, C: 9, C3: 9, AB1: 4, AB2: 4, AB3: 4, AB4: 4, BC1: 4, BC2: 4, BC3: 4, BC4: 4, DK3: 6, DK4: 6, DK5: 6, DK1: 9, DK6: 8,
  F: 15, V: 15, H: 15, N: 15, P: 15, H1: 4, H2: 4, H3: 11, H4: 8, Q: 8, K: 8, CW: 5, CW2: 5, CW1: 4, V1: 9, V2: 4, P1: 9, P2: 7, P3: 7, F1: 6, F2: 7, F3: 7, G1: 4, G3: 8, G4: 4, HUT2: 4, L: 8, M: 9, M1: 8, M2: 8, M3: 5, M4: 4, M5: 4, M6: 4, M6N: 4, L1: 4, RES: 23 };
// the land of the campus, just inside the three roads round it: every plain block on it goes
export const CAMPUS = [[735, -1590], [800, -1690], [862, -1778], [880, -1795], [908, -1830], [935, -1868], [957, -1908], [966, -1924], [995, -1942], [1053, -1948], [1096, -1954], [1160, -1936], [1222, -1905], [1290, -1864], [1312, -1850], [1285, -1781], [1266, -1732], [1240, -1668], [1220, -1622], [1202, -1580], [1185, -1550], [1172, -1532], [1135, -1505], [1083, -1475], [1050, -1458], [998, -1440], [966, -1432], [920, -1441], [895, -1453], [837, -1500], [784, -1540], [752, -1562]];
const P = k => OSM[k] ?? MAP[k];
export const UTM_ZONES = [{ poly: CAMPUS, minY: -99 }, ...Object.keys(OSM).map(k => ({ poly: P(k), minY: -99 })), ...Object.values(NEAR).map(q => ({ poly: q, minY: -99 })), { poly: [[935, -1385], [966, -1385], [966, -1335], [935, -1335]], minY: -99 }];
// an outline becomes strips, turned with its long side: boxes that stop the walker
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < (R[j][0] - R[i][0]) * (z - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
function strips(R, h, s = 2){ const O = fit(R), out = [], n = Math.max(1, Math.round(O.w / s)), m = Math.max(1, Math.round(O.d / 1)); let run = null; const flush = () => { if (!run) return; const [i0, i1, a, b] = run, u = (i0 + i1 + 1) / 2 * O.w / n - O.w / 2, [x, z] = at(O, u, (a + b) / 2); out.push({ x, z, w: (i1 - i0 + 1) * O.w / n, d: b - a, ry: -O.a, h }); run = null; };
  for (let i = 0; i < n; i++){ const u = (i + .5) * O.w / n - O.w / 2; let a = null, b = null; for (let j = 0; j < m; j++){ const v = (j + .5) * O.d / m - O.d / 2; if (inside(R, ...at(O, u, v))){ a ??= v - O.d / m / 2; b = v + O.d / m / 2; } } if (a === null){ flush(); continue; } if (run && Math.abs(run[2] - a) < .8 && Math.abs(run[3] - b) < .8) run[1] = i; else { flush(); run = [i, i, a, b]; } } flush(); return out; }
export const UTM_SOLIDS = Object.entries(TALL).flatMap(([k, h]) => strips(P(k), h)).concat(Object.entries(NEAR_TALL).flatMap(([k, h]) => strips(NEAR[k], h)), [{ x: 553, z: -1316, w: 46, d: 26, ry: -2.22, h: 150 }, { x: 622, z: -1300, w: 48, d: 40, ry: -2.5, h: 28 }]);
// no scattered trees on the campus: its own stand where the pictures show them
export const UTM_CLEAR = (() => { const o = []; for (let x = 740; x < 1310; x += 14) for (let z = -1950; z < -1430; z += 14) if (inside(CAMPUS, x, z)) o.push([x, z, 11]); return o.concat([[958, -1352, 17], [990, -1346, 40], [600, -1300, 34], [553, -1316, 30], [740, -1420, 30]]); })();
const line = (x, z, u, v, n, k, s = 1) => Array.from({ length: n }, (_, i) => [x + (u - x) * i / Math.max(1, n - 1) + (i * 7 % 3 - 1) * .6, z + (v - z) * i / Math.max(1, n - 1) + (i * 5 % 3 - 1) * .6, k, s * (.9 + (i * 37 % 10) * .025)]);
export const UTM_TREES = [
  ...line(898, -1893, 835, -1807, 8, 'rain', 1.15), ...line(819, -1791, 741, -1685, 9, 'rain', 1.2), ...line(725, -1650, 640, -1535, 9, 'rain', 1.3),      // inside the police wall
  ...line(806, -1686, 858, -1752, 7, 'rain', .8), ...line(886, -1813, 950, -1900, 7, 'rain', .95), ...line(975, -1925, 1046, -1940, 6, 'rain', 1), ...line(1064, -1942, 1150, -1932, 6, 'rain', .95), ...line(1200, -1909, 1292, -1856, 8, 'rain', 1.1), ...line(1300, -1842, 1282, -1792, 4, 'rain', 1.05), ...line(1270, -1752, 1252, -1712, 4, 'rain', 1), ...line(1236, -1676, 1230, -1658, 2, 'rain', .9),      // along the fences
  ...line(1198, -1586, 1150, -1520, 6, 'palm', .9), ...line(1076, -1480, 1004, -1448, 6, 'rain', .8), ...line(960, -1440, 922, -1448, 3, 'rain', .8), ...line(882, -1474, 790, -1548, 8, 'palm', .95),
  [768, -1640, 'rain', 1], [776, -1622, 'rain', .9], [758, -1610, 'rain', .95], [838, -1690, 'rain', .7], [905, -1655, 'rain', .75], [914, -1664, 'rain', .7], [923, -1650, 'rain', .75], [900, -1672, 'rain', .7],      // the gate garden and the lawn behind Menara Razak
  ...line(849, -1651, 857, -1641, 3, 'palm', .8), ...line(864, -1630.5, 866, -1623, 2, 'palm', .75), ...line(926, -1650, 927, -1560, 7, 'palm', .85), ...line(947, -1668, 947, -1590, 8, 'palm', .85),
  [934, -1795, 'rain', .95], [945, -1817, 'rain', .9], [968, -1812, 'rain', .95], [972, -1796, 'rain', .85], [956, -1790, 'rain', .85],      // Dataran Ilmu
  ...line(1020, -1802, 1036, -1808, 2, 'palm', .8), ...line(1058, -1812, 1078, -1808, 3, 'palm', .85), ...line(1028, -1840, 1044, -1846, 3, 'palm', .85), ...line(1060, -1842, 1086, -1843, 3, 'rain', .6), ...line(1098, -1784, 1124, -1778, 4, 'rain', .6), [1096, -1808, 'palm', .8],      // between the old rows
  ...line(1128, -1734, 1150, -1737, 1, 'rain', .5), [1160, -1776, 'rain', .7], [1158, -1752, 'rain', .7], [1198, -1822, 'rain', .7], [1204, -1830, 'rain', .7], [1242, -1808, 'rain', .8], [1248, -1818, 'rain', .8], [1196, -1690, 'rain', .7], [1188, -1700, 'rain', .7], [1210, -1697, 'palm', .8], [1040, -1703, 'rain', .7],
  ...line(1052, -1715.5, 1150, -1712.5, 9, 'palm', .7), ...line(1162, -1700, 1164, -1655, 6, 'rain', .7), ...line(1054, -1596, 1054, -1640, 5, 'rain', .65), [1020, -1478, 'rain', .75], [1034, -1492, 'rain', .7], [1010, -1455, 'rain', .7], [992, -1452, 'rain', .7], [1022, -1510, 'palm', .8],
];
// builder, where it stands, how near one must be
const PARTS = [[razak, 885, -1645, 9000], [gate, 808, -1672, 2400], [halls, 880, -1590, 3200], [inn, 784, -1597, 3000], [school, 839, -1519, 2400], [solar, 915, -1515, 2600], [mosque, 972, -1496, 5200], [mjiit, 1007, -1610, 6000],
  [library, 972, -1848, 3600], [centre, 960, -1760, 3000], [college, 1055, -1820, 2800], [blocks, 1120, -1800, 3000], [works, 1170, -1850, 3000], [residensi, 1126, -1577, 9000], [grounds, 1090, -1690, 2400],
  [semarak, 590, -1310, 12000], [jupem, 700, -1415, 6000], [felda, 920, -1330, 4000], [mindef, 1480, -1940, 9000], [pulapol, 790, -1720, 2200]];
const groups = [];
export const utmLater = groundAt => PARTS.map(([f, x, z, reach]) => ({ x, z, reach, make: function* (){ const r = f(groundAt), g = r.next ? yield* r : r; groups.push(g); return { groups: [g], setNight: night }; } }));
export const utmUpdate = (t, p) => { for (const g of groups){ const [x, z, r] = g.userData.at; g.visible = Math.hypot(p.x - x, p.z - z) < r; } };
export const utmNight = night;      // the sky changes after the models are up

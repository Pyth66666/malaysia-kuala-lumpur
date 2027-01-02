// Universiti Teknologi Malaysia, Kuala Lumpur campus: which plain blocks it replaces, the walls you cannot walk through, and when each part is built.
import { OSM, MAP } from './utm_data.js';
import { fit, at, ring, night } from './utm_kit.js';
import { razak, gate, halls, inn, school, solar, mosque, mjiit } from './utm_south.js';

// what the models cover: outline, height of the solid, or 0 for an open roof one can walk under
const TALL = { R: 60, T1: 18, T2: 18, T3: 18, S1: 14, S2: 14, S3: 14, S4: 9, S5: 9, R1: 4, MJIIT: 40, MQHALL: 12, U: 8, HUT: 3, U2: 3, X1: 5, X2: 5 };
const OPEN = ['CANOPY', 'MOSQUE'];
const P = k => OSM[k] ?? MAP[k];
export const UTM_ZONES = [...Object.keys(TALL), ...OPEN].filter(k => OSM[k]).map(k => ({ poly: P(k), minY: -99 }));
// an outline becomes strips, turned with its long side: boxes that stop the walker
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > z) !== (R[j][1] > z) && x < (R[j][0] - R[i][0]) * (z - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) c = !c; return c; };
function strips(R, h, s = 2){ const O = fit(R), out = [], n = Math.max(1, Math.round(O.w / s)), m = Math.max(1, Math.round(O.d / 1)); let run = null; const flush = () => { if (!run) return; const [i0, i1, a, b] = run, u = (i0 + i1 + 1) / 2 * O.w / n - O.w / 2, [x, z] = at(O, u, (a + b) / 2); out.push({ x, z, w: (i1 - i0 + 1) * O.w / n, d: b - a, ry: -O.a, h }); run = null; };
  for (let i = 0; i < n; i++){ const u = (i + .5) * O.w / n - O.w / 2; let a = null, b = null; for (let j = 0; j < m; j++){ const v = (j + .5) * O.d / m - O.d / 2; if (inside(R, ...at(O, u, v))){ a ??= v - O.d / m / 2; b = v + O.d / m / 2; } } if (a === null){ flush(); continue; } if (run && Math.abs(run[2] - a) < .8 && Math.abs(run[3] - b) < .8) run[1] = i; else { flush(); run = [i, i, a, b]; } } flush(); return out; }
export const UTM_SOLIDS = Object.entries(TALL).flatMap(([k, h]) => strips(P(k), h));
export const UTM_CLEAR = [...Object.keys(TALL), 'SOLAR1', 'SOLAR2', 'SOLAR3'].map(k => { const O = fit(P(k)); return [O.x, O.z, Math.hypot(O.w, O.d) / 2 + 2]; }).concat([[864, -1630, 24], [975, -1493, 40], [958, -1627, 44]]);
// builder, where it stands, how near one must be
const PARTS = [[razak, 885, -1645, 9000], [gate, 808, -1672, 2400], [halls, 880, -1590, 3200], [inn, 784, -1597, 3000], [school, 839, -1519, 2400], [solar, 915, -1515, 2600], [mosque, 972, -1496, 5200], [mjiit, 1007, -1610, 6000]];
const groups = [];
export const utmLater = groundAt => PARTS.map(([f, x, z, reach]) => ({ x, z, reach, make: function* (){ const r = f(groundAt), g = r.next ? yield* r : r; groups.push(g); return { groups: [g], setNight: night }; } }));
export const utmUpdate = (t, p) => { for (const g of groups){ const [x, z, r] = g.userData.at; g.visible = Math.hypot(p.x - x, p.z - z) < r; } };
void ring;

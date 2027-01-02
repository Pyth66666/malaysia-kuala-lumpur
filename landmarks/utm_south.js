// UTM Kuala Lumpur, the south of the campus: Menara Razak, the halls, Scholar's Inn, the main gate, the business school, the mosque and MJIIT.
// What each picture of the real place showed is in graphics/anime/rujukan-utm-kl.md.
import * as THREE from 'three';
import { OSM, MAP } from './utm_data.js';
import { Yard, LITE, right, wider, fit, at, part, ring, disc } from './utm_kit.js';
import { dome, wall as archWall } from './arch.js';
const { sin, cos, PI, hypot, atan2 } = Math;

// a roof sheet whose height changes over the plan: yf(x, z); pale above, darker below
function sail(Y, P, yf, t, top = '#dfe3e4', under = '#9aa1a6', rim = top){
  P = right(P); const V = P.map(([x, z]) => new THREE.Vector2(x, z)); for (const q of THREE.ShapeUtils.triangulateShape(V, [])){ const u = q.map(i => [P[i][0] / 3, P[i][1] / 3]); Y.tri('seam', ...q.map(i => [P[i][0], Y.y + yf(...P[i]) + t, P[i][1]]), ...u, [0, 1, 0], top); Y.tri('white', ...q.map(i => [P[i][0], Y.y + yf(...P[i]), P[i][1]]), ...u, [0, -1, 0], under); }
  P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length], a = Y.y + yf(x, z), b = Y.y + yf(u, v); Y.bag('white').quad([x, a, z], [u, b, v], [u, b + t, v], [x, a + t, z], [[0, 0], [1, 0], [1, .1], [0, .1]], [-(v - z), 0, u - x], new THREE.Color(rim).toArray()); });
}
// a low wall with piers and a white railing
export function fence(Y, P, { h = 1.5, pier = 3.2, stone = '#b9ab92', rail = '#f2f2ee', base = .5 } = {}){ for (let i = 0; i + 1 < P.length; i++){ const [x, z] = P[i], [u, v] = P[i + 1], L = hypot(u - x, v - z), n = Math.max(1, Math.round(L / pier)), ry = -atan2(v - z, u - x), g = (a, b) => Y.groundAt(a, b) - Y.y; for (let j = 0; j < n; j++){ const t = (j + .5) / n, a = x + (u - x) * t, b = z + (v - z) * t, y = g(a, b), px = x + (u - x) * j / n, pz = z + (v - z) * j / n; if (base) Y.k.box(a, y - .3, b, L / n, base + .3, .24, stone, ry); Y.k.box(px, g(px, pz) - .3, pz, .42, h + .45, .42, stone, ry); Y.m.box(a, y + h - .1, b, L / n, .07, .07, rail, ry); Y.m.box(a, y + base + .12, b, L / n, .05, .05, rail, ry); if (!LITE) for (let k = 1; k < 9; k++){ const s = (j + k / 9) / n; Y.m.box(x + (u - x) * s, y + base + .1, z + (v - z) * s, .035, h - base - .15, .035, rail, ry); } } } }

// ---- Menara Razak: a leaf of 17 storeys, its point at the gate
export function* razak(groundAt){
  const Y = new Yard('Menara Razak', 885, -1645, groundAt, 9000), P = right(OSM.R), F = 3.42, B0 = 8, B1 = B0 + 14 * F; Y.stand(P);
  const T = [860.9, -1676.3], E = [915.9, -1633.3], S = [913.3, -1611.6], L = hypot(E[0] - T[0], E[1] - T[1]), ux = (E[0] - T[0]) / L, uz = (E[1] - T[1]) / L, NE = [uz, -ux], N = s => [T[0] + ux * s, T[1] + uz * s], along = (x, z) => (x - T[0]) * ux + (z - T[1]) * uz;
  // the long straight back (north-east): a red zone by the point, then white with small windows and one strip of glass
  const back = [[0, 3, 'red'], [3, 10.5, 'redslot'], [10.5, 13, 'red'], [13, 41.5, 'rzback'], [41.5, 45, 'rzglass'], [45, L, 'rzback']]; for (const [a, b, s] of back) Y.wall(s, ...N(b), ...N(a), B0, B1);
  Y.wall('rzgrid', ...S, ...E, B0, B1);
  // the curved front (south-west): blue glass with sun-shades for the first part, then the white grid
  const C = [...OSM.R].reverse(); P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length], m = along((x + u) / 2, (z + v) / 2), ne = hypot(x - E[0], z - E[1]) < .3 || hypot(u - E[0], v - E[1]) < .3; if (ne) return; const k = m < 2 ? 'red' : m < 37 ? 'rzglass' : 'rzgrid'; Y.wall(k, x, z, u, v, B0, B1, { bays: k !== 'rzglass' }); });
  yield;
  // ground floors: stone panels; under the point it stands open on white columns
  const low = right([N(11), E, S, [893.9, -1626.8], [888.4, -1631.1], [878.4, -1639.4], [874, -1643.6], [869.9, -1648], [867.3, -1651.5]]); Y.walls('stone', low, Y.low, B0); Y.flat('white', P, B0, '#e9e4d8', true); Y.ledge(P, B0 - .5, .9, .35, '#f4f1e8');
  for (const [x, z] of [[860.4, -1672.5], [863.6, -1669.2], [862.8, -1663.2], [866.6, -1666.2], [866.2, -1657.4]]) Y.rod([x, Y.y * 0 + Y.low, z], [x - .9, B0, z - .5], .55, '#f6f5f0', Y.k, 12);
  for (let i = 0; i < 2; i++) Y.ledge(low, 3.9 + i * .01, .35, .2, '#c62a3b');
  // the red blade that runs up the point and stands over the roof
  { const a = atan2(uz, ux), q = (s, w, y, h, d, c) => Y.k.box(T[0] + ux * s - NE[0] * 1.1, y, T[1] + uz * s - NE[1] * 1.1, w, h, d, c, -a); q(-1.6, 3.4, B0 - 3, B1 - B0 + 10.4, 1.3, '#b3182c'); q(-3.35, .22, B0 - 3, B1 - B0 + 10.4, 1.6, '#d8d4cf'); }
  for (let i = 1; i < 14; i++) Y.ledge(P, B0 + i * F - .1, .2, .06, '#dfe3e2');
  // open top floor and the thin curved roof on red posts
  const yr = (x, z) => B1 + 8.3 - along(x, z) / L * 4.3, W = wider(P, 2.1); Y.top(P, B1, { h: 1.1, rim: '#f1f1ec' }); const inn = wider(P, -2.6); Y.walls('white', inn, B1, B1 + 3.3); Y.flat('deck', inn, B1 + 3.3);
  wider(P, -.5).forEach(([x, z], i) => { if (i % 2 === 0 || along(x, z) > 20) Y.rod([x, B1, z], [x, yr(x, z), z], .2, '#b3182c'); }); for (let s = 8; s < L; s += 7.5){ const [x, z] = N(s); Y.rod([x - NE[0] * .6, B1, z - NE[1] * .6], [x - NE[0] * .6, yr(x, z), z - NE[1] * .6], .2, '#b3182c'); } sail(Y, W, yr, .55, '#e4e7e7', '#aeb4b6', '#f4f5f4');
  { const p = part({ x: 892, z: -1639, a: atan2(uz, ux) }, -9, 9, -3.5, 3.5), h = ring({ ...p }); Y.walls('white', h, B1 + 3, B1 + 7.4); Y.flat('deck', h, B1 + 7.4); }
  // names: white panels near the top, one to each side of the point
  { const [x, z] = N(6.8); Y.k.box(x + NE[0] * .1, B1 - 5.6, z + NE[1] * .1, 9.2, 4.6, .4, '#f7f6f2', -atan2(uz, ux)); Y.sign('UTM', x + NE[0] * .32, B1 - 3.3, z + NE[1] * .32, ...NE, 8.4, 3.6, { night: 1.3, sub: 'UNIVERSITI TEKNOLOGI MALAYSIA' }); const n = [-.83, .55]; Y.k.box(859.2, B1 - 5.6, -1664.6, 9, 4.6, .4, '#f7f6f2', -atan2(.83, .55)); Y.sign('UTM', 859.2 + n[0] * .25, B1 - 3.3, -1664.6 + n[1] * .25, ...n, 8.2, 3.6, { night: 1.3, sub: 'MENARA RAZAK' }); }
  yield;
  // entrance: a dark flat wing, hung from a white mast
  { const O = { x: 871.5, z: -1634.5, a: atan2(.77, -.64) }; Y.slab(ring(part(O, -9, 7, -6.5, 6.5)), 5.1, .55, '#3b4047'); Y.slab(ring(part(O, -9.3, 7.3, -6.8, 6.8)), 5.6, .14, '#cfd4d6'); for (const [u, v] of [[5, -5], [5, 5]]){ const [x, z] = at(O, u, v); Y.m.cyl(x, Y.low, z, .28, 5.3 - Y.low, '#f4f4f0', .28, 10); } const [mx, mz] = at(O, 9.5, 0); Y.m.cyl(mx, Y.low, mz, .26, 15.5, '#f6f6f2', .12, 10); for (const [u, v] of [[-4, -5], [-4, 5], [5, -5], [5, 5]]){ const [x, z] = at(O, u, v); Y.rod([mx, 14, mz], [x, 5.7, z], .05, '#dfe2e2'); } }
  for (let i = 0; i < 5; i++){ const x = 845 + i * 2.1, z = -1659 + i * 2.6, y = Y.groundAt(x, z) - Y.y; Y.m.cyl(x, y, z, .07, 10, '#f2f2ee', .04, 6); Y.m.box(x + .9, y + 8.5, z, 1.7, 1.05, .03, ['#c8102e', '#8a1230', '#f2c230', '#1d4f91', '#f6f6f2'][i], -.3); }
  // forecourt: stars in terrazzo, the turning loop with its round garden, a pool, the stone with the names, orange letters
  Y.carpet('terrazzo', [[866, -1657], [874, -1644], [884, -1634], [893, -1627], [888, -1620], [879.5, -1629], [872, -1640.5], [863.5, -1648], [858, -1653]]); Y.carpet('brick', [[846, -1664], [855, -1655], [859, -1650], [856, -1645], [846, -1653], [838, -1660]]);
  { const [x, z] = MAP.ROUND[0], c = [864.5, -1626.8], y = Y.groundAt(...c) - Y.y; Y.k.cyl(c[0], y - .3, c[1], 6.1, .62, '#e9e6dc', 6.1, 28); Y.carpet('lawn', disc(...c, 5.7), { lift: .34 }); for (let i = 0; i < 22; i++){ const a = i / 22 * PI * 2; if (i % 2) Y.k.box(c[0] + cos(a) * 6.1, y, c[1] + sin(a) * 6.1, 1.3, .36, .34, '#2b2c30', PI / 2 - a); } for (let i = 0; i < 9; i++){ const a = i * 2.4, r = 1.2 + (i % 4); Y.bush(c[0] + cos(a) * r, c[1] + sin(a) * r, .6 + (i % 3) * .15, i % 3 ? '#4f8f3e' : '#8a3f7c', .25); } }
  Y.carpet('slabs', [[846, -1676], [856, -1680], [862, -1679], [866, -1672], [858, -1662], [851, -1662], [846, -1668]], { lift: .05 }); { const y = Y.groundAt(852, -1672) - Y.y, O = { x: 851.5, z: -1671.5, w: 9, d: 5, a: .9 }; Y.slab(ring(O, .4), y - .2, .7, '#d9cbb0', Y.k); Y.slab(ring(O), y + .5, .06, '#4fb3c4'); }
  { const x = 846.5, z = -1663.8, y = Y.groundAt(x, z) - Y.y; Y.k.box(x, y - .2, z, 4.6, 2.5, .5, '#8c2436', .9); Y.k.box(x, y + .1, z, 4.1, 2, .62, '#e9dcc0', .9); const n = [-.78, -.62]; Y.sign('MENARA RAZAK', x + n[0] * .32, y + 1.2, z + n[1] * .32, ...n, 3.8, 1.3, { col: '#4a2b22', sub: "SCHOLAR'S INN  ·  DEWAN AZMAN HASHIM", night: .3 }); }
  { const x = 856, z = -1651.5, y = Y.groundAt(x, z) - Y.y, n = [-.75, .66]; Y.sign('#IamUTM', x, y + .95, z, ...n, 6.6, 1.7, { col: '#f08a1c' }); const b = Y.extra[Y.extra.length - 1].clone(); b.rotation.y += PI; b.position.x -= n[0] * .1; b.position.z -= n[1] * .1; Y.extra.push(b); }
  for (const [x, z] of [[842, -1668], [858, -1611], [875, -1613], [833, -1648], [852, -1690]]) Y.lamp(x, z, 4.2, true);
  return Y.done();
}

// ---- the main gate: two unequal wings of pale metal over a guard house
export function gate(groundAt){
  const Y = new Yard('Main gate', 808, -1672, groundAt, 2400), O = fit(OSM.CANOPY), G = right(OSM.R1); Y.stand(G); const H = fit(OSM.R1);
  Y.walls('plaster', G, Y.low, 3.2); Y.ledge(G, 0, .8, .12, '#8c2436'); Y.ledge(G, 3, .5, .3, '#b3182c'); Y.turn(H); for (const g of [-1, 1]){ Y.m.box(0, 1, g * (H.d / 2 + .05), H.w * .62, 1.5, .12, '#4d8ea4'); Y.m.box(0, .95, g * (H.d / 2 + .1), H.w * .66, .1, .2, '#f4f2ea'); } Y.home();
  // wings: low in the middle, rising to both ends; the far one is longer
  const e = O.d / 2, W = [[-17.5, 9.2], [0, 4.5], [14.5, 7.6]]; for (let i = 0; i < 2; i++){ const [a, ya] = W[i], [b, yb] = W[i + 1], f = (v, k) => v * (k ? .62 : 1), A = [[a, -f(e, i === 0), ya], [b, -f(e, i === 1), yb], [b, f(e, i === 1), yb], [a, f(e, i === 0), ya]], up = q => [q[0], q[1], q[2] + .75]; Y.slope('seam', O, up(A[0]), up(A[1]), up(A[2]), up(A[3]), '#d5dadb');
    const c = A.map(q => { const [x, z] = at(O, q[0], q[1]); return [x, Y.y + q[2], z]; }); Y.bag('dark').quad(c[0], c[1], c[2], c[3], [[0, 0], [3, 0], [3, 2], [0, 2]], [0, -1, 0], [1, 1, 1]); for (const [p, q] of [[0, 1], [2, 3], i ? [1, 2] : [3, 0]]){ const mx = (c[p][0] + c[q][0]) / 2 - O.x, mz = (c[p][2] + c[q][2]) / 2 - O.z; Y.bag('seam').quad(c[p], c[q], [c[q][0], c[q][1] + .75, c[q][2]], [c[p][0], c[p][1] + .75, c[p][2]], [[0, 0], [3, 0], [3, .2], [0, .2]], [mx, 0, mz], [.93, .95, .96]); } }
  for (const [u, h] of [[-9, 6.7], [9, 6.2]]) for (const v of [-3.2, 3.2]){ const [x, z] = at(O, u, v); Y.m.cyl(x, Y.low, z, .22, h - Y.low, '#8c9297', .22, 10); }
  // the red frame with the name over the roof, facing the road
  { const n = [sin(O.a), -cos(O.a)], k = n[0] > 0 ? -1 : 1, N = [n[0] * k, n[1] * k]; Y.turn(O); for (const u of [-2.6, 2.6]) Y.k.box(u, 3.5, 0, .45, 6.5, .5, '#b3182c'); Y.k.box(0, 9.6, 0, 5.65, .45, .5, '#b3182c'); Y.k.box(0, 6.4, 0, 4.8, 3.1, .3, '#f7f6f2'); Y.home(); for (const s of [1, -1]) Y.sign('UTM', O.x + N[0] * .18 * s, 7.95, O.z + N[1] * .18 * s, N[0] * s, N[1] * s, 4.5, 2.5, { sub: 'KUALA LUMPUR', night: 1.2 }); }
  const g = (x, z) => Y.groundAt(x, z) - Y.y; for (const [x, z, r] of [[801.5, -1681, -.62], [809, -1660.5, -.62]]){ const y = g(x, z); Y.k.box(x, y - .2, z, .5, 1.3, .5, '#f0c419'); for (let i = 0; i < 7; i++) Y.m.box(x + cos(-r) * (.5 + i * .55), y + .95, z + sin(-r) * (.5 + i * .55), .55, .12, .1, i % 2 ? '#f5f5f2' : '#d4202c', r); }
  fence(Y, [[800.5, -1700], [794.5, -1692]]); fence(Y, [[783.5, -1677], [777, -1668.5], [758, -1643]], { h: 1.6 }); for (const [x, z] of [[792, -1689], [786, -1680]]) Y.lamp(x, z, 4.6, true);
  for (let i = 0; i < 9; i++) Y.bush(776 - i * 2.1, -1664 + i * 2.9, .55, '#7d4a86');
  { const a = [772, -1658], y = g(...a), n = [-.8, .6]; Y.k.box(a[0], y - .3, a[1], 9, 2.1, .5, '#b7a98f', atan2(-.8, -.6) + PI / 2 - .0); Y.sign('UTM', a[0] - .8 * .5, y + 1.05, a[1] - .6 * -.5, -.8, .6, 7.6, 1.5, { sub: 'KAMPUS KUALA LUMPUR', night: .6 }); void n; }
  return Y.done();
}

// ---- the halls: a fan of rolled grey roofs edged in red, and Dewan Azman Hashim
export function halls(groundAt){
  const Y = new Yard('Dewan Azman Hashim', 880, -1590, groundAt, 3200), A = [OSM.S1, OSM.S2, OSM.S3]; Y.stand([...OSM.S1, ...OSM.S2, ...OSM.S3]);
  for (const P of [OSM.S4, OSM.S5]){ Y.walls('plaster', P, Y.low, 8.2); Y.top(P, 8.2, { rim: '#b3182c', h: .7 }); }
  A.forEach((P, i) => { const O = fit(P), h = [11, 10, 10.5][i], r = [5.2, 4, 4.4][i]; Y.walls((k, L) => L > 25 ? 'stone' : 'plaster', P, Y.low, 4.4); Y.walls('plaster', P, 4.4, h); Y.ledge(P, 4.3, .4, .25, '#f3ead6'); Y.ledge(P, h - .5, .5, .35, '#b3182c');
    Y.barrel('seam', O, h, r, { eave: 2.2, over: 2.4, col: '#d3d8d9', end: 'plaster' }); const a = O.w / 2 + 2.5, d = O.d / 2 + 2.3, R = (d * d + r * r) / (2 * r), f = Math.asin(Math.min(1, d / R)), n = LITE ? 8 : 14; for (const g of [-1, 1]) for (let j = 0; j < n; j++){ const p = t => { const q = -f + 2 * f * t / n, [x, z] = at(O, g * a, R * sin(q)); return [x, h + r - R + R * cos(q) + .05, z]; }; Y.rod(p(j), p(j + 1), .42, '#b3182c'); }
    // lattice columns outside, under the eaves
    for (const g of [-1, 1]) for (let u = -O.w / 2 + 3; u < O.w / 2; u += 7){ const [x, z] = at(O, u, g * (O.d / 2 + 1.5)), [x2, z2] = at(O, u + 1, g * (O.d / 2 + 1.5)), c = '#7d83a6'; if (A.some((Q, j) => j !== i && (q => { const e = fit(q), s = x - e.x, t = z - e.z; return Math.abs(s * cos(e.a) + t * sin(e.a)) < e.w / 2 + 1 && Math.abs(-s * sin(e.a) + t * cos(e.a)) < e.d / 2 + 1; })(Q))) continue; for (const [p, q] of [[x, z], [x2, z2]]) Y.m.cyl(p, Y.low, q, .11, h - Y.low, c, .11, 6); for (let y = .6; y < h - 1; y += 1.5) Y.rod([x, y, z], [x2, y + 1.4, z2], .05, c); }
    if (i === 1) { const q = []; for (const g of [-1]) q.push(part(O, -O.w / 2 + 3, O.w / 2 - 4, -O.d / 4 + 0, O.d / 4)); } });
  // the entrance side, towards the turning loop
  { const x = 872.5, z = -1604.6, n = [-.42, -.91], O = { x, z, a: atan2(.42, -.91) + PI }; Y.sign('DEWAN AZMAN HASHIM', 873.2, 7.4, -1602.4, .386, -.922, 15, 1.7, { col: '#8a1230', night: 1.2 }); void n; void O; }
  { const O = { x: 871, z: -1606.5, a: .4 }; Y.slab(ring(part(O, -9, 9, -4.5, 3.5)), 4.1, .4, '#8f959b'); for (const u of [-8, 0, 8]){ const [p, q] = at(O, u, -3.8); Y.m.cyl(p, Y.low, q, .2, 4.2 - Y.low, '#f2f2ee', .2, 10); } for (const u of [-5, 0, 5]){ const [p, q] = at(O, u, 2.3); Y.k.box(p, 0, q, 2.6, 2.8, .3, '#7a1626', -O.a); } }
  return Y.done();
}

// ---- Scholar's Inn: a curved slab of five storeys
export function inn(groundAt){
  const Y = new Yard("Scholar's Inn", 784, -1597, groundAt, 3000), Q = [OSM.T1, OSM.T2, OSM.T3], F = 3.4, H = 4 + 4 * F; Y.stand(Q.flat());
  for (const P of Q){ Y.walls('plaster', P, Y.low, 4, { col: '#c98d83' }); Y.walls((i, L) => L > 9 ? 'inn' : 'cream', P, 4, H); Y.ledge(P, 3.8, .4, .3, '#8c1f2b'); Y.top(P, H, { h: .8, rim: '#f1e4c8' }); Y.ledge(P, H - .2, .3, .5, '#8c1f2b'); }
  for (const P of Q){ const O = fit(P), W = part(O, -O.w / 2 - 1.2, O.w / 2 + 1.2, -O.d / 2 - 2.4, O.d / 2 + 2.4), c = O.d / 2 + 2.4; Y.barrel('seam', W, H + 2.3, 1.7, { eave: 0, over: 0, col: '#c9ced0', end: null, n: 6 }); Y.turn(O); Y.m.box(0, H + 2.15, -c, O.w + 2.4, .28, .3, '#8f969a'); Y.m.box(0, H + 2.15, c, O.w + 2.4, .28, .3, '#8f969a'); Y.home(); for (let u = -O.w / 2 + 2; u < O.w / 2; u += 4.2) for (const g of [-1, 1]){ const [x, z] = at(O, u, g * (O.d / 2 - .2)), [x1, z1] = at(O, u, g * (c - .3)); Y.rod([x, H + .2, z], [x1, H + 2.3, z1], .1, '#8c1f2b'); } }
  { const P = [[792, -1612], [806, -1613.5], [806, -1619], [799, -1621.5], [791, -1619]]; Y.slab(P, 4, .45, '#9aa1a6'); for (const [x, z] of [[793, -1618], [799, -1620], [805, -1618]]) Y.m.cyl(x, Y.low, z, .2, 4.1 - Y.low, '#f3f3ef', .2, 10); Y.sign("SCHOLAR'S INN", 799.6, 5.2, -1620.6, .12, -.99, 9, 1.3, { col: '#8a1230', night: 1.2 }); }
  Y.sign("SCHOLAR'S INN", 777, H + 1.2, -1609, -.35, -.93, 12, 1.6, { col: '#8c1f2b', night: 1.2 });
  return Y.done();
}

// ---- the business school (block U): pale mint, tiled hips, two courts
export function school(groundAt){
  const Y = new Yard('Block U', 839, -1519, groundAt, 2400), O = fit(MAP.U), a = O.w / 2, b = O.d / 2, h = 7.3, t = '#6d6a6e'; Y.stand(MAP.U);
  const W = [part(O, -a, a, -b, -b + 9), part(O, -a, a, b - 9, b), part(O, -a, -a + 14, -b + 9, b - 9), part(O, -8, 4, -b + 9, b - 9), part(O, a - 12, a, -b + 9, b - 9)];
  W.forEach((w, i) => { Y.walls('mint', ring(w), Y.low, h); if (i < 2){ Y.hip('tile', w, h, 3, { eave: 1.3, col: t }); const q = part(w, -w.w / 2 + 9, w.w / 2 - 9, -1.9, 1.9); Y.walls('mint', ring(q), h + 1.4, h + 3.3); Y.hip('tile', q, h + 3.3, 1.5, { eave: 1, col: t }); } else Y.hip('tile', { ...w, d: w.d + 6 }, h, 3.2, { eave: 1, col: t }); });
  for (const g of [-1, 1]){ for (let u = -a + 7; u < a - 5; u += 6.4){ const [x, z] = at(O, u, g * (b + 1.9)); Y.k.cyl(x, Y.low, z, .32, 3.4 - Y.low, '#e7f0e4', .32, 12); } Y.turn(O); Y.k.box(0, 3.3, g * (b + 1.2), O.w - 9, .22, 2.4, '#e7f0e4'); Y.m.box(0, 4.4, g * (b + 2.2), O.w - 9, .07, .07, '#8a4b38'); for (let u = -a + 6; u < a - 5; u += LITE ? 2 : .8) Y.m.box(u, 3.5, g * (b + 2.2), .05, .95, .05, '#8a4b38'); Y.home(); }
  { const w = part(O, -a - 3.5, -a + 4.5, -4, 4); Y.walls('mint', ring(w), Y.low, h + 3.6); Y.hip('tile', w, h + 3.6, 3, { eave: 1.1, col: t }); const p = part(O, -a - 13, -a - 3.5, -4.5, 4.5); Y.hip('tile', p, 4.2, 2, { eave: .8, col: t }); for (const u of [-4, 4]) for (const v of [-3.8, 3.8]){ const [x, z] = at(p, u, v); Y.k.cyl(x, Y.low, z, .36, 4.2 - Y.low, '#f3f5ee', .36, 12); } const n = [-cos(O.a), -sin(O.a)], [x, z] = at(O, -a - 3.5, 0); Y.sign('BLOCK U', x, 6.2, z, ...n, 5.4, 1.1, { col: '#8a1230', sub: 'BUSINESS SCHOOL' }); }
  { const P = MAP.HUT; Y.stand(P); Y.walls('cream', P, Y.low, 2.8); Y.hip('tile', fit(P), 2.8, 1.5, { col: t }); Y.stand(MAP.U2); Y.walls('cream', MAP.U2, Y.low, 2.8); Y.hip('tile', fit(MAP.U2), 2.8, 1.3, { col: '#a5503a' }); }
  return Y.done();
}

// ---- the solar car parks
export function solar(groundAt){
  const Y = new Yard('Solar car parks', 915, -1515, groundAt, 2600);
  for (const P of [MAP.SOLAR1, MAP.SOLAR2, MAP.SOLAR3]){ const O = fit(P), a = O.w / 2 - 1.5, b = O.d / 2 - 1.5, n = Math.max(1, Math.round(O.d / 17)); Y.stand(P); Y.carpet('tarmac', ring(O, -1), { lift: .04 });
    for (let i = 0; i < n; i++){ const v0 = -b + 2 * b * i / n + .5, v1 = -b + 2 * b * (i + 1) / n - .5, v = (v0 + v1) / 2; Y.slope('solar', O, [-a, v0, 4.5], [a, v0, 4.5], [a, v1, 5.9], [-a, v1, 5.9]); const q = [[-a, v0, 4.4], [a, v0, 4.4], [a, v1, 5.8], [-a, v1, 5.8]].map(([u, w, y]) => { const [x, z] = at(O, u, w); return [x, Y.y + y, z]; }); Y.bag('grey').quad(...q, [[0, 0], [8, 0], [8, 2], [0, 2]], [0, -1, 0], [.8, .82, .86]);
      for (let u = -a + 3; u <= a - 2; u += 9){ for (const [w, y] of [[v0 + 3, 4.6], [v1 - 3, 5.5]]){ const [x, z] = at(O, u, w); Y.m.cyl(x, Y.low, z, .14, y - Y.low, '#9ea5ac', .14, 8); } const A = at(O, u, v0), B = at(O, u, v1); Y.rod([A[0], 4.3, A[1]], [B[0], 5.7, B[1]], .12, '#9ea5ac'); } for (let u = -a + 2.6; u < a; u += 2.6){ const [x0, z0] = at(O, u, v0 + 1.5), [x1, z1] = at(O, u, v0 + 6); Y.line([[x0, z0], [x1, z1]], .12); const [x2, z2] = at(O, u, v1 - 6), [x3, z3] = at(O, u, v1 - 1.5); Y.line([[x2, z2], [x3, z3]], .12); } void v; } }
  return Y.done();
}

// ---- the mosque: stacked eight-pointed stars, a gold dome, two minarets, a round arcade with an ochre portal to the east
export function* mosque(groundAt){
  const Y = new Yard('Masjid UTM', 972, -1496, groundAt, 5200), C = [965.9, -1498.4], D = atan2(.38, .925), Bl = '#5f8fbd', star = (R, r, rot = D, x = C[0], z = C[1]) => Array.from({ length: 16 }, (_, i) => { const a = rot + i * PI / 8, q = i % 2 ? r : R; return [x + cos(a) * q, z + sin(a) * q]; }); Y.stand(OSM.MOSQUE, .45);
  const K = .77;                                                       // inner corner of an eight-pointed star made of two squares
  Y.walls((i, L) => L > 4 ? 'masjid' : 'white', right(OSM.MQHALL), Y.low, 8.2, { col: '#fffaf0' }); Y.slab(wider(OSM.MQHALL, 1.4), 8.2, .5, '#fbf7ea', Y.k); Y.flat('seam', wider(OSM.MQHALL, 1.2), 8.75, Bl);
  const body = star(20, 20 * K); Y.walls('masjid', body, Y.low, 8.2);
  const tier = (R0, R1, y0, y1, yw) => { const a = star(R0, R0 * K), b = star(R1, R1 * K); for (let i = 0; i < 16; i++){ const j = (i + 1) % 16; Y.bag('seam').quad([a[i][0], Y.y + y0, a[i][1]], [a[j][0], Y.y + y0, a[j][1]], [b[j][0], Y.y + y1, b[j][1]], [b[i][0], Y.y + y1, b[i][1]], [[0, 0], [1.6, 0], [1.2, 2.5], [.3, 2.5]], [0, 1, 0], new THREE.Color(Bl).toArray()); } Y.ledge(a, y0 - .45, .5, .12, '#fbf7ea'); if (yw) Y.walls('masjid', b, y1 - .3, yw); };
  Y.slab(star(22.5, 22.5 * K), 8.5, .5, '#fbf7ea', Y.k); tier(22.5, 15, 9.1, 11.2, 13); Y.slab(star(16.6, 16.6 * K), 12.8, .45, '#fbf7ea', Y.k); tier(16.6, 9, 13.3, 15, 16.6); Y.slab(disc(...C, 9.2, 32), 16.4, .5, '#e7c987', Y.k); yield;
  dome(Y.m, C[0], 16.9, C[1], 8, 5.6, '#c69a3f', { ribs: LITE ? 16 : 32, deep: .07 }); Y.m.cyl(C[0], 22.2, C[1], .5, 1, '#e3c060', .3, 10); Y.m.cyl(C[0], 23, C[1], .12, 3, '#e3c060', .03, 6);
  // minarets: square below, slender and tapering above, a balcony and a spire
  for (const P of [OSM.MQMIN1, OSM.MQMIN2]){ const o = fit(P), x = o.x, z = o.z, w = '#fbfaf4'; Y.walls('white', ring({ ...o, w: 5, d: 5 }), Y.low, 13); Y.turn(o); Y.k.box(0, 13, 0, 5.6, .5, 5.6, w); Y.k.box(0, 13.5, 0, 3.6, 9, 3.6, w); for (let i = 0; i < 4; i++) Y.m.box(0, 4 + i * 2.2, 2.54, 1.1, 1.3, .1, '#5b9cc4'); Y.k.box(0, 22.5, 0, 4.3, .45, 4.3, w); Y.home(); Y.k.cyl(x, 22.9, z, 1.55, 8, w, 1.15, 8); Y.k.cyl(x, 30.9, z, 1.9, .4, w, 1.9, 8); Y.m.cyl(x, 31.3, z, 1.1, 1.1, '#5b9cc4', 1.1, 8); Y.k.cyl(x, 32.4, z, 1.15, 9.5, w, .1, 8); Y.m.cyl(x, 41.6, z, .1, 2, '#e3c060', .02, 6); }
  // the round court: an arcade of pointed arches with a flat roof, pink and grey paving, and the portal
  const c0 = [982, -1491.7], E = [cos(D + .0), sin(D)], rr = 22, N = 11, A0 = D - 1.42, A1 = D + 1.42, p = i => [c0[0] + cos(A0 + (A1 - A0) * i / N) * rr, c0[1] + sin(A0 + (A1 - A0) * i / N) * rr]; for (let i = 0; i < N; i++){ if (i === 5) continue; const [x, z] = p(i), [u, v] = p(i + 1); archWall(Y.k, x, Y.y * 0 + z, u, v, 0, 4.6, '#fbf5e4', { n: 2, ow: 2.3, oh: 3.7, dp: .6 }); }
  { const o = disc(...c0, rr + 1, 24, A0, A1), q = disc(...c0, rr - 4.5, 24, A0, A1).reverse(); Y.slab([...o, ...q], 4.6, .5, '#fdf9ee', Y.k); Y.flat('seam', [...o, ...q], 5.15, Bl); for (let i = 1; i < 12; i++){ const a = A0 + (A1 - A0) * i / 12; if (Math.abs(a - D) < .2) continue; Y.k.cyl(c0[0] + cos(a) * (rr - 4.2), Y.low, c0[1] + sin(a) * (rr - 4.2), .3, 4.7 - Y.low, '#fdf9ee', .3, 10); } const fan = disc(...c0, rr + 1, 24, A0, A1); Y.carpet('brick', [...fan, c0], { lift: .3, col: '#ffd9d2' }); for (let r = 5; r < 20; r += 5){ const a = disc(...c0, r, 20, A0, A1), b = disc(...c0, r - .8, 20, A0, A1).reverse(); Y.carpet('slabs', [...a, ...b], { lift: .33 }); } }
  { const O = { x: c0[0] + E[0] * (rr + .3), z: c0[1] + E[1] * (rr + .3), a: D + PI / 2 }, y = '#d9a748'; Y.turn(O); for (const u of [-3.9, 3.9]) Y.k.box(u, -1, 0, 2.6, 11.4, 5, y); Y.k.box(0, 7.4, 0, 5.4, 3, 5, y); for (const u of [-1, 1]) for (let i = 0; i < 6; i++) Y.k.box(u * (2.6 - i * .46), 5 + i * .42, 0, .5 + i * .1, 2.6 - i * .4, 4.6, '#e9c377'); Y.k.box(0, 10.3, 0, 11.4, .6, 5.8, '#f2d79a'); for (const s of [-1, 1]) for (const u of [-3.9, 3.9]) Y.k.box(u, 1, s * 2.55, 1.5, 7.4, .12, '#f2d79a'); Y.home(); dome(Y.m, O.x, 10.9, O.z, 1.9, 1.9, '#c69a3f', { ribs: 16, deep: .07 }); Y.sign('MASJID UTM KUALA LUMPUR', O.x + E[0] * 2.6, 9, O.z + E[1] * 2.6, ...E, 7, .9, { col: '#5f3a10', night: 1 });
    const g = (r, s) => [c0[0] + E[0] * r - E[1] * s, c0[1] + E[1] * r + E[0] * s]; Y.carpet('brick', [g(24, -2.4), g(48, -2.4), g(48, 2.4), g(24, 2.4)]); for (const s of [-1, 1]){ Y.carpet('turf', [g(26, 3 * s), g(38, 3 * s), g(36, 15 * s), g(24.5, 17 * s)]); for (const r of [27, 34, 41]) Y.lamp(...g(r, 3.3 * s), 3.8); } }
  for (let i = 0; i < 3; i++){ const a = D + PI + (i - 1) * .9; Y.lamp(C[0] + cos(a) * 30, C[1] + sin(a) * 30, 4); }
  return Y.done();
}

// ---- MJIIT: ten storeys, apricot below, blue-grey and white above, with the plaza and the long covered walk
export function* mjiit(groundAt){
  const Y = new Yard('MJIIT', 1007, -1610, groundAt, 6000), P = right(OSM.MJIIT), F = 4; Y.stand(P); Y.walls('mjlow', P, Y.low, 12); Y.ledge(P, 11.8, .5, .35, '#fbf3e2'); Y.flat('deck', P, 12.2);
  const N = [[986.3, -1668], [1026.2, -1668.5], [1026.6, -1639.6], [1011.6, -1639.4], [1011.8, -1627], [984.5, -1626.6]], M = [[984.6, -1627], [1004, -1626.5], [1004.2, -1595.5], [984.9, -1595.3]], S = [[987, -1596], [1026.3, -1599.5], [1026.2, -1604.9], [1032.5, -1604.9], [1033, -1555.9], [993.2, -1555.6], [992.7, -1568.2], [987, -1568.1]];
  for (const [Q, n] of [[N, 7], [M, 6], [S, 7]]){ const h = 12 + n * F; Y.walls((i, L) => L > 9 ? 'mjup' : 'white', Q, 12, h); Y.top(Q, h, { rim: '#eef1f1', h: 1 }); for (let i = 1; i < n; i++) Y.ledge(Q, 12 + i * F - .15, .22, .12, '#f5f7f7'); }
  // flat roofs that stand out over the walls, on a set-back top; solar panels
  for (const [Q, h] of [[N, 40], [S, 40]]){ const O = fit(Q); const w = part(O, -O.w / 2 - 1.5, O.w / 2 + 1.5, -O.d / 2 - 1.5, O.d / 2 + 1.5), i = part(O, -O.w / 2 + 4, O.w / 2 - 4, -O.d / 2 + 4, O.d / 2 - 4); Y.walls('mjglass', ring(i), h, h + 2.6, { col: '#dfe8ee' }); Y.slab(ring(w), h + 2.6, .5, '#8ea3b8', Y.k); Y.slope('solar', w, [-w.w / 2 + 3, -w.d / 2 + 3, h + 3.3], [w.w / 2 - 3, -w.d / 2 + 3, h + 3.3], [w.w / 2 - 3, w.d / 2 - 3, h + 4.1], [-w.w / 2 + 3, w.d / 2 - 3, h + 4.1]); } yield;
  // stair towers in grey-white with red-framed bays
  for (const [x, z, w, d, h] of [[983.5, -1660, 7, 9, 46], [983.5, -1577, 7, 9, 46], [1028.5, -1654, 6, 9, 45], [1035.5, -1580, 6, 10, 45], [1014, -1556, 9, 6, 45], [1006, -1669, 9, 5, 45]]){ const O = { x, z, w, d, a: 0 }, r = ring(O); Y.walls((i, L, nx, nz) => L >= 7 ? 'mjtower' : 'white', r, Y.low, h); Y.top(r, h, { rim: '#e3e8ea', h: .5 }); Y.slab(ring(O, .8), h + .5, .35, '#8ea3b8', Y.k); }
  // the west front: glass, a white arch beam with the big letters, the round porch with its maroon band
  Y.wall('mjglass', 983.3, -1624.5, 983.3, -1597.5, 12, 32); Y.wall('mjglass', 1005.1, -1600.5, 1005.1, -1624.5, 4, 36); Y.turn({ x: 1005.5, z: -1612.5, a: PI / 2 }); for (const u of [-12.3, 12.3]) Y.k.box(u, 3, 0, 1, 34, 1.4, '#a62832'); Y.k.box(0, 36, 0, 25.6, 1, 1.4, '#a62832'); Y.home();
  { const c = [981, -1611], r = 15, a = disc(...c, r, 20, PI / 2, PI * 1.5); Y.slab(a, 5.4, 1.3, '#f4f1e8', Y.k); const b = disc(...c, r + .12, 20, PI / 2, PI * 1.5); for (let i = 0; i < 19; i++){ const [x, z] = b[i], [u, v] = b[i + 1]; Y.k.box((x + u) / 2, 5.55, (z + v) / 2, hypot(u - x, v - z) + .05, 1, .14, '#7c1630', -atan2(v - z, u - x)); } for (let i = 0; i < 7; i++){ const q = PI / 2 + PI * (i + .5) / 7; Y.k.cyl(c[0] + cos(q) * (r - 1.6), Y.low, c[1] + sin(q) * (r - 1.6), .48, 5.5 - Y.low, '#f6f3ea', .48, 14); } Y.sign('MALAYSIA-JAPAN INTERNATIONAL INSTITUTE OF TECHNOLOGY', c[0] - r - .15, 6.05, c[1], -1, 0, 13, .75, { col: '#ffffff', night: 1.3 }); Y.carpet('slabs', disc(...c, r + 1, 20, PI / 2, PI * 1.5), { lift: .12 }); }
  for (let i = 0; i < 12; i++){ const t = i / 12, z = -1628 + t * 34, z2 = z + 34 / 12, y = q => 13.5 + sin((q + 1628) / 34 * PI) * 4; Y.rod([979.4, y(z), z], [979.4, y(z2), z2], .6, '#f7f6f1', Y.k, 8); } for (const g of [-1, 1]) for (const s of [-1, 1]) Y.rod([980, 6.6, -1611 + g * 9], [979.4, 15.6, -1611 + g * 9 + s * 3.4], .22, '#f7f6f1', Y.k, 8); Y.sign('MJIIT', 978.7, 11.2, -1611, -1, 0, 15, 4.4, { col: '#8c1230', night: 1.3 }); yield;
  // annexes X1 and X2
  for (const q of ['X1', 'X2']){ const R = right(MAP[q]), O = fit(R); Y.stand(R); Y.walls((i, L) => L > 8 ? 'mjlow' : 'white', R, Y.low, 4, { col: '#f3efe6' }); Y.top(R, 4, { rim: '#eef0ee', h: .6 }); Y.slab(ring(O, 1), 4.6, .3, '#8ea3b8', Y.k); }
  // plaza: pebble paving in a frame of dark lines with a star in the middle, a round mound, planters
  { const O = { x: 958, z: -1627, a: PI / 2 + .02 }, q = (u, v) => at(O, u, v); Y.carpet('lawn', [q(-42, -16), q(42, -16), q(42, 13), q(-42, 13)], { lift: .045 }); Y.carpet('pebble', [q(-20, -13), q(20, -13), q(20, 10), q(-20, 10)], { lift: .08 }); for (let i = 0; i < 5; i++){ Y.line([q(-20 + i * 10, -13), q(-20 + i * 10, 10)], .5, { s: 'slabs', col: '#7c7680' }); } for (const v of [-13, -5.4, 2.3, 10]) Y.line([q(-20, v), q(20, v)], .5, { s: 'slabs', col: '#7c7680' }); for (const r of [0, PI / 4]){ const k = [0, 1, 2, 3].map(i => { const a = O.a + r + i * PI / 2; return [958 + cos(a) * 6, -1627 + sin(a) * 6]; }); Y.line(k, .45, { s: 'slabs', col: '#6b6470', shut: true, lift: .12 }); } for (const r of [25, 29, 33]) for (const g of [0, PI]) { const arc = disc(O.x, O.z, r, 16, O.a + g - .42, O.a + g + .42); Y.line(arc, .5, { s: 'pebble' }); }
    for (const u of [-30, 30]){ const [x, z] = q(u, -2), y = groundAt(x, z) - Y.y; Y.t.add(new THREE.SphereGeometry(7, 20, 6, 0, PI * 2, 0, PI / 2), x, y - .4, z, '#77a644', 0, 0, 0, 1, .24, 1); } for (let i = 0; i < 8; i++){ const [x, z] = q(-17.5 + i * 5, 11.6); Y.k.box(x, groundAt(x, z) - Y.y - .2, z, 1.6, .75, 1.6, '#d8cbb1', O.a); Y.bush(x, z, .8, '#4f8f3e', .5); } }
  // the long covered walk: a curved pink-red roof on white V posts that stand on round red feet
  { const W = [[941.4, -1688], [941.2, -1640], [941.2, -1592], [941.6, -1546], [955, -1531.5]]; for (let i = 0; i + 1 < W.length; i++){ const [x, z] = W[i], [u, v] = W[i + 1], L = hypot(u - x, v - z), a = atan2(v - z, u - x), n = Math.ceil(L / 6); for (let j = 0; j < n; j++){ const O = { x: x + (u - x) * (j + .5) / n, z: z + (v - z) * (j + .5) / n, w: L / n + .02, d: 3.6, a }; Y.stand([[O.x, O.z]]); Y.barrel('seam', O, 2.9, .75, { eave: .3, over: 0, col: '#d9707a', end: null, n: 5 }); Y.turn(O); Y.m.box(0, 2.8, 0, L / n, .14, .16, '#f5f5f2'); for (const g of [-1, 1]) Y.m.box(0, 2.85, g * 2.05, L / n, .16, .1, '#b9434f'); Y.k.cyl(0, -.3, 0, .34, .95, '#9a3b30', .34, 12); Y.home(); const [cx, cz] = [O.x, O.z]; for (const g of [-1, 1]){ const [p, q] = at(O, 0, g * 1.6); Y.rod([cx, .6, cz], [p, 2.95, q], .09, '#f7f7f4'); } } Y.line([W[i], W[i + 1]], 3.2, { s: 'slabs', lift: .09, col: '#e9d5cf' }); } }
  return Y.done();
}

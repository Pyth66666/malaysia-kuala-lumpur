// Well-known neighbours of the landmarks: Menara Maybank (1988, 244 m), Four Seasons Place (342.5 m), Menara Maxis (1998, 212 m),
// Berjaya Times Square (203 m), the National Planetarium and Stadium Negara. Plans from OpenStreetMap; crowns and base slopes are estimates.
import * as THREE from 'three';
import { FRAME } from './famous_data.js';
import { Site, wall, around, right, rect, slab, band, dome, finial, LITE } from './arch.js';
import { prism } from './geom.js';
import { board } from './kit.js';

const at = (P, [ox, oz]) => P.map(([x, z]) => [+(x - ox).toFixed(2), +(z - oz).toFixed(2)]);
const RAW = {
  maybank: [-1366, 1157.8], fourseasons: [241, -31], maxis: [152, -40], times: [-147, 1700], planet: [-2462.3, 2027.7], stadneg: [-983, 1884],
};
for (const k in RAW) FRAME[k] = [...RAW[k], 0];
const PLAN = {
  podium: at([[-1365, 1213.2], [-1310.5, 1156.5], [-1348.3, 1120.3], [-1334.9, 1106.2], [-1368.2, 1075], [-1399.6, 1108.2], [-1385.4, 1121.6], [-1421.8, 1159.3]], RAW.maybank),
  mayA: at([[-1377, 1129.6], [-1405, 1158.8], [-1375.9, 1186.4], [-1348.1, 1157.3]], RAW.maybank), mayB: at([[-1356.5, 1129.2], [-1384.8, 1158.6], [-1355.6, 1186.4], [-1327.3, 1157]], RAW.maybank),
  four: at([[268.2, -38.5], [229.1, -56.4], [227.2, -52.2], [218, -56.3], [206.3, -30.8], [215.1, -26.8], [213.4, -23.2], [252.5, -5.3], [254.7, -9.9], [263.6, -5.9], [275.2, -31.1], [266.6, -35]], RAW.fourseasons),
  maxis: at([[168.5, -14.9], [171.8, -17.8], [172.6, -26.4], [172, -36.4], [169.6, -44.8], [165.5, -52.3], [159, -58.3], [150.6, -63.6], [141, -66.5], [124.8, -67.9], [124.1, -52.3], [125.6, -42.4], [129.6, -33.5], [134.7, -26.2], [141.5, -20.9], [149.4, -17.7], [159.2, -15.5]], RAW.maxis),
  east: at([[-40.5, 1719], [-63.2, 1725.6], [-89.3, 1643.3], [-66.9, 1636.2]], RAW.times), west: at([[-224.8, 1775.1], [-202.2, 1768.4], [-228.8, 1684.8], [-251.2, 1691.9]], RAW.times),
  planet: at([[-2449.3, 2009.9], [-2470.3, 2008.8], [-2473.2, 2014.1], [-2482.2, 2013.6], [-2482.4, 2016.9], [-2488.5, 2016.6], [-2493.6, 2018.6], [-2494.3, 2031.5], [-2489.4, 2031.7], [-2489.5, 2034.3], [-2483.4, 2034.6], [-2483.6, 2038.1], [-2474.4, 2038.5], [-2474.7, 2044.1], [-2451.1, 2045.4], [-2450.8, 2039.8], [-2444.9, 2040.1], [-2444.7, 2037], [-2440, 2037.3], [-2439.1, 2019.2], [-2443.6, 2019], [-2443.4, 2015.5], [-2449.6, 2015.2]], RAW.planet),
  wing: at([[-2494, 2015.9], [-2523.4, 2014.4], [-2525.8, 2016.8], [-2563.5, 2014.1], [-2590.5, 2014.2], [-2591, 2022.4], [-2566.5, 2024], [-2527, 2028.5], [-2524.6, 2031.5], [-2494, 2033.1]], RAW.planet),
};
const world = (k, P, minY = -99) => ({ poly: P.map(([x, z]) => [x + RAW[k][0], z + RAW[k][1]]), minY });
export const ICON_ZONES = [world('maybank', PLAN.podium), world('fourseasons', PLAN.four, 300), world('maxis', PLAN.maxis, 140), world('times', PLAN.east, 180), world('times', PLAN.west, 180), world('planet', PLAN.planet), world('planet', PLAN.wing), { poly: [[-2592, 2008], [-2438, 2000], [-2438, 2052], [-2475, 2052], [-2592, 2030]], minY: -99 }, { circle: [...RAW.stadneg, 56], minY: -99 }];
export const ICON_SOLIDS = [{ x: -1366, z: 1158, w: 78, d: 78, ry: Math.PI / 4, h: 14 }, { x: -2467, z: 2027, w: 50, d: 30, ry: 0, h: 9 }, { x: -983, z: 1884, w: 74, d: 74, ry: 0, h: 12 }];

// one repeating tile of a tower wall: [frame colour, glass colour, window columns, window height share, column width share]
function skin(frame, glass, cols, hi, wd, metal){
  const S = 128, make = f => { const c = document.createElement('canvas'); c.width = c.height = S; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, cell = f => { for (let r = 0; r < 2; r++) for (let i = 0; i < cols; i++){ const w = S / cols; f(i * w + w * (1 - wd) / 2, r * 64 + 64 * (1 - hi) / 2, w * wd, 64 * hi, r * cols + i); } };
  const map = make(g => { g.fillStyle = frame; g.fillRect(0, 0, S, S); cell((x, y, w, h, i) => { g.fillStyle = glass; g.fillRect(x, y, w, h); g.fillStyle = `rgba(255,255,255,${.04 + (i * 7 % 5) * .03})`; g.fillRect(x, y, w, h * .5); }); }), em = make(g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); cell((x, y, w, h, i) => { if (i * 5 % 3 === 0){ g.fillStyle = '#d9a868'; g.fillRect(x, y, w, h); } }); });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 0, roughness: metal ? .22 : .7, metalness: metal ? .55 : .05 });
}
const tower = (S, P, y0, y1, mat, tileW, tileH) => { const m = new THREE.Mesh(prism(right(P), y0, y1, { tileW, tileH }), mat); m.castShadow = m.receiveShadow = true; m.name = 'Tower skin'; S.put(m); };
const done = (S, ...M) => { const G = S.done(), old = G.userData.night; G.userData.night = on => { old?.(on); for (const m of M) m.emissiveIntensity = on ? .7 : 0; }; return G; };
const shape = v => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };

function maybank(groundAt){
  const S = new Site('Menara Maybank', 'maybank', groundAt, { reach: 9000, stain: .1 }), { k, d, g } = S, W = '#eceae3', M = skin(W, '#3d4a54', 4, .56, .7), pod = right(PLAN.podium);
  around(pod, (a, b, u, v) => { wall(k, a, b, u, v, 0, 7, W, { bay: 6, ow: 4.4, oh: 5, sill: .5, kind: 'rect', back: d, bars: 2 }); wall(k, a, b, u, v, 7, 6, W, { bay: 6, ow: 4.6, oh: 2.4, sill: 1.4, kind: 'rect', back: d }); k.box((a + u) / 2, -9, (b + v) / 2, Math.hypot(u - a, v - b), 9.2, .8, '#cfccc2', -Math.atan2(v - b, u - a)); }); slab(k, pod, 12.7, .4, '#cbc8bd'); band(k, pod, 12.4, 1, .3, '#f4f3ee');
  // two square blocks pushed into each other, both leaning out at the foot, with roofs that slope opposite ways
  for (const [Q, lo, hi, s] of [[PLAN.mayA, 217, 235, 1], [PLAN.mayB, 226, 244, -1]]){ const P = right(Q), c = P.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); tower(S, P, 12, lo, M, 6.6, 7.8);
    const y = P.map(([x]) => (x - c[0]) * s > 5 ? hi : (x - c[0]) * s < -5 ? lo : (lo + hi) / 2), v = [], T = (a, b, e) => v.push(...a, ...b, ...e), p = i => [P[i][0], y[i], P[i][1]], q = i => [P[i][0], lo, P[i][1]]; for (let i = 0; i < 4; i++){ const j = (i + 1) % 4; T(q(i), p(j), q(j)); T(q(i), p(i), p(j)); T(q(j), p(j), q(i)); T(p(j), p(i), q(i)); } T(p(0), p(1), p(2)); T(p(0), p(2), p(3)); T(p(2), p(1), p(0)); T(p(3), p(2), p(0)); k.add(shape(v), 0, 0, 0, W);
    around(P, (a, b, u, w) => { const L = Math.hypot(u - a, w - b), o = [-(w - b) / L, (u - a) / L], O = [(a + u) / 2 - c[0], (b + w) / 2 - c[1]], e = O[0] * o[0] + O[1] * o[1] > 0 ? 1 : -1, n = LITE ? 5 : 9; for (let i = 0; i < n; i++){ const t = (i + .5) / n, x = a + (u - a) * t, z = b + (w - b) * t, X = o[0] * e, Z = o[1] * e, r = 8, h = 44, dx = (u - a) / L * .5, dz = (w - b) / L * .5, A = f => [[x + dx * f, 12, z + dz * f], [x + X * r + dx * f, 12, z + Z * r + dz * f], [x + dx * f, h, z + dz * f]], [a0, b0, c0] = A(-1), [a1, b1, c1] = A(1); k.add(shape([...a0, ...b0, ...c0, ...a1, ...c1, ...b1, ...b0, ...b1, ...c1, ...b0, ...c1, ...c0, ...c0, ...b0, ...a0, ...b1, ...c1, ...a1, ...c1, ...b1, ...b0, ...c0, ...c1, ...b0]), 0, 0, 0, '#f4f3ee'); } }); for (const [x, z] of P) k.box(x, 12, z, 2.2, lo - 12, 2.2, '#f4f3ee', .78); }
  S.put(board('Maybank', 15, 6, '#f5c518', '#1c1c1c', 25.7, 205, -14.7, Math.PI * .75)); S.put(board('Maybank', 15, 6, '#f5c518', '#1c1c1c', -26, 205, 15.4, -Math.PI * .25)); return done(S, M);
}
function fourSeasons(groundAt){
  const S = new Site('Four Seasons Place', 'fourseasons', groundAt, { reach: 9000, stain: 0 }), { k } = S, M = skin('#aeb6ba', '#4d6271', 4, .8, .88, true), P = right(PLAN.four); tower(S, P, 0, 318, M, 5.6, 7.4); const c = P.map(([x, z]) => [x * .8, z * .8]); tower(S, c, 318, 338, M, 5.6, 7.4); for (const y of [44, 118, 214, 317]) band(k, P, y, 1.2, .4, '#d5dadc'); slab(k, P, 317.6, .5, '#9aa2a6'); slab(k, c, 338, .5, '#9aa2a6'); for (const [x, z] of P) k.box(x, 0, z, .8, 322, .8, '#cfd5d8'); for (const e of [-1, 1]) k.box(e * 8, 338, 0, 1, 4.5, 14, '#cfd5d8'); return done(S, M);
}
function maxis(groundAt){
  const S = new Site('Menara Maxis', 'maxis', groundAt, { reach: 7000, stain: 0 }), { k } = S, M = skin('#b9c3c8', '#50697a', 4, .62, .92, true), P = right(PLAN.maxis); tower(S, P, 0, 172, M, 6, 8.2); let q = P; for (const [f, y0, y1] of [[.86, 172, 188], [.7, 188, 201]]){ slab(k, q, y0 - .4, .6, '#aab2b6'); q = P.map(([x, z]) => [x * f, z * f]); tower(S, q, y0, y1, M, 6, 8.2); band(k, q, y1 - .8, 1.1, .4, '#dfe4e6'); } slab(k, q, 200.6, .6, '#aab2b6'); band(k, P, 171, 1.4, .5, '#dfe4e6'); for (let i = 0; i < 5; i++) k.box(-8 + i * 4, 201, 0, .5, 11 - Math.abs(i - 2) * 2.4, .5, '#dfe4e6'); S.put(board('maxis', 13, 4.6, '#50697a', '#8ee04e', 4, 180, 26, 0)); return done(S, M);
}
function times(groundAt){
  const S = new Site('Berjaya Times Square', 'times', groundAt, { reach: 8000, stain: .1 }), { k, d } = S, M = skin('#d9c3a6', '#4a5560', 4, .55, .6), C = '#e6d5bd'; for (const Q of [PLAN.east, PLAN.west]){ const P = right(Q), c = P.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), sc = f => P.map(([x, z]) => [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]); tower(S, P, 30, 178, M, 7, 7.2); for (const y of [30, 70, 124, 177]) band(k, P, y, 1.4, .5, C); slab(k, P, 177.5, .6, C); let f = .82, y = 178; for (let i = 0; i < 3; i++){ tower(S, sc(f), y, y + 8, M, 7, 7.2); slab(k, sc(f + .04), y + 7.6, .8, C); y += 8; f -= .2; } for (const [x, z] of P){ k.box(x, 30, z, 2.6, 152, 2.6, C, .3); } around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b), n = Math.max(1, Math.round(L / 14)); for (let i = 1; i < n; i++) k.box(a + (u - a) * i / n, 30, b + (v - b) * i / n, 1.3, 150, 1.3, C, -Math.atan2(v - b, u - a)); }); } return done(S, M);
}
function planetarium(groundAt){
  const S = new Site('Planetarium Negara', 'planet', groundAt, { reach: 2400, stain: .1 }), { k, d, m, g } = S, W = '#f3f2ec', P = right(PLAN.planet), H = 8.6; around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b), ry = -Math.atan2(v - b, u - a); k.box((a + u) / 2, -9, (b + v) / 2, L + .1, 9.4, .7, '#d6d1c4', ry); if (L < 3.2) k.box((a + u) / 2, .3, (b + v) / 2, L + .1, H, .6, W, ry); else wall(k, a, b, u, v, .3, H, W, { bay: 4, ow: 1.7, oh: 5.4, sill: 1, kind: 'point', back: d, trim: .16, trimCol: '#fff' }); }); band(k, P, H, .9, .3, '#fff'); slab(k, P, H - .2, .4, '#dad7cc');
  const Q = right(PLAN.wing); around(Q, (a, b, u, v) => { wall(k, a, b, u, v, .3, 4.6, W, { bay: 4, ow: 2.4, oh: 3.4, sill: .4, kind: 'point', back: d, trim: .14, trimCol: '#fff' }); k.box((a + u) / 2, -9, (b + v) / 2, Math.hypot(u - a, v - b) + .1, 9.4, .7, '#d6d1c4', -Math.atan2(v - b, u - a)); }); band(k, Q, 4.8, .7, .3, '#fff'); slab(k, Q, 4.7, .3, '#dad7cc');
  k.cyl(0, H - .5, 0, 12.9, 3.8, W, 12.9, 48); k.cyl(0, H + 3.2, 0, 13.3, .6, '#fff', 13.3, 48); dome(m, 0, H + 3.7, 0, 12.5, 12, '#2f6fb0', { kind: 'half', seg: 48 }); if (!LITE) for (let i = 0; i < 12; i++) m.add(new THREE.TorusGeometry(12.55, .07, 4, 24, Math.PI).scale(1, .96, 1), 0, H + 3.7, 0, '#9cc4e4', i * Math.PI / 12); finial(g, 0, H + 15.4, 0, 1.8); return S.done();
}
function stadium(groundAt){
  const S = new Site('Stadium Negara', 'stadneg', groundAt, { reach: 3000, stain: .3, roof: 'metal' }), { k, d, r } = S, W = '#ddd6c6', n = LITE ? 24 : 40, P = right(Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * 50, Math.sin(i / n * Math.PI * 2) * 50])); around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b), ry = -Math.atan2(v - b, u - a); k.box((a + u) / 2, -8, (b + v) / 2, L + .1, 8.4, .8, '#b8b1a2', ry); wall(k, a, b, u, v, .3, 4, W, { n: 1, ow: L * .72, oh: 3.1, kind: 'rect', back: d }); wall(k, a, b, u, v, 4.3, 7.4, W, { n: 3, ow: L / 3 * .55, oh: 5.4, sill: .8, kind: 'rect', back: d }); k.box(a, 0, b, 1, 13, 2.4, '#efe9db', ry); }); band(k, P, 11.4, 1.6, .9, '#efe9db');
  const v = [], R = [[52.5, 12.6], [36, 16.6], [18, 19], [4, 19.8], [0, 19.8]], N = 64, F = (i, j) => { const a = i / N * Math.PI * 2, [q, y] = R[j]; return [Math.cos(a) * q, y + (i % 2 ? .5 : 0) * q / 52, Math.sin(a) * q]; }; for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) v.push(...F(i, j), ...F(i, j + 1), ...F(i + 1, j + 1), ...F(i, j), ...F(i + 1, j + 1), ...F(i + 1, j)); r.add(shape(v), 0, 0, 0, '#c3c8c6'); k.cyl(0, 19.4, 0, 4, 2, W, 4, 20); return S.done();
}
export const ICONS = [maybank, fourSeasons, maxis, times, planetarium, stadium];

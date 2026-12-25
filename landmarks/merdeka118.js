// Merdeka 118 (Fender Katsalidis, 2023): 678.9 m to the tip, 118 storeys, the world's second-tallest building.
// The plan is a diamond with one point cut off. Every corner swings in and out between the two louvred plant floors, and that
// makes the big triangles of glass. OpenStreetMap has the position and direction; its tower outline is drawn at roof size, so the
// widths and the height of each fold were measured on photographs taken from KL Tower, Stadium Merdeka, Pasar Seni and Jalan Damansara.
// Local frame: x across the tower, z from the notch that faces KL Tower to the point that faces the stadium.
import * as THREE from 'three';
import { strut } from './geom.js';
import { Kit, board } from './kit.js';
import { facets, glassWall } from './modern.js';

export const M118 = { pos: [-1224.5, 1789], a: .555, tip: 678.9, prow: 550, gable: 530, belts: [173, 324] };
export const M118_WORLD = (x, z) => { const c = Math.cos(M118.a), s = Math.sin(M118.a); return [M118.pos[0] + x * c - z * s, M118.pos[1] + x * s + z * c]; };

// corners of the half with x >= 0, per level: [x, z]
const Y = [0, 95, 173, 250, 324, 405, 482];
const N1 = [[8.6, -43], [11.8, -36.5], [8.6, -43], [11.8, -36.5], [8.6, -43], [11.6, -36.5], [7.4, -43]];     // beside the notch
const E = [[33.5, 0], [30, 0], [34, 0], [29, 0], [34, 0], [28.6, 0], [33.5, 0]];                                 // side corner
const S = [[0, 56], [3, 49], [6, 43], [9.5, 34.5], [7.5, 42.5], [9.6, 35.5], [13, 40]];                          // towards the stadium
const K1 = [23, -18.5], K2 = [20.5, 19], T = 490, NOTCH = 4.5;
const p = ([x, z], y) => [x, y, z], n1 = i => p(N1[i], Y[i]), e = i => p(E[i], Y[i]), s = i => p(S[i], i === 6 ? T : Y[i]);
const k1 = i => p(i ? K1 : [23, -17.8], Y[i]), k2 = i => p(i === 6 ? [20, 16] : K2, i === 6 ? T : Y[i]);
const M0 = [16.5, 0, 28.5], M1 = [16.2, 324, 28.6], P2 = [21, 173, -21.8], P3 = [18, 482, -27.5], AP = [5.6, M118.gable, -43], Q = [5.6, 526, -18], R = [13, T, 14];
const n0 = (i, y = Y[i]) => [NOTCH, y, i % 2 ? -40 : -43];

const HALF = [
  // the side towards KL Tower
  [k1(0), n1(0), P2], [n1(0), n1(1), P2], [n1(1), n1(2), P2], [k1(0), P2, e(2)], [k1(0), e(2), e(1)], [k1(0), e(1), e(0)],
  [n1(2), n1(3), P2], [n1(3), n1(4), P2], [P2, n1(4), k1(4)], [P2, k1(4), e(2)], [e(2), k1(4), e(3)], [e(3), k1(4), e(4)],
  [k1(4), n1(4), P3], [n1(4), n1(5), P3], [n1(5), n1(6), P3], [k1(4), P3, e(6)], [k1(4), e(6), e(5)], [k1(4), e(5), e(4)], [P3, n1(6), AP], [P3, AP, e(6)],
  // the side towards the stadium
  [e(0), M0, k2(2)], [e(0), k2(2), e(1)], [M0, k2(2), s(2)], [M0, s(2), s(1)], [M0, s(1), s(0)], [e(1), k2(2), e(2)], [e(2), k2(2), e(3)],
  [k2(2), s(2), M1], [s(2), s(3), M1], [s(3), s(4), M1], [k2(2), M1, e(4)], [k2(2), e(4), e(3)],
  [M1, k2(6), s(6)], [e(4), M1, k2(6)], [e(4), k2(6), e(5)], [M1, s(4), s(5)], [M1, s(5), s(6)], [e(5), k2(6), e(6)],
];
// narrow strips beside the notch
for (let i = 0; i < 6; i++) HALF.push([n0(i), n1(i), n1(i + 1)], [n0(i), n1(i + 1), n0(i + 1)]);
HALF.push([n0(6), n1(6), AP], [n0(6), AP, [NOTCH, M118.gable, -43]]);
const flip = q => [-q[0], q[1], q[2]], TRIS = [...HALF, ...HALF.map(t => t.map(flip))];
for (let i = 0; i < 6; i++) TRIS.push([s(i), flip(s(i)), s(i + 1)], [flip(s(i)), flip(s(i + 1)), s(i + 1)]);      // the cut-off point
const ROOF = [[e(6), AP, k2(6)], [AP, Q, k2(6)], [Q, R, k2(6)], [k2(6), R, s(6)]];

export function buildMerdeka118(groundAt = () => 0){
  const root = new THREE.Group(); root.name = 'Merdeka118'; root.userData.noDrape = true; root.position.set(M118.pos[0], groundAt(...M118.pos), M118.pos[1]); root.rotation.y = -M118.a;
  const add = (geo, mat, name, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m; };
  const glass = glassWall({ tileW: 12, floorH: 4.2, floors: 4, px: 40, mullion: 1.5, mullionW: .05, bands: [{ h: .16, kind: 'steel', rough: 70, metal: 190 }, { h: 4.04, kind: 'glass', metal: 110 }], glass: '#3d688d', glassVar: .06, steel: '#6f8aa0', litChance: .16, seed: 118 });
  const dark = glassWall({ tileW: 6, floorH: 4.2, floors: 2, px: 32, mullion: 1.5, mullionW: .07, bands: [{ h: .3, kind: 'steel', metal: 120 }, { h: 3.9, kind: 'glass', metal: 60 }], glass: '#1c2a38', glassVar: .2, steel: '#4b5a68', litChance: .5, seed: 9 });
  add(facets(TRIS), glass, 'Merdeka118 glass');

  // the square block on top, high towards the stadium and sloping back to the spire
  const F = 40, B = -30, W = 13, hf = M118.prow, hb = 529, L = [[W, T - 1, F], [W, hf, F], [W, hb, B], [W, T - 1, B]], M = L.map(flip);
  add(facets([[L[0], L[1], M[1]], [L[0], M[1], M[0]], [L[0], L[1], L[2]], [L[0], L[2], L[3]], [M[0], M[1], M[2]], [M[0], M[2], M[3]]], { cz: 5 }), glass, 'Merdeka118 prow');
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b98a3, metalness: .55, roughness: .4, side: THREE.DoubleSide });
  const roof = [...ROOF, ...ROOF.map(t => t.map(flip)), [L[1], L[2], M[2]], [L[1], M[2], M[1]]]; add(facets(roof, { up: true }), steel, 'Merdeka118 roof');

  // notch: a dark slot from bottom to top with a lift shaft that shows as a lighter line
  const D = -36.5, slot = [[[NOTCH, 0, -43.2], [NOTCH, 518, -43.2], [NOTCH, 518, D]], [[NOTCH, 0, -43.2], [NOTCH, 518, D], [NOTCH, 0, D]], [[-NOTCH, 0, D], [NOTCH, 0, D], [NOTCH, 518, D]], [[-NOTCH, 0, D], [NOTCH, 518, D], [-NOTCH, 518, D]]];
  slot.push(slot[0].map(flip), slot[1].map(flip)); dark.side = THREE.DoubleSide; add(facets(slot, { cz: 0 }), dark, 'Merdeka118 notch', false);
  const k = new Kit(), t = new Kit(), g = new Kit();
  k.box(0, 0, -38.2, 3.2, 512, 2.6, '#7f8b90'); for (const x of [-1.6, -.55, .55, 1.6]) k.box(x, 0, -39.7, .18, 512, .3, '#c4ccce'); for (let y = 4; y < 512; y += 8.4) k.box(0, y, -39.6, 3.3, .35, .25, '#3a444c');

  // pale lines on every fold
  const EDGE = [], seen = new Set(), key = q => q.map(v => v.toFixed(1)).join(), line = (a, b, r = .42) => { const id = [key(a), key(b)].sort().join('|'); if (seen.has(id)) return; seen.add(id); EDGE.push([a, b, r]); };
  const both = (a, b, r) => { line(a, b, r); line(flip(a), flip(b), r); };
  for (let i = 0; i < 6; i++){ both(s(i), s(i + 1)); both(n1(i), n1(i + 1)); both(e(i), e(i + 1)); }
  for (const [a, b] of [[M0, k2(2)], [M0, s(2)], [k2(2), M1], [s(2), M1], [M1, k2(6)], [M1, s(6)], [k1(0), P2], [n1(0), P2], [P2, k1(4)], [P2, n1(4)], [k1(4), P3], [n1(4), P3], [e(1), k2(2)], [k2(2), e(3)], [e(5), k2(6)], [k1(0), e(1)], [e(3), k1(4)], [k1(4), e(5)], [e(6), AP], [AP, n1(6)], [e(6), k2(6)], [k2(6), s(6)], [L[0], L[1]], [L[1], L[2]]]) both(a, b, .36);
  line(L[1], M[1]); for (const [a, b, r] of EDGE) k.add(strut(a, b, r, r, 4), 0, 0, 0, '#b9c6d0');

  // plant floors: rows of dark louvres
  const row = (a, b, y) => { const len = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]), m = Math.floor(len / 1.5) - 1; for (let i = 1; i <= m; i++){ const f = i / (m + 1); for (const q of [1, -1]) k.box(q * (a[0] + (b[0] - a[0]) * f), y, a[2] + (b[2] - a[2]) * f, .5, 3.4, .8, '#1b2631', q * ry); } };
  row(P2, n1(2), 170); row(e(2), P2, 170); row(k2(2), s(2), 170); row(P2, [...n1(2)], 170); row(k1(4), n1(4), 321); row(e(4), M1, 321); row(M1, s(4), 321); row(s(2), flip(s(2)), 170); row(s(4), flip(s(4)), 321); row(P3, n1(6), 474); row(e(6), P3, 474); row(k2(6), s(6), 477);
  // window-cleaning cradles, roof crane and the two balcony boxes near the top
  k.box(0, 529, F + 1.4, 21, 1.1, 1.8, '#27313a'); for (let i = -4; i <= 4; i++) k.box(i * 2.5, 530, F + 1.6, .2, 2.2, .2, '#3a454e'); k.box(0, 532, F + 1.6, 21, .25, .25, '#3a454e');
  for (const q of [1, -1]) k.box(q * 17.5, 490, -28.5, 5, 5, 5, '#2a333b', q * -.9); k.add(strut([7, 540, 8], [3, 557, -30], .5, .3, 5), 0, 0, 0, '#c9bf93');

  // spire: a slim blue-black needle, its square section turning an eighth between levels
  const SP = [[506, 5, 0], [530, 4.9, 0], [553, 3.5, 1], [577, 4.1, 0], [604, 2.5, 1], [M118.tip, .95, 0]], sp = [], ring = ([y, r, o]) => Array.from({ length: 8 }, (_, i) => { const q = (i + .5) * Math.PI / 4, w = (i >> 1) % 2 === o ? 1 : .92; return [Math.cos(q + (o ? .16 : -.06)) * r * w, y, -38.6 + (y - 506) * .012 + Math.sin(q + (o ? .16 : -.06)) * r * w]; });
  for (let j = 0; j < SP.length - 1; j++){ const A = ring(SP[j]), C = ring(SP[j + 1]); for (let i = 0; i < 8; i++){ const u = (i + 1) % 8; sp.push([A[i], A[u], C[i]], [A[u], C[u], C[i]]); } }
  const spire = new THREE.MeshPhysicalMaterial({ color: 0x14253a, metalness: .6, roughness: .3, envMapIntensity: 1.2, emissive: 0xdfeaff, emissiveIntensity: 0 }); add(facets(sp, { cz: -38.2 }), spire, 'Merdeka118 spire');
  k.box(0, M118.tip - .3, -36.5, 1.5, .4, 1.5, '#1b2a38');
  const frame = k.mesh('Merdeka118 lines', { roughness: .4, metalness: .35 }); root.add(frame);

  // name of the bank that has its head office here, on both sides of the top block
  for (const q of [1, -1]){ const m = board('Maybank', 21, 6.2, '#93aec2', '#f7c51c', q * (W + .35), 538.5, 16, q * Math.PI / 2); m.rotation.y = q * Math.PI / 2; root.add(m); g.sign = [...(g.sign ?? []), m]; }

  // at night every long fold is drawn in white light, as in the 2024-26 photographs
  for (const [a, b, r] of EDGE) if (Math.abs(b[1] - a[1]) > 25) t.add(strut(a, b, r > .4 ? .7 : .4, r > .4 ? .7 : .4, 4), 0, 0, 0, '#f4f7ff');
  const neon = t.mesh('Merdeka118 night lines'); neon.material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); neon.castShadow = false; root.add(neon);
  const lamps = new Kit(); for (const [x, y, z] of [[0, M118.tip + .4, -36.5], [4, 604, -37.5], [-4, 604, -37.5], [33.5, 484, 0], [-33.5, 484, 0]]) lamps.add(new THREE.SphereGeometry(.7, 8, 6), x, y, z, '#ff2a1a');
  const beacons = lamps.mesh('Merdeka118 beacons'); beacons.material = new THREE.MeshBasicMaterial({ color: 0xff2a1a }); root.add(beacons);

  function setNight(on){ glass.emissiveIntensity = on ? .42 : 0; dark.emissiveIntensity = on ? .7 : 0; spire.emissiveIntensity = on ? .35 : 0; neon.visible = on; for (const m of [glass, dark]) m.envMapIntensity = on ? .5 : 1.25; for (const m of g.sign) m.material.emissiveIntensity = on ? .9 : 0; }
  function update(time){ beacons.visible = (time % 1.8) < 1; }
  setNight(false); return { group: root, setNight, update };
}

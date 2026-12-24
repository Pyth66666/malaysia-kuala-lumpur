// The places people in Banting look for: Klinik Zahara & Rosly, the police headquarters, the hospital front and Econsave.
// Positions from satellite pictures, looks from Street View (2024-26). Guesses: what is inside the clinic's front room, exact storey
// heights, and the lettering style of the Econsave boards.
import * as THREE from 'three';
import { Kit, board } from './kit.js';

const CL = { x: -29.6, z: 299, ry: 1.733 }, PO = { x: -893, z: 930, ry: 1.23 };
const at = (f, x, z) => [f.x + x * Math.cos(f.ry) + z * Math.sin(f.ry), f.z - x * Math.sin(f.ry) + z * Math.cos(f.ry)];
const wall = (f, x, z, w, d, h) => { const [a, b] = at(f, x, z); return { x: a, z: b, w, d, ry: f.ry, h }; };
// petrol stations: name, middle, size and heading of the canopy (OSM outline), then the roadside pylon
const FUEL = [['SHELL', 18.3, 72.7, 25.7, 20.4, 0.209, -1.0, 77.2, -2.914],
  ['PETRON', 414.8, -24.7, 19.1, 19.1, 0.209, 410.1, -44.5, 1.806],
  ['SHELL', 407.9, -93.5, 30.7, 22.5, 0.209, 389.3, -89.3, -2.916],
  ['PETRON', 150.8, 35.5, 23.7, 22.3, 0.192, 146.8, 18.6, 1.805],
  ['PETRONAS', -1002.9, 1373.1, 28.3, 23.8, -1.92, -978.2, 1383.2, -0.389],
  ['PETRONAS', 3138.9, -1567.3, 24.0, 13.0, -1.92, 3164.4, -1556.3, -0.408]];
export const townZones = FUEL.map(([, x, z, w, d, ry]) => { const f = { x, z, ry }; return { poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(f, a * (w / 2 + .4), b * (d / 2 + .4))), minY: 0 }; });
export const townSolids = [wall(CL, -3.1, -7.2, 12.4, 14.4, 8), wall(CL, 6.2, -10.8, 6.2, 7.2, 8), wall(PO, 0, 18, 74, 18, 11), wall(PO, 0, -20, 74, 14, 11), wall(PO, -30, 0, 14, 30, 11), wall(PO, 30, 0, 14, 30, 11)];
export const townClear = [[-24, 296, 17], [-870, 938, 46], [-850, 945, 40], [-888, 1140, 34], [468, 232, 26], [-893, 930, 44]];

// a board standing in a model's own frame: local x right, z to the front
const sign = (f, text, w, h, bg, fg, x, y, z, turn = 0, sub) => { const [a, b] = at(f, x, z); return board(text, w, h, bg, fg, a, y, b, f.ry + turn, sub); };
// hipped roof over a w x d plan, eaves at y = 0
function hip(w, d, r){ const a = w / 2, b = d / 2, i = Math.max(0, a - b), j = Math.max(0, b - a), P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-i, r, -j], [i, r, j]], T = w >= d ? [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]] : [[3, 2, 5], [2, 1, 4], [2, 4, 5], [1, 0, 4], [0, 3, 5], [0, 5, 4]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flatMap(t => t.flatMap(q => P[q])), 3)); g.computeVertexNormals(); return g; }

// Klinik Zahara & Rosly, 14 Jalan Cempaka: the end lot of a two-storey row, beside the back lane. White upper floor, a weathered
// concrete parapet, navy board over a glass front with teal doors. The front room is open, you can walk in.
export function clinic(out){
  const k = new Kit().at(CL.x, CL.z, CL.ry), glass = new Kit().at(CL.x, CL.z, CL.ry), teal = '#2f6f86', navy = '#1d2c4d', W = 6.2, X = 6.2, white = '#ebe9e3';
  k.box(-3.1, 0, -7.2, 12.4, 3.4, 14.4, '#dedad0'); k.box(X, 0, -10.8, W, 3.4, 7.2, '#dedad0'); k.box(0, 3.4, -7.2, 18.6, 3.3, 14.4, white); k.box(0, 6.7, -7.2, 18.6, 1.5, 14.4, '#a09a8e'); k.box(0, 6.62, -7.1, 18.9, .2, 14.8, '#c9c5ba');
  for (let i = 0; i < 24; i++) k.box(-9 + i * .78 + Math.sin(i * 7) * .2, 6.9 + Math.abs(Math.sin(i * 3.1)) * .5, .02, .12 + Math.abs(Math.sin(i * 5.3)) * .3, .8, .03, i % 3 ? '#8a847a' : '#7a756b');                                 // rain streaks on the parapet
  k.box(0, 3.32, .75, 18.9, .16, 1.7, '#c9c5ba'); k.box(0, 0, .8, 18.9, .16, 1.8, '#b9b4a8'); k.box(X, .16, .8, W, .03, 1.7, '#b0583f');                                                    // ledge, five-foot way, clay tiles at the clinic
  for (const [x, w] of [[-7.6, 2.1], [-4.3, 1.8], [-1.2, 2.4], [2.1, 2.3], [5.1, 1.9], [7.8, 1.6]]){ k.box(x, 4.95, .02, w + .16, 1.36, .06, '#d5d2c9'); k.box(x, 5.03, .05, w, 1.2, .05, '#3f474c'); for (let i = 1; i < 5; i++) k.box(x - w / 2 + i * w / 5, 5.03, .09, .04, 1.2, .04, '#c4c7c6'); }
  k.box(-7.2, .16, .03, 1.5, 2.7, .05, '#a9988a'); k.box(-6, 3.7, .06, 6, 1.15, .08, '#d9d6cd'); k.box(-.4, .5, .05, 5.6, .06, .05, '#c4bfb3');
  // the clinic lot: navy frame, glazing with an open door, waiting room behind
  k.box(X - 3, .16, .06, .5, 3.2, .3, navy); k.box(X + 2.95, .16, .06, .3, 3.2, .3, navy); k.box(X, 2.85, .06, W, .5, .3, navy);
  k.box(X, .16, -3.6, W, .04, 7.2, '#e6e8e6'); k.box(X, 3.2, -3.6, W, .1, 7.2, '#f2f2ee'); k.box(X + 3, .16, -3.6, .16, 3.1, 7.2, '#e9ebe9'); k.box(X - 2.95, .16, -3.6, .1, 3.1, 7.2, teal); k.box(X, .16, -7.12, W, 3.1, .1, '#dfe5e6');
  k.box(X - 2.86, 1.2, -4.2, .06, 1.15, 2.2, '#dfe9ec'); k.box(X - 2.7, 1.1, -4.2, .5, .06, 2.4, '#e9e4d8'); for (const z of [-1.6, -6.2]){ k.box(X - 2.86, .2, z, .08, 2.2, 1, '#285f75'); for (const [y, h] of [[.35, .7], [1.2, .95]]) k.box(X - 2.8, y, z, .04, h, .7, '#3a7d96'); }      // registration window and panelled doors
  for (let i = 0; i < 5; i++){ const z = -1.4 - i * .75; k.box(X + 2.45, .58, z, .5, .06, .62, '#3b4147'); k.box(X + 2.72, .64, z, .06, .55, .62, '#3b4147'); } k.box(X + 2.45, .3, -2.9, .08, .3, 3.6, '#aeb4b8'); k.cyl(X + 2.4, .2, -6.3, .28, .5, '#e9e4d8'); for (let i = 0; i < 9; i++) k.add(new THREE.ConeGeometry(.09, 1.3, 4), X + 2.4 + Math.sin(i * 2.2) * .25, 1.25, -6.3 + Math.cos(i * 2.2) * .25, '#2f6b3a', i, .45);
  glass.box(X - 1.75, .2, .04, 1.9, 2.62, .05, '#9fc4cf'); glass.box(X + 2.05, .2, .04, 1.4, 2.62, .05, '#9fc4cf'); glass.box(X - .7, .2, -.5, .05, 2.6, 1.05, '#9fc4cf'); k.box(X - 1.9, 1.5, .1, 1, .75, .02, '#f4f4f0'); for (const x of [X - .78, X + 1.32]) k.box(x, .16, .05, .07, 2.7, .1, '#d9dcdc');
  k.box(X + 1.2, .75, .12, .5, .34, .02, '#2f8a5b'); k.box(9.9, 0, 1.6, .8, 1.05, .8, '#2f9a52'); k.box(9.9, 1.05, 1.6, .86, .12, .86, '#237c40'); k.box(1.3, 0, 1.9, 1.7, .9, .8, '#e9eee9'); k.box(1.3, 2, 1.9, 1.9, .1, 1, '#35a869'); k.box(.5, .9, 1.9, .05, 1.1, .05, '#d9dcdc'); k.box(2.1, .9, 1.9, .05, 1.1, .05, '#d9dcdc');      // green bin, closed food stall next door
  const room = glass.mesh('ClinicGlass', { transparent: true, opacity: .28, roughness: .08, depthWrite: false }); room.castShadow = false;
  out.push(k.mesh('KlinikZaharaRosly'), room, sign(CL, 'KLINIK ZAHARA & ROSLY', 6.1, 1.25, '#2a2156', '#ffffff', X, 4.12, .3, 0, '14, JALAN CEMPAKA'), sign(CL, 'KLINIK ZAHARA & ROSLY', 4.4, .9, '#2a2156', '#ffffff', 9.38, 4.1, -2.6, Math.PI / 2));
}

// Ibu Pejabat Polis Daerah Kuala Langat, with Balai Polis Banting: three white storeys with royal blue panels around a court,
// grey hipped roofs, a gabled middle over the porch and a tall stepped tower at the north corner.
export function police(out, flag){
  const k = new Kit().at(PO.x, PO.z, PO.ry), dark = new Kit().at(PO.x, PO.z, PO.ry), white = '#f1f3f4', blue = '#24479c', grey = '#8b918d', trim = '#dfe3e6', H = 11.2;
  const wing = (x, z, w, d) => { k.box(x, 0, z, w, H, d, white); k.box(x, H, z, w + 1.6, .35, d + 1.6, trim); k.add(hip(w + 1.6, d + 1.6, Math.min(w, d) * .24), x, H + .35, z, grey); for (const y of [3.7, 7.4]) k.box(x, y, z, w + .3, .28, d + .3, trim); };
  wing(0, 18, 74, 18); wing(0, -20, 74, 14); wing(-30, 0, 14, 20); wing(30, 0, 14, 20);
  const windows = (x0, x1, z, dir) => { const n = Math.round((x1 - x0) / 3.4); for (let i = 0; i < n; i++) for (const y of [1, 4.7, 8.4]){ const u = x0 + (i + .5) * (x1 - x0) / n; dir ? dark.box(z, y, u, .1, 1.9, 2.3, '#33424f') : dark.box(u, y, z, 2.4, 1.9, .1, '#33424f'); } for (let i = 0; i <= n; i++){ const u = x0 + i * (x1 - x0) / n; dir ? k.box(z, 0, u, .35, H, .35, white) : k.box(u, 0, z, .35, H, .35, white); } };
  windows(-26, -9, 27.03); windows(9, 26, 27.03); windows(-37, 37, -27.03); windows(-26, 26, 37 - .0, 1); windows(-26, 26, -37, 1); windows(-22, 22, 8.97); windows(-22, 22, -12.97);
  for (const q of [-1, 1]){ const x = q * 31.5; k.box(x, 0, 24, 11.4, 12.6, 9, white); k.box(x, 12.6, 24, 12.2, .4, 9.8, trim); for (const w of [-1, 0, 1]) k.box(x + w * 3.5, .6, 28.56, 2.7, 11, .14, w ? blue : '#3a63c2'); for (const y of [3.4, 7.1]) dark.box(x, y - 1.7, 28.68, 9.2, 1.5, .06, '#33424f'); }
  // south pavilion: a small white lantern; north corner: the stepped tower
  k.box(-31.5, 13, 24, 7, 2.6, 7, white); k.box(-31.5, 15.6, 24, 8, .35, 8, trim); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(-31.5 + a * 2.2, 15.9, 24 + b * 2.2, .5, 2, .5, white); k.add(hip(6.4, 6.4, 1.7), -31.5, 17.9, 24, grey);
  let y = 13; for (const [w, h] of [[8.4, 3], [6.6, 3.4], [4.8, 3.6], [3.4, 3.2], [2.2, 2.6]]){ k.box(31.5, y, 24, w, h, w, white); for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) dark.box(31.5 + a * (w / 2 + .02), y + h * .22, 24 + b * (w / 2 + .02), a ? .06 : w * .5, h * .5, b ? .06 : w * .5, '#3a5fae'); k.box(31.5, y + h, 24, w + .9, .3, w + .9, trim); y += h + .3; } k.add(hip(3, 3, 1.4), 31.5, y, 24, blue); k.cyl(31.5, y + 1.2, 24, .07, 2.4, '#c9ced1');
  // middle: taller bay, stepped gable, porch on columns
  k.box(0, 0, 23, 17, 13.4, 10, white); k.box(0, 13.4, 23, 18, .4, 11, trim); k.box(0, 13.8, 23, 9, 2.2, 8, white); k.box(0, 16, 23, 10, .3, 9, trim); k.add(hip(9.6, 8.6, 1.8), 0, 16.3, 23, grey); for (const q of [-1, 1]) k.box(q * 6.4, 5.4, 28.1, 3, 7.2, .14, blue); dark.box(0, 6, 28.06, 8, 5.6, .1, '#33424f'); for (let i = -2; i <= 2; i++) k.box(i * 2, 6, 28.14, .16, 5.6, .1, white);
  k.box(0, 4.2, 32.5, 15, .5, 9.6, white); k.add(hip(16, 10.6, 2.6), 0, 4.7, 32.5, grey); for (const x of [-6.6, -2.4, 2.4, 6.6]) k.box(x, 0, 36.6, .8, 4.2, .8, white); k.box(0, 0, 32.5, 15, .2, 9.6, '#b9bcbc'); dark.box(0, .2, 28.1, 7, 3.2, .1, '#2a343c');
  // fence, gatehouse and flagpoles on the main-road side
  for (let i = -9; i <= 9; i++){ if (Math.abs(i) < 1) continue; k.box(i * 4.2, 0, 44, .8, 2.4, .8, white); k.box(i * 4.2, 2.4, 44, 1, .18, 1, trim); if (i !== 9 && i !== -1){ k.box(i * 4.2 + 2.1, 0, 44, 3.4, .6, .35, white); for (let q = 1; q < 9; q++) k.box(i * 4.2 + .4 + q * .38, .6, 44, .06, 1.5, .06, blue); k.box(i * 4.2 + 2.1, 2, 44, 3.4, .08, .08, blue); } }
  k.box(-8.5, 0, 41, 3, 2.8, 3, white); dark.box(-8.5, 1.1, 42.54, 2.2, 1, .06, '#33424f'); k.add(hip(4.6, 4.6, 1.5), -8.5, 2.8, 41, '#4b4f50');
  for (const [i, x] of [[0, 7], [1, 9.4], [2, 11.8]]){ k.cyl(x, 0, 40, .07, 9, '#d6d8da', .05, 6); if (i === 1){ const [a, b] = at(PO, x + 1, 40), f = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide, roughness: .9 })); f.position.set(a, 8.3, b); f.rotation.y = PO.ry; f.name = 'Flag'; out.push(f); } else k.box(x + 1, 7.8, 40, 2, 1, .03, i ? '#d9b02c' : '#24479c'); }
  k.box(18.9, 0, 44.2, 13.4, 3, .7, '#c9ced1');
  out.push(k.mesh('BalaiPolis'), dark.mesh('BalaiPolisGlass', { roughness: .2, metalness: .2 }), sign(PO, 'BALAI POLIS BANTING', 13, 2.4, '#1c3b8f', '#ffffff', 18.9, 1.7, 44.6, 0, 'IBU PEJABAT POLIS DAERAH KUALA LANGAT'), sign(PO, 'POLIS', 6.4, 1.5, '#1c3b8f', '#ffffff', 0, 14.95, 27.1), sign(PO, 'POLIS', 6.4, 1.5, '#1c3b8f', '#ffffff', 36.95 + .4, 12, 20, Math.PI / 2));
}

// Hospital Banting: the long pink-roofed street block is in the building data; here are the names and the emergency entrance
export function hospital(out){
  const k = new Kit(), F = { x: -927, z: 1163, ry: 1.198 }, E = { x: -898.5, z: 1129.2, ry: 1.198 };      // street wall of the main block; street wall of the porch
  k.at(E.x, E.z, E.ry); k.box(0, 3.5, 2.6, 13, .35, 5.6, '#c9302c'); for (const x of [-6, 6]) for (const z of [.6, 5]) k.box(x, 0, z, .3, 3.5, .3, '#f1f3f4'); k.box(0, 0, 2.6, 13, .1, 5.6, '#a9acab');
  k.at(F.x, F.z, F.ry); k.box(0, 6.9, -.2, 20, .25, .3, '#cfd4d8'); k.at(-871, 1150, F.ry); k.box(-3.4, 0, 0, .25, 4.2, .25, '#cfd4d8'); k.box(3.4, 0, 0, .25, 4.2, .25, '#cfd4d8');
  out.push(k.mesh('HospitalFront'), sign(F, 'HOSPITAL BANTING', 18, 2.1, '#1b5fae', '#ffffff', 0, 8.1, .1), sign(E, 'KECEMASAN & TRAUMA', 10, 1.2, '#c9302c', '#ffffff', 0, 4.4, 5.3, 0), sign({ x: -871, z: 1150, ry: F.ry }, 'HOSPITAL BANTING', 7, 1.7, '#ffffff', '#1b5fae', 0, 3.3, .16, 0, 'KEMENTERIAN KESIHATAN MALAYSIA'), sign({ x: -871, z: 1150, ry: F.ry }, 'HOSPITAL BANTING', 7, 1.7, '#ffffff', '#1b5fae', 0, 3.3, -.16, Math.PI, 'KEMENTERIAN KESIHATAN MALAYSIA'));
}

// Econsave: a 130 m green-roofed hall. White entrance front at the west end, on the car park, and a long side along Jalan Suasa
export function econsave(out){
  const W = { x: 474.6, z: 235.4, ry: -1.33 }, N = { x: 533.4, z: 199.9, ry: Math.PI + .241 }, k = new Kit().at(W.x, W.z, W.ry), red = '#d2232a';
  k.box(0, 0, .5, 38, 8.4, .8, '#f3f4f2'); k.box(0, 8.4, .5, 38.6, .4, 1.1, red); k.box(0, 3.7, 3, 24, .3, 5.4, red); for (const x of [-11, -4, 4, 11]) k.box(x, 0, 5.2, .35, 3.7, .35, '#e9ebea'); k.box(0, .1, .95, 18, 3.3, .1, '#34444c'); for (let i = -4; i <= 4; i++) k.box(i * 2, .1, 1.03, .1, 3.3, .06, '#dfe3e4');
  for (let i = 0; i < 9; i++) k.box(14 + i * .32, .25, 3.4, .1, .75, .8, '#a9b0b4'); k.at(462, 209, -1.33); for (const x of [-1.6, 1.6]) k.box(x, 0, 0, .3, 9, .3, '#c9ced1');
  const P = { x: 462, z: 209, ry: -1.33 };
  out.push(k.mesh('Econsave'), sign(W, 'ECONSAVE', 20, 3.4, red, '#ffe14a', 0, 6.3, .98), sign(N, 'ECONSAVE', 18, 3, red, '#ffe14a', 0, 5.2, .3), sign(P, 'ECONSAVE', 4.6, 2, red, '#ffe14a', 0, 7.8, .2, 0, 'BANTING'), sign(P, 'ECONSAVE', 4.6, 2, red, '#ffe14a', 0, 7.8, -.2, Math.PI, 'BANTING'));
}

// Petrol stations: an open canopy over the pumps, a small shop at the back and a tall name pylon at the road
export function fuel(out){
  const k = new Kit(), LOOK = { SHELL: ['#f7c600', '#d2232a', '#d2232a'], PETRON: ['#1d3c8f', '#d2232a', '#ffffff'], PETRONAS: ['#00a19a', '#ffffff', '#ffffff'] };
  for (const [name, x, z, w, d, ry, px, pz, pr] of FUEL){
    const [bg, band, fg] = LOOK[name], f = { x, z, ry }, P = { x: px, z: pz, ry: pr }; k.at(x, z, ry); k.box(0, 0, 0, w, .1, d, '#b4b6b4'); k.box(0, 5, 0, w, .9, d, '#f1f2f0');
    for (const q of [-1, 1]){ k.box(0, 5.05, q * d / 2, w + .2, .8, .16, bg); k.box(q * w / 2, 5.05, 0, .16, .8, d + .2, bg); k.box(0, 5.85, q * d / 2, w + .3, .14, .2, band); k.box(q * w / 2, 5.85, 0, .2, .14, d + .3, band); }
    const n = w > 24 ? 3 : 2; for (let i = 0; i < n; i++) for (const q of [-1, 1]){ const u = (i - (n - 1) / 2) * w / n, v = q * d * .24; k.box(u, 0, v, 1.3, .28, 4.6, '#d6d8d5'); k.box(u, .28, v, .5, 4.75, .5, '#e9ebea'); for (const s of [-1, 1]){ k.box(u, .28, v + s * 1.45, .75, 1.7, .95, '#f4f5f4'); k.box(u, 1.98, v + s * 1.45, .8, .3, 1, bg); k.box(u, 1.2, v + s * 1.45, .8, .45, .6, '#2b343b'); } }
    k.at(px, pz, pr); k.box(0, 0, 0, 2.5, 7.6, .5, bg); k.box(0, 7.6, 0, 2.7, .22, .7, band); k.box(0, 1, 0, 2.2, 3.4, .56, '#24292d');
    for (const t of [0, Math.PI]) out.push(sign(P, name, 2.3, 1.1, bg, fg, 0, 6.3, t ? -.28 : .28, t)); const L = Math.min(9, w * .4); for (const t of [0, Math.PI]) out.push(sign(f, name, L, .8, bg, fg, 0, 5.45, (t ? -1 : 1) * (d / 2 + .12), t));
  }
  out.push(k.mesh('PetrolStations'));
}

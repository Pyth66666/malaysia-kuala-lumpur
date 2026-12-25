// Banting's landmarks, placed from OSM and 2026 satellite pictures and shaped after photos (Street View Sep 2024, Wikimedia
// Commons). The Jambatan Banting deck itself comes from the road data (tools/cities.py `raised`).
// Known guesses: storey heights and the side the Stadium Jugra stand is on.
import * as THREE from 'three';
import { bus } from '../render/vehicles.js';
import { canvas, LITE } from '../render/util.js';
import { Kit, board } from './kit.js';
import { clinic, police, econsave, hospital, fuel, townZones, townSolids, townClear } from './banting_town.js';
import { buildJugra, isTrail, jugraClear, jugraSolids, jugraTrees, jugraZones } from './jugra.js';
import { buildSchools, schoolClear, schoolSolids, schoolTrees, schoolZones } from './banting_schools.js';
import { seeSites } from './parts.js';

const Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

const BAZAR = [[91, 215], [142.7, 214], [143.3, 246], [92, 247]], SHED = [[101, 246], [141.5, 246], [135.6, 263.7], [123.2, 263.7]];     // market hall and its rear annex
const UPTOWN = [[115.3, 150.7], [118.1, 168], [130.6, 166], [133.7, 185], [143, 183.5], [144, 190.1], [159.8, 187.6], [159.2, 184.2], [163, 183.7], [156.6, 144.1]];
const MOSQUE = { x: -1107, z: 354, ry: -.36 }, STAD = { x: 2005, z: -663, ax: .379, az: .925 };       // the mosque faces the qibla, 292.5° from north
const DATARAN = [[-865.2, 1195.6], [-857.2, 1216.6], [-749.1, 1254.6], [-696.2, 1103.4], [-800.5, 1064.8], [-816, 1073.3]];
export const zones = [{ poly: BAZAR, minY: 0 }, { poly: SHED, minY: 0 }, { poly: UPTOWN, minY: 0 }, { circle: [MOSQUE.x, MOSQUE.z, 27], minY: 0 },
  { circle: [-754, 1168, 22], minY: 0 }, { circle: [-765, 1193, 8], minY: 0 }, { circle: [1953, -640, 36], minY: 0 }, ...townZones, ...jugraZones, ...schoolZones];      // the real stage and grandstand, seen from above
export const trees = [[-1150, 300], [-1156, 318], [-1072, 384], [-1066, 366], [-1150, 392], ...jugraTrees, ...schoolTrees];
export const noTrees = [[MOSQUE.x, MOSQUE.z, 32], [-1100, 302, 34], [-814, 1196, 27], [-754, 1168, 18], [STAD.x, STAD.z, 62], [STAD.x + 27, STAD.z + 64, 52], [STAD.x - 27, STAD.z - 64, 52], [138, 166, 26], [44, 265, 42], [117, 231, 34], [-804, 1078, 18], [-866, 1134, 14], ...townClear, ...jugraClear, ...schoolClear];
export const solids = [{ x: 117, z: 231, w: 50, d: 31, ry: .02, h: 7 }, { x: MOSQUE.x, z: MOSQUE.z, w: 36, d: 30, ry: MOSQUE.ry, h: 10 }, { x: 1951, z: -641, w: 10, d: 58, ry: -.389, h: 9 }, ...townSolids, ...jugraSolids, ...schoolSolids];
export const ownWay = isTrail;

const arch = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI); s.lineTo(-r, 0); return new THREE.ShapeGeometry(s, 8); };
const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), LITE ? 20 : 36);
const onion = r => lathe([[r * .86, 0], [r * .99, r * .22], [r * 1.04, r * .5], [r * .98, r * .84], [r * .78, r * 1.16], [r * .46, r * 1.42], [r * .2, r * 1.62], [r * .06, r * 1.84], [0, r * 2]]);
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

const floor = new Kit(), FLOOR = .13;       // flat paving: lifted clear of the lawns, never casts a shadow

function flagTexture(){       // Jalur Gemilang
  const c = canvas(256, 128), g = c.getContext('2d'); for (let i = 0; i < 14; i++){ g.fillStyle = i % 2 ? '#fff' : '#cc0001'; g.fillRect(0, i * 128 / 14, 256, 128 / 14 + 1); } g.fillStyle = '#010066'; g.fillRect(0, 0, 128, 73.2); g.fillStyle = '#ffcc00';
  g.beginPath(); g.arc(50, 36.6, 25, 0, 7); g.fill(); g.fillStyle = '#010066'; g.beginPath(); g.arc(58, 36.6, 21.5, 0, 7); g.fill(); g.fillStyle = '#ffcc00'; g.beginPath(); for (let i = 0; i < 28; i++){ const a = i * Math.PI / 14, r = i % 2 ? 9 : 20; g.lineTo(82 + Math.sin(a) * r, 36.6 - Math.cos(a) * r); } g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Masjid At-Taqwa: cream two-storey hall with a frieze of arches, gilded onion dome, white minaret, green awnings
function mosque(out){
  const k = new Kit().at(MOSQUE.x, MOSQUE.z, MOSQUE.ry), dark = new Kit().at(MOSQUE.x, MOSQUE.z, MOSQUE.ry), gold = new Kit().at(MOSQUE.x, MOSQUE.z, MOSQUE.ry), W = 36, D = 30, H = 9.4, cream = '#eadfc3', white = '#f5f1e6', green = '#2f8a5b';
  k.box(0, -.4, 0, W + 7, .85, D + 7, '#cfc9ba'); k.box(0, .45, 0, W, H, D, cream);
  for (const [len, off, ry] of [[W, D / 2, 0], [W, D / 2, Math.PI], [D, W / 2, Math.PI / 2], [D, W / 2, -Math.PI / 2]]){      // four fronts
    const n = Math.round(len / 4.5), s = len / n, R = (x, z) => [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    for (let i = 0; i < n; i++){ const u = (i + .5) * s - len / 2, put = (K, g, y, o, c) => { const [x, z] = R(u, off + o); K.add(g, x, y, z, c, ry); };
      put(k, arch(3.5, 4.35), .5, .06, white); put(dark, arch(2.9, 4.0), .5, .11, '#31413c'); put(k, arch(3.1, 3.3), 5.5, .06, white); put(dark, arch(2.5, 2.95), 5.6, .11, '#38504a');
      const [mx, mz] = R(u, off + .16); k.box(mx, .5, mz, ry % Math.PI ? .1 : .12, 3.9, ry % Math.PI ? .12 : .1, white); k.box(mx, 5.6, mz, .12, 2.8, .12, white); }
    for (let i = 0; i <= n; i++){ const [x, z] = R(i * s - len / 2, off + .12); k.box(x, .45, z, .55, H + .5, .55, white); }
    for (let i = 0; i < n * 3; i++){ const [x, z] = R((i + .5) * s / 3 - len / 2, off + .2); k.add(arch(s / 3 - .25, 1.15), x, H + .75, z, white, ry); }                 // arched crest of the frieze
    const [bx, bz] = R(0, off + .15); k.box(bx, 4.95, bz, len + .7, .35, .5, white, ry); k.box(bx, H + .3, bz, len + .9, .5, .7, white, ry);
    const [ax, az] = R(0, off + 1.9); k.box(ax, 3.55, az, len * .72, .12, 3.6, green, ry, .16); for (const q of [-1, 0, 1]){ const [px, pz] = R(q * len * .34, off + 3.4); k.box(px, .4, pz, .12, 2.9, .12, '#d9d9d4'); }      // green awnings
  }
  k.box(0, H + .45, 0, W - .6, .3, D - .6, '#d3cfc4'); k.cyl(0, H + .7, 0, 7.4, 1.1, white, 7.4, 8); k.cyl(0, H + 1.8, 0, 6.3, 2.2, cream, 6.3, 24);
  for (let i = 0; i < 16; i++){ const a = i * Math.PI / 8; dark.add(arch(1.1, 1.6), Math.sin(a) * 6.36, H + 2.05, Math.cos(a) * 6.36, '#3a4b46', a); }
  gold.add(onion(6.3), 0, H + 4, 0, '#d8ac3c'); gold.cyl(0, H + 16.2, 0, .1, 2.4, '#e3bf55'); gold.add(new THREE.TorusGeometry(.5, .1, 6, 16, 4.6), 0, H + 19, 0, '#e3bf55', 0, 0, 2.4);
  // minaret at the front corner
  const mx = W / 2 + 4.6, mz = -D / 2 - 1.5; k.box(mx, -.4, mz, 5, 2, 5, cream); k.box(mx, 1.6, mz, 3.5, 21, 3.5, white); for (const y of [6.5, 12, 17.5]) k.box(mx, y, mz, 3.9, .35, 3.9, cream); for (const a of [0, 1, 2, 3]) for (const y of [2.2, 7.6, 13.1, 18.4]) dark.add(arch(1.1, 3.3), mx + Math.sin(a * Math.PI / 2) * 1.77, y, mz + Math.cos(a * Math.PI / 2) * 1.77, '#4a5a55', a * Math.PI / 2);
  k.box(mx, 22.6, mz, 5, .4, 5, cream); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(mx + a * 1.5, 23, mz + b * 1.5, .45, 3.2, .45, white); for (const [w, d, x, z] of [[4.7, .12, 0, 2.3], [4.7, .12, 0, -2.3], [.12, 4.7, 2.3, 0], [.12, 4.7, -2.3, 0]]) k.box(mx + x, 23, mz + z, w, .95, d, white); k.box(mx, 26.2, mz, 4.3, .45, 4.3, cream); gold.add(onion(1.55), mx, 26.65, mz, '#d8ac3c'); gold.cyl(mx, 29.6, mz, .05, 1.2, '#e3bf55');
  // car park between the mosque and the main road, with its green arched gate on yellow columns
  const lot = floor.at(-1100, 303, -.2, FLOOR); lot.box(0, .02, 0, 62, .1, 44, '#5b5c5e'); for (const z of [-15, -2, 11]) for (let i = -10; i <= 10; i++) lot.box(i * 2.8, .125, z, .12, .015, 5, '#e6e4da');
  k.at(-1123, 279, -.2); for (const q of [-1, 1]){ k.box(q * 4.6, 0, 0, 1, 5.2, 1, '#e8bd3e'); k.box(q * 4.6, 5.2, 0, 1.3, .3, 1.3, white); } k.add(new THREE.TorusGeometry(4.6, .42, 8, 24, Math.PI), 0, 5.2, 0, green); k.box(0, 5.3, 0, 9.2, .9, .4, green);
  const poles = new Kit().at(-1100, 303, -.2), flags = [], tex = flagTexture(), fm = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .9 }); for (let i = 0; i < 9; i++){ poles.cyl(-14 + i * 5, 0, -22.6, .05, 6.4, '#d6d8da', .05, 6); const v = new THREE.Vector3(-14 + i * 5 + .92, 5.7, -22.6).applyMatrix4(poles.f), f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .9), fm); f.position.copy(v); f.rotation.y = -.2 + Math.sin(i * 2.1) * .3; f.name = 'Flag'; flags.push(f); }
  out.push(k.mesh('MasjidAtTaqwa'), dark.mesh('MasjidArches', { roughness: .25 }), gold.mesh('MasjidGold', { metalness: .75, roughness: .3 }), poles.mesh('FlagPoles'), ...flags, board('MASJID AT-TAQWA', 8.4, .8, '#2f8a5b', '#fff6d8', -1123 - .3 * Math.sin(.2), 5.75, 279 - .3, Math.PI - .2)); return flags;
}

// Bazar Banting: yellow market hall with blue trim, a red-brown entrance and three red roof lights. Beside it the white tents of Uptown.
function bazar(out, signs){
  const k = new Kit().at(117, 231, .02), y = '#e9bb4a', blue = '#2f62a6', red = '#8c4334', W = 50, D = 31; k.box(0, 0, 0, W, 6.4, D, y); k.box(0, 6.4, 0, W + 2.6, .5, D + 2.6, blue); k.box(0, 6.9, 0, W + 1.6, .25, D + 1.6, '#a9b0b4');
  for (const x of [-12, 0, 12]){ k.box(x, 7.1, 0, 5.4, 1.2, 10, '#c9ccca'); k.add(new THREE.CylinderGeometry(.01, 4.1, 1.7, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 1.75), x, 9.1, 0, red); }
  for (let i = -5; i <= 5; i++) for (const q of [-1, 1]){ k.box(i * 4.5, 0, q * (D / 2 + .1), .5, 6.4, .5, '#f3dc9c'); if (Math.abs(i) > 1 || q > 0) k.box(i * 4.5 + 2.2, 2.9, q * (D / 2 + .05), 3, 1.7, .2, '#44525c'); }
  k.box(0, 0, -D / 2 - 2.2, 12, 5.4, 4.4, red); k.box(0, .1, -D / 2 - 4.45, 6.4, 3.6, .15, '#262a2c'); k.box(0, 5.4, -D / 2 - 2.2, 13, .4, 5.4, blue); k.box(6, 0, 24, 13, 4.6, 16, y); k.box(6, 4.6, 24, 14, .35, 17, blue);
  k.at(0, 0); k.cyl(172, 0, 214, .22, 13, '#9aa3a8', .22, 8); for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) k.cyl(172 + a, 0, 214 + b, .14, 13, '#9aa3a8', .14, 6); k.cyl(172, 13, 214, 2.6, 3.4, '#d5d9da', 2.6, 18); k.cyl(172, 16.4, 214, 2.7, .9, '#b9c0c3', .2, 18);      // water tower
  const s = board('BAZAR BANTING', 9.6, 1.5, '#2f62a6', '#ffffff', 117 - .1, 4.6, 231 - D / 2 - 4.6, Math.PI + .02); signs.push(s); out.push(k.mesh('BazarBanting'), s);
  const t = new Kit(), stall = new Kit(), roof = new THREE.ConeGeometry(4.35, 1.9, 4, 1, true).rotateY(Math.PI / 4), a = -.158, c = Math.cos(a), n = Math.sin(a), goods = ['#c23b32', '#3f7f46', '#d99a2b', '#3d6fa8', '#b9b2a2'];
  let i = 0; for (let u = -28; u <= 28; u += 6.2) for (let v = -28; v <= 28; v += 7.4){ const x = 138 + u * c - v * n, z = 166 + u * n + v * c; if (!inPoly(UPTOWN, x, z)) continue; i++; t.at(x, z, -a); t.add(roof, 0, 3.55, 0, '#f6f6f3'); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.box(p * 2.95, 0, q * 2.95, .08, 2.65, .08, '#c9ced1'); for (const q of [-1, 1]) t.box(0, 2.42, q * 3.03, 6.1, .32, .03, '#f1f1ee');
    stall.at(x, z, -a); stall.box(0, 0, 1.4, 4.6, .85, 1, '#8b8f92'); stall.box(0, .85, 1.4, 4.2, .28, .8, goods[i % 5]); if (i % 2) stall.box(-1.6, 0, -1.2, 1, .75, 1, '#c9382f'); }
  out.push(t.mesh('UptownTents', { roughness: .7 }), stall.mesh('UptownStalls'));
}

// Hentian Banting: a long shelter beside Jalan Suasa and a row of red buses in marked bays
function station(out){
  const k = new Kit().at(42, 276, .2), L = 62; k.box(0, -.1, 0, L + 3, .28, 5.6, '#b9b6ac'); k.box(0, 3.5, 0, L, .16, 6.2, '#e9ebea', 0, .05); k.box(0, 3.3, 3.1, L, .4, .12, '#c8202b'); for (let i = 0; i <= 10; i++) k.box(i * L / 10 - L / 2, .1, -1, .16, 3.4, .16, '#8b9296'); for (let i = 0; i < 9; i++) k.box(i * L / 10 - L / 2 + L / 15 + 2, .18, -.4, 3.2, .5, .5, '#3d6fa8');
  k.at(38, 254, .2); floor.at(38, 254, .2, FLOOR); floor.box(0, .02, 0, 60, .1, 20, '#64666a'); for (let i = -6; i <= 6; i++) floor.box(i * 4.4, .13, 0, .14, .015, 13, '#e2b93a', .35);
  const { geo, map } = bus(), im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: .4, metalness: .1, vertexColors: true }), 7), m = new THREE.Matrix4(); im.name = 'ParkedBuses'; im.castShadow = true; im.frustumCulled = false;
  [-5, -4, -3, -1, 0, 2, 4].forEach((s, i) => { m.compose(new THREE.Vector3((s + .5) * 4.4, 1.6, 0), new THREE.Quaternion().setFromAxisAngle(Y, .35), ONE).premultiply(k.f); im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(i === 4 ? 0xf0eee8 : 0xc8202b)); });
  out.push(k.mesh('HentianBanting'), im, board('HENTIAN BANTING', 9, 1.1, '#1d4f9c', '#ffffff', 42 - 3.3 * Math.sin(.2), 4.2, 276 - 3.3, Math.PI + .2, 'KUALA LANGAT'));
}

// Dataran Banting: winding paths, three round plazas, skate park, playground, huts and a shell-roofed stage, all placed from the
// satellite picture. The letters stand where OSM has them, facing the junction.
function square(out, signs){
  const k = new Kit(), pink = '#c08a78', stone = '#c9c3b6';
  const path = (P, w = 3, col = pink) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.ceil(c.getLength() / 2.2); for (let i = 0; i < n; i++){ const a = c.getPoint(i / n), b = c.getPoint((i + 1) / n), dx = b.x - a.x, dz = b.z - a.z; floor.at((a.x + b.x) / 2, (a.z + b.z) / 2, -Math.atan2(dz, dx), FLOOR); floor.box(0, 0, 0, Math.hypot(dx, dz) + .5, .1, w, col); } };
  const disc = (x, z, r, col, rim) => { floor.at(x, z, 0, FLOOR); if (rim) floor.cyl(0, 0, 0, r + 1.4, .11, rim, r + 1.4, 36); floor.cyl(0, 0, 0, r, .125, col, r, 36); };
  path([[-814, 1108], [-812.3, 1097.2], [-810.3, 1090.3], [-796.6, 1086.4], [-776.9, 1089.3], [-766, 1096]]); path([[-758, 1099], [-750.4, 1102.1], [-727.7, 1108], [-713, 1111.4], [-721.8, 1124.7], [-730.7, 1132.6], [-733.6, 1152.3], [-737.6, 1183.7]]); path([[-760, 1090], [-754.5, 1079]], 2.4);
  path([[-814.3, 1111.9], [-830, 1125.7], [-833.5, 1136.5], [-833.9, 1152.3], [-847.7, 1170], [-850.1, 1187.7]]); path([[-833.9, 1152.3], [-826.1, 1160.1], [-819.2, 1172.9], [-812, 1176]]); path([[-772, 1180.8], [-759.2, 1176.8], [-739.5, 1183.7], [-738.6, 1197.5], [-750.4, 1215.2], [-749.4, 1225]]); path([[-813.3, 1140], [-808, 1156]], 2);
  disc(-763.1, 1098.2, 9.5, pink); disc(-837.9, 1127.7, 7, pink); disc(-802.9, 1104.1, 4.6, '#7d6a58', stone); disc(-776.9, 1185.7, 6.5, pink); disc(-750.4, 1117.8, 9, '#d8cdb2');
  disc(-806, 1167, 9, stone, pink); disc(-801.5, 1193.6, 10.5, stone, pink); disc(-784.4, 1165, 8, stone, pink); floor.at(-804, 1180, .16, FLOOR); floor.box(0, 0, 0, 11, .12, 12, stone);
  { const sh = new THREE.Shape(); [[-833.9, 1170], [-817.2, 1177.8], [-822.1, 1191.6], [-816.2, 1203.4], [-802.5, 1211.3], [-810.3, 1227], [-830, 1217.2], [-846.7, 1201.4], [-837.9, 1177.8]].forEach(([x, z], i) => sh[i ? 'lineTo' : 'moveTo'](x, -z)); floor.at(0, 0, 0, FLOOR); floor.add(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), 0, .115, 0, '#cfcabd');      // skate park
    k.at(-830, 1196, .4); k.add(new THREE.CylinderGeometry(3, 3, 8, 16, 1, false, 0, Math.PI / 2), -5, 0, 0, '#b9b5aa', 0, Math.PI / 2); for (const [x, z, w, d, r] of [[3, 4, 5, 2.4, .3], [6, -3, 4, 2, -.25], [-1, 10, 6, 1.2, 0]]) k.box(x, 0, z, w, .55, d, '#a9a59a', 0, 0, r * .4); k.box(1, .5, -8, 6, .07, .07, '#8b9296'); k.box(-1.9, 0, -8, .07, .5, .07, '#8b9296'); k.box(3.9, 0, -8, .07, .5, .07, '#8b9296'); }
  for (const [x, z] of [[-813.3, 1138.5], [-768.1, 1172.9], [-746.4, 1217.2]]){ k.at(x, z, .3); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(a * 1.9, 0, b * 1.9, .2, 2.6, .2, '#e9e4d6'); k.add(new THREE.ConeGeometry(3.7, 1.7, 4).rotateY(Math.PI / 4), 0, 3.45, 0, '#c4513a'); k.box(0, .4, 0, 2.6, .12, .6, '#8a6a4c'); }      // red-roofed huts
  k.at(-754, 1168, -Math.PI / 2 - .15); k.box(0, 0, 0, 20, 1.1, 11, '#c9c5ba'); k.box(0, 1.1, -4.6, 18, 5, .4, '#e9e4d6'); for (let i = 0; i < 4; i++) k.box(0, 0, 5.9 + i * .45, 9, 1.1 - i * .27, .5, '#b5b1a6'); k.add(new THREE.SphereGeometry(11.5, 28, 10, 0, Math.PI, 0, Math.PI / 2).rotateY(Math.PI).scale(1, .72, .95), 0, 1.1, 4.8, '#f2f3f1');      // half dome, open to the skating floor
  const cols = ['#d9442f', '#2f7fd1', '#f0b928', '#3aa655']; k.at(-782, 1121, .3); floor.at(-782, 1121, .3, FLOOR); floor.box(0, 0, 0, 20, .1, 14, '#5e8f6a'); for (let i = 0; i < 4; i++){ const x = i * 4.6 - 7; k.box(x, 0, -2, .2, 3, .2, cols[i]); k.box(x + 1.8, 0, -2, .2, 3, .2, cols[i]); k.box(x + .9, 1.6, -2, 2, .15, 2, cols[(i + 1) % 4]); k.add(new THREE.ConeGeometry(1.7, 1.1, 4).rotateY(Math.PI / 4), x + .9, 3.5, -2, cols[(i + 2) % 4]); k.box(x + .9, .85, 1.1, .9, .1, 4, cols[(i + 3) % 4], 0, .42); }
  k.at(0, 0); for (const [x, z] of [[-842, 1206], [-752, 1240], [-712, 1115], [-803, 1078]]){ k.cyl(x, 0, z, .22, 16, '#aab0b4', .14, 8); k.box(x, 16, z, 2.6, 1.2, .4, '#dfe3e4', Math.atan2(-785 - x, 1165 - z)); }
  // I ❤ BANTING: white strokes 2.2 m high, red heart, on a blue and yellow planter with a black and white kerb
  const f = { x: -804, z: 1077, ry: Math.PI + .48 }; k.at(f.x, f.z, f.ry); for (let i = 0; i < 26; i++) k.box(i * .8 - 10, 0, 1.75, .8, .3, .3, i % 2 ? '#1c1d1f' : '#f3f3f0'); k.box(0, 0, 0, 20.8, .8, 3.2, '#2766ad'); k.box(0, .8, 0, 21, .22, 3.4, '#f0bd2e'); k.box(0, 1.02, 0, 20.2, .1, 2.6, '#5f8a3f');
  const G = { I: [[0, 0, 0, 2]], B: [[0, 0, 0, 2], [0, 2, .75, 2], [.75, 2, 1, 1.75], [1, 1.75, 1, 1.3], [1, 1.3, .75, 1.05], [0, 1.05, .75, 1.05], [.75, 1.05, 1.1, .75], [1.1, .75, 1.1, .3], [1.1, .3, .8, 0], [.8, 0, 0, 0]], A: [[0, 0, .6, 2], [.6, 2, 1.2, 0], [.25, .7, .95, .7]], N: [[0, 0, 0, 2], [0, 2, 1.15, 0], [1.15, 0, 1.15, 2]], T: [[0, 2, 1.2, 2], [.6, 2, .6, 0]], G: [[1.1, 1.65, .8, 2], [.8, 2, .3, 2], [.3, 2, 0, 1.65], [0, 1.65, 0, .35], [0, .35, .3, 0], [.3, 0, .85, 0], [.85, 0, 1.1, .3], [1.1, .3, 1.1, .9], [1.1, .9, .6, .9]] };
  const glyph = (ch, x) => { for (const [x0, y0, x1, y1] of G[ch]){ const L = Math.hypot(x1 - x0, y1 - y0) + .34; k.add(new THREE.BoxGeometry(L, .34, .5), x + (x0 + x1) / 2, 1.3 + (y0 + y1) / 2, 0, '#fbfbf8', 0, 0, Math.atan2(y1 - y0, x1 - x0)); } };
  glyph('I', -8.6); 'BANTING'.split('').reduce((x, ch) => { glyph(ch, x); return x + (ch === 'I' ? .85 : 1.85); }, -4); const h = new THREE.Shape(); h.moveTo(0, 0); h.bezierCurveTo(-1.9, 1.2, -1.5, 2.5, -.65, 2.4); h.bezierCurveTo(-.2, 2.35, 0, 2, 0, 1.8); h.bezierCurveTo(0, 2, .2, 2.35, .65, 2.4); h.bezierCurveTo(1.5, 2.5, 1.9, 1.2, 0, 0); k.add(new THREE.ExtrudeGeometry(h, { depth: .5, bevelEnabled: false, curveSegments: 10 }), -6.3, 1.1, -.25, '#d3202a');
  out.push(k.mesh('DataranBanting'));
}

// Stadium Jugra (Telok Datok, 1984): worn 400 m track, one roofed stand, open terraces, floodlights and a stone perimeter wall
function stadium(out, signs){
  const ry = Math.atan2(STAD.ax, STAD.az), k = new Kit().at(STAD.x, STAD.z, ry), S = 42.2, ring = (r0, r1, col, y) => { const s = new THREE.Shape(), o = (p, r, d) => { p.moveTo(r, -S); p.lineTo(r, S); p.absarc(0, S, r, 0, Math.PI, d); p.lineTo(-r, -S); p.absarc(0, -S, r, Math.PI, Math.PI * 2, d); }; o(s, r1, false); if (r0){ const q = new THREE.Path(); o(q, r0, false); s.holes.push(q); } floor.add(new THREE.ShapeGeometry(s, 24).rotateX(-Math.PI / 2), 0, y, 0, col); };
  floor.at(STAD.x, STAD.z, ry, FLOOR); ring(0, 36.5, '#4b6d34', .1); ring(36.5, 46.3, '#9c5a45', .11); for (let i = 1; i < 8; i++) ring(36.5 + i * 1.22 - .04, 36.5 + i * 1.22 + .04, '#d9cfc4', .125);
  const line = (x, z, w, d) => floor.box(x, .115, z, w, .012, d, '#e6eadf'); line(-31, 0, .12, 100); line(31, 0, .12, 100); for (const z of [-50, 0, 50]) line(0, z, 62, .12); for (const q of [-1, 1]){ line(0, q * 33.5, 40, .12); line(-20, q * 41.7, .12, 16.5); line(20, q * 41.7, .12, 16.5); for (const x of [-3.66, 3.66]) k.box(x, 0, q * 50, .12, 2.44, .12, '#f4f4f0'); k.box(0, 2.44, q * 50, 7.4, .12, .12, '#f4f4f0'); }
  for (let i = 0; i < 8; i++){ k.box(-51 - i * .85, 0, 0, .9, .5 + i * .45, 58, i % 2 ? '#b9b3a6' : '#c8c2b5'); k.box(51 + i * .85, 0, 0, .9, .4 + i * .32, 74, '#aaa598'); } for (let i = 0; i <= 6; i++){ k.box(-58.6, 0, i * 9.4 - 28.2, .4, 9, .4, '#d9d5c9'); } k.box(-54.2, 9, 0, 11, .3, 61, '#7f9aa6', 0, 0, -.09); k.box(-58.8, 0, 0, .3, 6, 58, '#d8cfb8');
  for (const [x, z] of [[-60, -62], [60, -62], [60, 62], [-60, 62]]){ k.cyl(x, 0, z, .55, 26, '#9aa1a5', .3, 8); k.box(x, 26, z, 5, 3, .5, '#e3e6e6', Math.atan2(-x, -z), .25); }
  const n = 64, P = i => { const a = i / n * Math.PI * 2; return [Math.cos(a) * 68, Math.sin(a) * 68 + Math.sign(Math.sin(a)) * 40]; }; for (let i = 0; i < n; i++){ if (i === 15 || i === 16) continue; const [x0, z0] = P(i), [x1, z1] = P(i + 1), L = Math.hypot(x1 - x0, z1 - z0); k.box((x0 + x1) / 2, 0, (z0 + z1) / 2, L, 2.2, .35, '#8d877b', -Math.atan2(z1 - z0, x1 - x0)); }
  out.push(k.mesh('StadiumJugra'));
}

export function build({ groundAt, ways }){
  floor.p.length = floor.n.length = floor.c.length = 0; const parts = [], signs = [], flags = mosque(parts); bazar(parts, signs); station(parts); square(parts, signs); stadium(parts, signs); clinic(parts); police(parts, flagTexture()); econsave(parts); hospital(parts); fuel(parts);
  parts.push(board('JAMBATAN BANTING', 7, 1.5, '#1d4f9c', '#ffffff', 822, 4.4, -167, -1.75, 'SUNGAI LANGAT'));
  const posts = new Kit(); posts.box(822.5, 0, -163.9, .16, 5.1, .16, '#8b9296'); posts.box(821.4, 0, -170.1, .16, 5.1, .16, '#8b9296'); parts.push(posts.mesh('SignPosts'));
  const paving = floor.mesh('LandmarkPaving', { roughness: .95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); paving.castShadow = false; parts.push(paving);
  const group = new THREE.Group(); group.name = 'BantingLandmarks'; group.userData.noDrape = true; group.add(...parts);                       // the town is level: everything stands at y = 0
  const lit = parts.filter(m => m.name.startsWith('Sign ')).map(m => m.material), gold = parts.find(m => m.name === 'MasjidGold').material, glow = parts.find(m => m.name === 'MasjidArches').material; gold.emissive.set('#c98a1c'); gold.emissiveIntensity = 0; glow.emissive.set('#ffcf86'); glow.emissiveIntensity = 0;
  const jugra = buildJugra({ groundAt, ways }), schools = buildSchools(), sites = [...jugra.sites, ...schools]; for (const s of sites) s.traverse(o => { if (o.name.startsWith('Sign ')) lit.push(o.material); });
  return { rigs: [{ update: (t, p) => { seeSites(sites, p); jugra.update(t); }, setNight: jugra.setNight }, { group, setNight(on){ for (const m of lit) m.emissiveIntensity = on ? .75 : 0; gold.emissiveIntensity = on ? .35 : 0; glow.emissiveIntensity = on ? .55 : 0; }, update(t){ flags.forEach((f, i) => { f.rotation.y = -.2 + Math.sin(t * 1.7 + i * 2.1) * .28; }); } }], groups: [group, ...sites] };
}

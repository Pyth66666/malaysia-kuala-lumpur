// The Twin Towers' neighbours: Grand Hyatt (Menara Darussalam), Menara Permata Sapura, EQ, Menara Prestige, Avenue K and Wisma Central.
// Outlines and heights are from OpenStreetMap, looks from photographs (the architects' own pages and street views).
import * as THREE from 'three';
import { Site, around, right, slab, band, inside, LITE } from './arch.js';
import { board } from './kit.js';
import { strut } from './geom.js';
import { facets, glassWall, panels, skin, shell, scaled, middle, tileMesh, finishSite, flag } from './modern.js';

const HYATT = [[42.8, 445.1], [88.4, 439.2], [93.5, 479.1], [48, 485]];
const SAPURA = [[253.6, 527.8], [265.7, 527.6], [277.9, 517], [277, 478.5], [234.4, 480.5], [182.2, 472.9], [167.8, 527.3], [173.8, 540.5], [219.9, 539.5], [219.7, 528.5]];
const EQ = [[-268.7, 523.8], [-231, 541.7], [-193.4, 559.7], [-177.9, 527.3], [-236.9, 499.2], [-239.8, 505.4], [-256.2, 497.6]];
const PRESTIGE = [[-254.8, 271.9], [-240.7, 258], [-224.6, 241.8], [-209.3, 228.1], [-193.2, 215.1], [-195.8, 211.6], [-201.8, 205.6], [-206.6, 202], [-213.2, 200.3], [-217.8, 201.8], [-227.9, 209.7], [-240.5, 222.1], [-258.9, 242.3], [-270.5, 255.9]];
const PRESTIGE_ALL = [[-269.5, 287.4], [-254.8, 271.9], ...PRESTIGE.slice(1), [-284.9, 272.7]];
const AVENUE = [[132.8, -151], [154.6, -145.6], [180, -142.8], [192.4, -142.9], [204, -143.4], [214.5, -144.2], [224.7, -145.7], [234.7, -147.6], [244.2, -150.5], [252.5, -153], [261.5, -156.4], [270.2, -161.3], [277.1, -166.9], [281.7, -173.2], [284.9, -179.4], [285.2, -185.4], [280.4, -189.6], [273, -192.8], [272.5, -201.9], [270.3, -210.4], [265.5, -218.5], [258.1, -224], [247.1, -224.8], [232.3, -222.2], [192, -217.8], [161.2, -214.8], [144.2, -216.4], [130.3, -221.6], [124.7, -213.6], [122.6, -204.4], [140.7, -197.6], [132.7, -171.7], [128.6, -157.6], [129, -153]];
const CENTRAL = [[312, -20.7], [386.6, -45.2], [335.1, -138.1], [275.4, -108.9]];
const zone = (P, o) => ({ poly: scaled(P, 1.004), minY: -99, ...o });
export const NEXT_ZONES = [zone(HYATT), zone(SAPURA), zone(EQ), zone(PRESTIGE_ALL), zone(AVENUE, { maxY: 45 }), zone(CENTRAL)];      // maxY: K Residence stands in Avenue K's outline and stays
const bx = (x, z, w, d, ry, h) => ({ x, z, w, d, ry, h });
export const NEXT_SOLIDS = [bx(68, 462, 46, 40, .13, 60), bx(247, 503, 60, 48, 0, 60), bx(197, 506, 54, 62, 0, 60), bx(-223, 529, 82, 40, -.44, 60), bx(-232, 236, 28, 82, -.75, 60), bx(205, -182, 140, 76, 0, 30), bx(327, -78, 70, 98, -.5, 45)];
export const NEXT_CLEAR = [[68, 462, 34], [250, 503, 36], [198, 507, 38], [-245, 520, 28], [-205, 538, 28], [-222, 220, 26], [-248, 250, 26], [150, -182, 40], [205, -182, 42], [250, -186, 38], [340, -62, 40], [320, -100, 40]];

// a tower whose walls lean: outline A at y0, outline B at the top with a height for every corner; walls and roof as flat triangles
const leaning = (A, B, y0, tops) => { const wall = [], n = A.length, lo = A.map(([x, z]) => [x, y0, z]), hi = B.map(([x, z], i) => [x, tops[i], z]); for (let i = 0; i < n; i++){ const j = (i + 1) % n; wall.push([lo[i], lo[j], hi[j]], [lo[i], hi[j], hi[i]]); } const T = THREE.ShapeUtils.triangulateShape(B.map(([x, z]) => new THREE.Vector2(x, z)), []); return { wall, roof: T.map(t => t.map(i => hi[i])), lo, hi }; };
// f(t, out) → a point on the edge a-b, and its facing
const edge = (x, z, u, v) => { const L = Math.hypot(u - x, v - z), ex = (u - x) / L, ez = (v - z) / L; return { L, ry: -Math.atan2(ez, ex), at: (s, o = 0) => [x + ex * s - ez * o, z + ez * s + ex * o] }; };
// which way is out: the kit turns outlines clockwise or not, so ask the outline
const sides = (P, f, min = 1) => around(P, (x, z, u, v, i) => { const e = edge(x, z, u, v), [a, b] = e.at(e.L / 2, .4), s = inside(P, a, b) ? -1 : 1; f({ L: e.L, ry: e.ry, face: s > 0 ? e.ry : e.ry + Math.PI, at: (t, o = 0) => e.at(t, o * s) }, i); }, min);
const at0 = P => { const [cx, cz] = middle(P); return [cx, cz, P.map(([x, z]) => [x - cx, z - cz])]; };

// Grand Hyatt: a grid of glass between tall bronze fins, a dark louvre at every floor, a golden band where the hotel begins, open glass above the roof
function hyatt(g0){
  const [cx, cz, P] = at0(HYATT), S = new Site('Grand Hyatt', [cx, cz, 0], g0, { reach: 7000, stain: .08 }), { k, m, d, w } = S, H = 174, Q = right(P);
  const glass = glassWall({ tileW: 6, floorH: 4, floors: 4, px: 40, mullion: 1.5, mullionW: .05, bands: [{ h: .55, kind: 'dark' }, { h: .35, kind: 'fin', rough: 110, metal: 160 }, { h: 3.1, kind: 'glass', metal: 90 }], glass: '#3f6687', glassVar: .1, steel: '#a8a093', litChance: .4, seed: 39 }), clear = new THREE.MeshPhysicalMaterial({ color: 0xa9c4d0, roughness: .06, metalness: .2, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false });
  tileMesh(S, shell(Q, 9, H - 13), glass, 'Hyatt glass'); const crown = tileMesh(S, shell(scaled(Q, 1.004), H - 13, H), clear, 'Hyatt crown', false); crown.castShadow = false; slab(k, scaled(Q, .99), H - 13.4, .5, '#8f9291'); slab(k, scaled(Q, .5), H - 13, 7, '#b9b6ad');
  sides(Q, (e, i) => { const long = e.L > 43, n = long ? 7 : 6;
    for (let j = 0; j <= n; j++){ const [x, z] = e.at(1.6 + (e.L - 3.2) * j / n, .55), end = j === 0 || j === n; m.box(x, end ? 2 : 8, z, .38, (end ? H - 14 : H + 2.5) - 8, 1.25, i === 3 ? '#c9c7bf' : '#a58d68', e.ry); }      // the west side is pale stone and metal
    for (let y = 13; y < H - 14; y += LITE ? 8 : 4){ const [x, z] = e.at(e.L / 2, .3); d.box(x, y, z, e.L - 1.4, .22, .85, '#2b2f33', e.ry); }
    for (const [y, h, c] of [[70, 4, '#b08a45'], [112, 1.4, '#8f7a52'], [H - 14, 1.2, '#b7b1a3']]){ const [x, z] = e.at(e.L / 2, .2); m.box(x, y, z, e.L - 2, h, .5, c, e.ry); }
    for (const [y, o] of [[H - 9, .1], [H - 5, .1], [H - .3, .15]]){ const [x, z] = e.at(e.L / 2, o); m.box(x, y, z, e.L, .16, .2, '#c5cbcd', e.ry); }
    // the ground floor: a tall lit lobby between stone piers
    { const [x, z] = e.at(e.L / 2, -.8); w.box(x, .2, z, e.L - 4, 7, .2, '#d9b277', e.ry); d.box(...(q => [q[0], -3, q[1]])(e.at(e.L / 2, -1.1)), e.L - 2, 12, .3, '#1c2226', e.ry); } for (let j = 0; j <= 6; j++){ const [x, z] = e.at(1 + (e.L - 2) * j / 6, -.1); k.box(x, -3, z, 1.5, 12, 1.5, '#b8a98d', e.ry); } { const [x, z] = e.at(e.L / 2, .3); k.box(x, 8, z, e.L + 1.6, 1.6, 1.8, '#c2b395', e.ry); } });
  // the porch on the Jalan Pinang side: a flat bronze oval on posts, flags beside it
  sides(Q, (e, i) => { const [x, z] = e.at(e.L / 2, 6); if (i !== 3 && x > -15) return; if (x > 0) return; m.add(new THREE.CylinderGeometry(1, 1, .7, 40).scale(9, 1, 13), x, 5.2, z, '#8c7a5c', 0); w.add(new THREE.CylinderGeometry(1, 1, .06, 40).scale(8, 1, 12), x, 4.82, z, '#ffe0ae'); for (const s of [-8, 0, 8]){ const [a, b] = e.at(e.L / 2 + s, 12); m.cyl(a, -3, b, .24, 8.2, '#9a8b70', .24, 12); }
    for (const s of [-19, -16.5, -14]){ const [a, b] = e.at(e.L / 2 + s, 7); flag(k, a, S.ground(a, b), b, 9, e.face, 1.9); } const [a, b] = e.at(e.L / 2, 14.4); S.put(board('GRAND HYATT', 12, 1.1, '#3a2f22', '#ecd9b0', a, 6.2, b, e.face)); });
  return finishSite(S, [glass], .5);
}

// Menara Permata Sapura: two blades of blue glass that lean together, their tops cut at a slant, with a bright seam between them
function sapura(g0){
  const [cx, cz, P] = at0(SAPURA), S = new Site('Permata Sapura', [cx, cz, 0], g0, { reach: 9000, stain: .06 }), { k, m, d, w } = S, L = q => q.map(([x, z]) => [x - cx, z - cz]);
  const glass = glassWall({ tileW: 6, floorH: 4.3, floors: 4, px: 40, mullion: 1.5, mullionW: .045, bands: [{ h: .3, kind: 'steel', rough: 90, metal: 170 }, { h: 4, kind: 'glass', metal: 125 }], glass: '#2c5f92', glassVar: .06, steel: '#6d93b4', litChance: .22, seed: 53 }), pod = skin({ frame: '#b9c0c2', glass: '#2d4a5e', cols: 4, hi: .8, wd: .93, tw: 6, fh: 5, metal: .5, lit: 5 });
  tileMesh(S, shell(right(P), -4, 27), pod, 'Sapura podium'); slab(k, right(P), 26.6, .6, '#a9aeae'); band(m, right(P), 25.5, 1.6, .35, '#c9d0d3'); band(m, right(P), 6, .6, 1.4, '#c9d0d3');
  const one = (A, B, tops) => { const T = leaning(L(A), L(B), 27, tops), c = middle(L(A)); tileMesh(S, facets(T.wall, { cx: c[0], cz: c[1] }), glass, 'Sapura glass'); tileMesh(S, facets(T.roof, { cx: c[0], cz: c[1], up: true }), glass, 'Sapura top'); T.lo.forEach((a, i) => m.add(strut(a, T.hi[i], .5, .5, 4), 0, 0, 0, '#dfe9ef')); T.hi.forEach((a, i) => m.add(strut(a, T.hi[(i + 1) % T.hi.length], .4, .4, 4), 0, 0, 0, '#dfe9ef'));
    // light lines that run up the long walls
    T.lo.forEach((a, i) => { const j = (i + 1) % T.lo.length, b = T.lo[j], c2 = T.hi[i], e = T.hi[j], n = Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]) / 6); for (let q = 1; q < n; q++){ const t = q / n, u = Math.min(1, .55 + (q * 37 % 10) / 20), p = [0, 1, 2].map(v => a[v] + (b[v] - a[v]) * t), h = [0, 1, 2].map(v => c2[v] + (e[v] - c2[v]) * t), f = [0, 1, 2].map(v => p[v] + (h[v] - p[v]) * u); m.add(strut(p, f, .16, .16, 4), 0, 0, 0, '#a9c6da'); } }); };
  one([[228, 481], [276, 479.5], [277, 516], [265, 526], [229, 525]], [[232, 486], [266, 487], [267, 511], [259, 517], [233, 518]], [252, 226, 224, 236, 250]);
  one([[185, 475.5], [225, 481], [225, 527], [172, 528]], [[193, 485], [224, 488], [224, 518], [186, 519]], [186, 214, 212, 184]);
  return finishSite(S, [glass, pod], .45);
}

// EQ: two dark slabs side by side, one much taller, both covered in thin silver strips of uneven length
function eq(g0){
  const [cx, cz, P] = at0(EQ), S = new Site('EQ Kuala Lumpur', [cx, cz, 0], g0, { reach: 9000, stain: .06 }), { k, m, d, w } = S, ux = .903, uz = .43, nx = -.43, nz = .903, box = (t0, t1, n0, n1) => right([[t0, n0], [t1, n0], [t1, n1], [t0, n1]].map(([t, n]) => [ux * t + nx * n, uz * t + nz * n]));
  const glass = glassWall({ tileW: 6, floorH: 4, floors: 4, px: 40, mullion: 1.5, mullionW: .04, bands: [{ h: .7, kind: 'dark' }, { h: 3.3, kind: 'glass', metal: 90 }], glass: '#26323d', glassVar: .16, steel: '#5b646c', litChance: .3, seed: 77 });
  const strips = (Q, y0, H) => sides(Q, (e, i) => { const n = Math.round(e.L / (LITE ? 3 : 1.5)), R = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233 + i * 3.1) * 43758.5453; return v - Math.floor(v); }; for (let j = 0; j < n; j++){ const [x, z] = e.at((j + .5) * e.L / n, .22); let y = y0 + R(j, 0) * 12; for (let q = 1; y < H - 4; q++){ const h = Math.min(H - y, 10 + R(j, q) * 26); m.box(x, y, z, .34, h, .42, R(q, j) < .7 ? '#c6cdd1' : '#8f999f', e.ry); y += h + 2 + R(j, q + 9) * 9; } } });
  slab(k, right(P), 22, .8, '#9da2a4'); tileMesh(S, shell(right(P), -4, 22), glass, 'EQ podium'); band(m, right(P), 20.6, 2, .5, '#b9c0c4'); band(m, right(P), 5.4, .5, 1.8, '#b9c0c4'); band(w, right(P), 4.9, .2, .5, '#ffdca0');
  for (const [Q, H] of [[box(-4, 44, -17, 15), 222], [box(-44, -4, -13, 15), 134]]){ tileMesh(S, shell(Q, 22, H), glass, 'EQ glass'); slab(k, Q, H - 1.2, .6, '#7f868a'); strips(Q, 24, H + 3); }
  k.box(ux * 20, 222, uz * 20, 26, 6, 12, '#4a5056', -Math.atan2(uz, ux)); for (const f of [1, -1]){ const o = f > 0 ? 15.8 : -17.8, a = [ux * 34 + nx * o, uz * 34 + nz * o]; S.put(board('EQ', 9, 6, '#232b32', '#f2f4f5', a[0], 214, a[1], Math.atan2(nx * f, nz * f))); }
  return finishSite(S, [glass], .5);
}

// Menara Prestige: pale ribs from top to bottom, a long V folded into the broad side, one dark open floor low down, a low crown
function prestige(g0){
  const [cx, cz, P] = at0(PRESTIGE), S = new Site('Menara Prestige', [cx, cz, 0], g0, { reach: 7000, stain: .12 }), { k, m, d, w } = S, H = 168, Q = right(P), glass = glassWall({ tileW: 6, floorH: 4, floors: 4, px: 40, mullion: 1.5, mullionW: .05, bands: [{ h: .9, kind: 'steel', rough: 150, metal: 60 }, { h: 3.1, kind: 'glass', metal: 90 }], glass: '#4d6069', glassVar: .08, steel: '#a3a69f', litChance: .3, seed: 21 });
  const pod = right(PRESTIGE_ALL.map(([x, z]) => [x - cx, z - cz])), stone = panels('#b3b0a6', { w: 1.8, h: .9, metal: .05, rough: .8, joint: '#85837b' }); tileMesh(S, shell(pod, -5, 16), stone, 'Prestige podium'); slab(k, pod, 15.6, .6, '#a5a39a'); band(d, scaled(pod, 1.001), .2, 5, .12, '#1f282d'); band(w, scaled(pod, 1.002), 5.3, .25, .2, '#ffdca0'); band(k, pod, 5.8, .8, .9, '#c6c3b8');
  tileMesh(S, shell(Q, 16, H), glass, 'Prestige glass'); slab(k, Q, H - .8, .6, '#8f918c'); slab(k, scaled(Q, .6), H, 5, '#a9aaa4');
  let run = 0; const V = 84; sides(Q, e => { const n = Math.max(1, Math.round(e.L / (LITE ? 3.4 : 1.7))); for (let j = 0; j < n; j++){ const t = (j + .5) * e.L / n, [x, z] = e.at(t, .4), s = Math.abs(run + t - V) , top = H + 4 - Math.max(0, 8 - s * .5); m.box(x, 16, z, .42, 42, .8, '#c8c6bc', e.ry); m.box(x, 65, z, .42, top - 65, .8, '#d2d0c6', e.ry); } { const [x, z] = e.at(e.L / 2, .1); d.box(x, 58.5, z, e.L, 6, .3, '#1b2226', e.ry); } run += e.L; }, .5);
  // the V: two bright ribs that part on the way up, on the long west side
  sides(Q, e => { if (e.L < 19) return; const [a, b] = [e.at(e.L / 2, 1), e.at(e.L / 2, 1)]; for (const s of [-1, 1]){ const [x, z] = e.at(e.L / 2 + s * 7.5, 1); m.add(strut([a[0], 96, a[1]], [x, H + 4, z], .8, .8, 4), 0, 0, 0, '#e4e2d8'); } m.box(b[0], 66, b[1], .8, 30, .8, '#e4e2d8', e.ry); });
  return finishSite(S, [glass], .45);
}

// Avenue K: a long curved mall wrapped in large grey metal sheets, dark shops and a deep canopy below, its name in crimson letters
function avenue(g0){
  const [cx, cz, P] = at0(AVENUE), S = new Site('Avenue K', [cx, cz, 0], g0, { reach: 3600, stain: .15 }), { k, m, d, w } = S, H = 30, Q = right(P), sheet = panels('#aab0b2', { w: 2.4, h: 2.2, metal: .5, rough: .42, joint: '#6d7476' }), win = skin({ frame: '#2b3033', glass: '#4a5a5e', cols: 4, hi: .86, wd: .93, tw: 7, fh: 5.2, metal: .4, lit: 7 });
  tileMesh(S, shell(Q, 9.5, H), sheet, 'Avenue K metal'); tileMesh(S, shell(scaled(Q, .985), -4, 9.6), win, 'Avenue K shops'); slab(k, Q, H - 1.2, .5, '#8d9193'); band(m, Q, H - .4, .9, .3, '#c5cacb'); band(d, Q, 8.6, 1.3, .5, '#24282b'); band(d, Q, 5.2, .35, 2.1, '#3a3f42'); band(w, Q, 5.02, .14, 1.5, '#ffe2b0'); band(k, Q, 0, .35, .6, '#77746d');
  sides(Q, e => { for (let t = e.L / 2 % 6; t < e.L; t += 6){ const [x, z] = e.at(t, .2); k.box(x, -4, z, .8, 12.8, .8, '#4a4f52', e.ry); } for (const y of [14.6, 19.8, 25]){ const [x, z] = e.at(e.L / 2, .06); d.box(x, y, z, e.L + .1, .12, .2, '#5f6668', e.ry); } }, .5);
  // the name, and tall screens on the Jalan Ampang side
  const e0 = (x0, z0, x1, z1) => edge(x0 - cx, z0 - cz, x1 - cx, z1 - cz); { const e = e0(180, -142.8, 214.5, -144.2), [x, z] = e.at(e.L / 2, .9), s = inside(Q, x, z) ? -1 : 1, [a, b] = e.at(e.L / 2, .9 * s), ry = s > 0 ? e.ry : e.ry + Math.PI; const name = board('avenue K', 22, 3.8, '#2b2f32', '#d0254e', a, 11.8, b, ry); S.put(name); for (const [t, c, tx] of [[-20, '#7b1f3f', 'H&M'], [21, '#1d3f4f', 'AQUARIA']]){ const [u, v] = e.at(e.L / 2 + t, .9 * s); S.put(board(tx, 7, 12, c, '#f4efe6', u, 20, v, ry)); } }
  for (const [x, z, a, b, h] of [[215, -185, 40, 22, 4], [246, -196, 22, 18, 5], [195, -160, 30, 9, 2.6]]) k.box(x - cx, H - .8, z - cz, a, h, b, '#9da19f', .05); for (let i = 0; i < 9; i++) m.box(204 - cx + i * 5, H + 3.2, -186 - cz + (i % 2) * 5, 3.2, 1.8, 3.2, '#b9bdbc');
  return finishSite(S, [win], .8);
}

// Wisma Central (1970s): white concrete, long ribbon windows, a blank white band at every floor, shops under a deep slab
function central(g0){
  const [cx, cz, P] = at0(CENTRAL), S = new Site('Wisma Central', [cx, cz, 0], g0, { reach: 3000, stain: .55 }), { k, m, d, w } = S, H = 44.7, fh = 4, Q = right(P), win = skin({ frame: '#8b8f8d', glass: '#3b484c', cols: 4, hi: .9, wd: .9, tw: 6, fh, lit: 2 });
  tileMesh(S, shell(scaled(Q, .985), -4, H - 1), win, 'Wisma Central windows'); slab(k, Q, H - .6, .5, '#b9b6ac'); for (let y = 8.4; y < H; y += fh){ const top = y > H - 6; band(k, scaled(Q, .995), y, top ? 3.6 : 1.9, .45, '#dcd8cc'); band(k, Q, y - .16, .2, .8, '#c9c5b8'); } band(k, Q, 5.2, .7, 1.7, '#cfcabc'); band(w, Q, 5, .12, .9, '#ffe2b0');
  sides(Q, e => { for (let t = 3; t < e.L - 2; t += 6){ const [x, z] = e.at(t, .1); k.box(x, -4, z, .7, H + 3, .9, '#d3cfc2', e.ry); } if (!LITE) for (let t = 5; t < e.L - 4; t += 6) for (let y = 10.6, q = 0; y < H - 5; y += fh, q++) if ((t * 7 + q * 5 + (e.L | 0)) % 9 < 3){ const [x, z] = e.at(t, .75); k.box(x, y - 1.6, z, .95, .65, .5, '#c4c5c0', e.ry); }      // air conditioners
    if (e.L > 90){ const [x, z] = e.at(e.L / 2, .8); S.put(board('WISMA CENTRAL', 14, 1.9, '#dcd8cc', '#2b2f33', x, 7.1, z, e.face)); } const [a, b] = e.at(e.L / 2, -.2); d.box(a, .1, b, e.L - 2, 4.8, .3, '#2a3236', e.ry); });
  for (const [a, b, u, v, h] of [[4, -8, 16, 12, 5], [-14, 18, 12, 9, 4], [18, 24, 10, 8, 3.5]]) k.box(a, H - .2, b, u, h, v, '#c6c2b5', .35);
  return finishSite(S, [win], .7);
}
export const NEXT = [hyatt, sapura, eq, prestige, avenue, central].map(f => g => f(g)), NEXT_AT = [HYATT, SAPURA, EQ, PRESTIGE, AVENUE, CENTRAL].map(P => middle(P)), NEXT_REACH = [7000, 9000, 9000, 7000, 3600, 3000];

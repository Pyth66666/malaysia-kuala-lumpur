// The Exchange 106 (TRX, 2019): 453.6 m to the top of the crown, 95 floors. A square shaft of deep-blue glass with a fin at every
// floor, drawing in slowly towards the top, and a 60 m crown of folded white glass diamonds that is lit at night. Widths of the
// shaft and crown were measured on photographs taken from KL Tower, Jalan Tun Razak and the TRX plaza.
import * as THREE from 'three';
import { strut } from './geom.js';
import { Kit } from './kit.js';
import { facets, glassWall } from './modern.js';

export const X106 = { pos: [777, 1768], a: 1.117, height: 453.6, outline: [[734.4, 1750.9], [742.7, 1767.2], [765.7, 1812.8], [807.3, 1792], [813.8, 1788.8], [816.7, 1778.7], [797.8, 1741.3], [788.9, 1723.7], [749, 1743.6]] };
const W = [[0, 32], [60, 31.8], [120, 31.2], [180, 30.4], [235, 29.5], [290, 28.3], [335, 27.1], [370, 26.2], [390, 25.7]], CUT = 1.6;
const half = y => { for (let i = 1; i < W.length; i++) if (y <= W[i][0]){ const [a, p] = W[i - 1], [b, q] = W[i]; return p + (q - p) * (y - a) / (b - a); } return W.at(-1)[1]; };
const ring = (h, c = CUT) => [[-h + c, h], [h - c, h], [h, h - c], [h, -h + c], [h - c, -h], [-h + c, -h], [-h, -h + c], [-h, h - c]];

export function buildX106(groundAt = () => 0){
  const root = new THREE.Group(); root.name = 'Exchange106'; root.userData.noDrape = true; root.position.set(X106.pos[0], groundAt(...X106.pos), X106.pos[1]); root.rotation.y = -X106.a;
  const add = (geo, mat, name, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m; };
  const glass = glassWall({ tileW: 12, floorH: 4.15, floors: 4, px: 40, mullion: 1.5, mullionW: .05, bands: [{ h: .42, kind: 'fin', rough: 90, metal: 150 }, { h: 3.73, kind: 'glass', metal: 110 }], glass: '#235482', glassVar: .07, steel: '#7d97ad', litChance: .2, seed: 106 });
  const T = []; for (let j = 0; j < W.length - 1; j++){ const A = ring(W[j][1]), B = ring(W[j + 1][1]); for (let i = 0; i < 8; i++){ const u = (i + 1) % 8, a = [A[i][0], W[j][0], A[i][1]], b = [A[u][0], W[j][0], A[u][1]], c = [B[u][0], W[j + 1][0], B[u][1]], d = [B[i][0], W[j + 1][0], B[i][1]]; T.push([a, b, c], [a, c, d]); } }
  add(facets(T), glass, 'Exchange106 glass');
  const k = new Kit(), d = new Kit(), side = f => { for (let i = 0; i < 4; i++) f(i * Math.PI / 2, (x, z) => [x * Math.cos(i * Math.PI / 2) + z * Math.sin(i * Math.PI / 2), -x * Math.sin(i * Math.PI / 2) + z * Math.cos(i * Math.PI / 2)]); };
  // plant floors, the white window that marks the sky lobby, and the pale strips below the crown
  for (const y of [116, 232, 333]) side((ry, P) => { const h = half(y) + .1, [x, z] = P(0, h); d.box(x, y, z, h * 2 - 3.4, 1.5, .5, '#173a5c', ry); });
  side((ry, P) => { const y = 236.5, h = half(y) + .5, at = x => P(x, h); for (const x of [-6, -2, 2, 6]) k.box(at(x)[0], y, at(x)[1], .7, 10, .8, '#e9eef2', ry); for (const v of [y, y + 9.3]) k.box(...[at(0)[0], v, at(0)[1]], 12.7, .7, .8, '#e9eef2', ry); d.box(at(0)[0], y + .5, P(0, h - .3)[1], 12, 9, .2, '#142a40', ry); });
  side((ry, P) => { for (const q of [1, -1]){ const a = P(q * 18.2, half(332) + .35), b = P(q * 17.2, 26.1); k.add(strut([a[0], 332, a[1]], [b[0], 392, b[1]], .55, .55, 4), 0, 0, 0, '#dfe6ec'); } });
  // shoulders: glass corners stand a little higher than the dark open floor under the crown
  const sh = 25.6; side((ry, P) => { for (const q of [1, -1]){ const [x, z] = P(q * 24.2, sh - .3); d.box(x, 389, z, 2.6, 5.5, .6, '#1d4a73', ry); } const [x, z] = P(0, 23.6); d.box(x, 388, z, 47, 7.5, .4, '#0b1520', ry); }); k.box(0, 389.6, 0, 50, .6, 50, '#5e6a74');

  // crown: twelve rows of flat triangles; those that lean back are white, those that lean out are blue-grey
  const y0 = 395, y1 = X106.height, ROWS = 6, N = 2, light = [], dark = [], w = t => 24.3 - 4.6 * t, F = (i, j, P) => { const t = j / (ROWS * 2), out = j % 2 ? .75 : -.45, h = w(t) + out, u = (i + (j % 2 ? .5 : 0)) / N * 2 - 1, x = Math.max(-1, Math.min(1, u)) * h, [X, Z] = P(x, h); return [X, y0 + (y1 - y0) * t, Z]; };
  side((ry, P) => { for (let j = 0; j < ROWS * 2; j++){ const o = j % 2; for (let i = -1; i <= N; i++){ const a = F(i, j, P), b = F(i + 1, j, P), s = o ? 1 : 0, c = F(i + s, j + 1, P), e = F(i + s - 1, j + 1, P); if (Math.hypot(a[0] - b[0], a[2] - b[2]) > .05) light.push([a, b, c]); if (Math.hypot(c[0] - e[0], c[2] - e[2]) > .05) dark.push([a, c, e]); } } });
  const mk = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, metalness: .25, roughness: r, side: THREE.DoubleSide, envMapIntensity: 1.1, emissive: 0x9a6bff, emissiveIntensity: 0 }), ML = mk(0xe6ebee, .32), MD = mk(0x7391a3, .22); add(facets(light), ML, 'Exchange106 crown'); add(facets(dark), MD, 'Exchange106 crown lower');
  const seam = new Set(); for (const t of [...light, ...dark]) for (let i = 0; i < 3; i++){ const a = t[i], b = t[(i + 1) % 3], id = [a, b].map(q => q.map(v => v.toFixed(1)).join()).sort().join('|'); if (seam.has(id) || Math.abs(a[1] - b[1]) < 1) continue; seam.add(id); k.add(strut(a, b, .16, .16, 4), 0, 0, 0, '#f4f7f8'); }
  side((ry, P) => { for (const q of [1, -1]){ const v = (x, y, h) => { const [X, Z] = P(q * x, h); return [X, y, Z]; }; k.add(facets([[v(16.5, 386, 26.1), v(25.4, 386, 26.1), v(23.9, 395.2, 24)], [v(16.5, 386, 26.1), v(23.9, 395.2, 24), v(18, 395.2, 24)]]), 0, 0, 0, '#e3e8ea'); } });
  k.box(0, y1 - 5, 0, 36, .5, 36, '#9aa3aa'); k.box(6, y1 - 4.5, 4, 9, 3.4, 7, '#c9ced2'); k.box(-8, y1 - 4.5, -5, 7, 2.6, 9, '#b4bbc0');
  // foot: tall lobby glass between white columns and a canopy
  side((ry, P) => { const [x, z] = P(0, 32.15); d.box(x, -4, z, 60, 18, .3, '#16283a', ry); for (let i = 0; i <= 10; i++){ const [a, b] = P(-30 + i * 6, 32.8); k.box(a, -4, b, .9, 18.4, 1.1, '#d9dee2', ry); } const [a, b] = P(0, 34.4); k.box(a, 13.6, b, 66, .9, 5, '#cfd5d9', ry); });
  root.add(k.mesh('Exchange106 lines', { roughness: .4, metalness: .3 }), d.mesh('Exchange106 dark', { roughness: .2, metalness: .4 }));
  const lamps = new Kit(); side((ry, P) => { const [x, z] = P(20, 20); lamps.add(new THREE.SphereGeometry(.8, 8, 6), x, y1 + .4, z, '#ff2a1a'); }); const beacons = lamps.mesh('Exchange106 beacons'); beacons.material = new THREE.MeshBasicMaterial({ color: 0xff2a1a }); root.add(beacons);
  function setNight(on){ glass.emissiveIntensity = on ? .5 : 0; glass.envMapIntensity = on ? .5 : 1.25; ML.emissiveIntensity = on ? 1 : 0; MD.emissiveIntensity = on ? .6 : 0; }
  function update(time){ beacons.visible = (time % 2.1) < 1.1; }
  setNight(false); return { group: root, setNight, update };
}

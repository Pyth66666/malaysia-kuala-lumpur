// The old Kuala Lumpur Railway Station (A. B. Hubback, 1910), the KTM headquarters opposite (1917) and the Dayabumi tower (1984, 158 m).
// Plans from OpenStreetMap; positions of the kiosks from the satellite picture; walls from photographs.
import * as THREE from 'three';
import { OUT } from './famous_data.js';
import { Site, wall, around, right, slab, band, merlons, dome, chhatri, finial, hipRoof, LITE } from './arch.js';
import { gable } from './parts.js';
import { prism } from './geom.js';
import { board } from './kit.js';

const skirt = (k, P, y0, y1, col, t = .7) => around(P, (a, b, u, v) => k.box((a + u) / 2, y0, (b + v) / 2, Math.hypot(u - a, v - b) + .1, y1 - y0, t, col, -Math.atan2(v - b, u - a)), .05);

export function buildStation(groundAt){
  const S = new Site('KL Railway Station', 'station', groundAt, { reach: 2600, stain: .22, roof: 'metal', dy: .4 }), { k, r, m, d, g, w } = S, O = OUT.station, W = '#f3f0e6', T = '#fbf9f2', B = '#d9d3c3';
  const storey = (P, H) => { skirt(k, P, -6, .3, B); around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b); if (L < 2.6){ k.box((a + u) / 2, 0, (b + v) / 2, L + .1, H, .5, W, -Math.atan2(v - b, u - a)); return; }
      wall(k, a, b, u, v, .3, 5.6, W, { bay: 4.2, ow: 2.7, oh: 4.7, kind: 'horse', trim: .3, trimCol: T, back: d, dp: .9 }); wall(k, a, b, u, v, 5.9, 4.2, W, { bay: 2.1, ow: 1.15, oh: 2.9, sill: .6, kind: 'horse', trim: .16, trimCol: T, back: d }); wall(k, a, b, u, v, 10.1, H - 10.1, W, { bay: 2.1, ow: .95, oh: 2, sill: .5, kind: 'point', trim: .12, trimCol: T, back: d }); merlons(k, a, b, u, v, H + .5, T, { s: 1.2, w: .7, h: .9, tip: true }); }, .3);
    for (const y of [5.7, 9.9, H]) band(k, P, y, .45, .28, T); slab(k, P, H - .3, .3, '#e4dfd1'); };
  storey(O.front, 13.4);
  // round corner towers, each with a large open kiosk and an onion dome
  const tower = (x, z, R = 5.1, H = 16.5) => { k.cyl(x, -6, z, R, H + 6, W, R, 24); for (const y of [.2, 5.7, 9.9, 13.4, H - .3]) k.cyl(x, y, z, R + .3, .45, T, R + .3, 24); for (let i = 0; i < 8; i++){ const a = i / 8 * Math.PI * 2; for (const [y, h] of [[1, 3.6], [6.5, 2.6], [10.7, 2]]) d.box(x + Math.cos(a) * R, y, z + Math.sin(a) * R, .12, h, 1, '#3a4144', -a); } for (let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2; k.box(x + Math.cos(a) * R, H, z + Math.sin(a) * R, .4, 1, .9, T, -a); }
    chhatri(k, k, g, x, H + .2, z, R * .74, { n: 8, col: T, domeCol: W, h: 5.4, dh: 5, arch: 'horse' }); for (let i = 0; i < 4; i++){ const a = (i + .5) * Math.PI / 2; chhatri(k, k, g, x + Math.cos(a) * R * .93, H + .1, z + Math.sin(a) * R * .93, .85, { n: 4, col: T, h: 1.8, dh: 1.5, eave: 1.35 }); } };
  for (const [x, z] of [[-52.4, 11], [-8.1, 20], [3, 4], [-176.2, -95], [-149.4, -53.8], [-146, -99], [33.5, -35.5], [-116.4, -136.6]]) tower(x, z);
  // small kiosks along the parapet and the pair of domes over the booking hall
  for (const [x, z] of [[-43, -1], [-12, 17], [-101, -13], [-90, -18], [-79, -11], [-62, .5], [-127, -36], [-118, -37], [-140, -50], [-139, -67], [-109, -29]]) chhatri(k, k, g, x, 13.6, z, 1.7, { n: 6, col: T, h: 3, dh: 2.8 });
  for (const [x, z] of [[-119, -55.5], [-114.5, -62.5]]){ k.cyl(x, 13, z, 4.4, 4.4, W, 4.4, 16); chhatri(k, k, g, x, 17.2, z, 4, { n: 8, col: T, h: 4.4, dh: 5 }); }
  // the train shed: iron roofs side by side, on columns, behind the eastern range
  const ux = -.826, uz = -.564, ry = -Math.atan2(uz, ux), n = 6; for (let i = 0; i < n; i++){ const q = (i + .5) / n, cx = 31.6 * q + ux * 86, cz = -32 * q + uz * 86; r.add(gable(170, 7.5, 2.1), cx, 10.2, cz, i % 2 ? '#7e97ad' : '#8aa2b5', ry); k.box(cx, 9.9, cz, 170, .25, .25, '#aab4ba', ry); for (let j = 0; j < 18; j++){ const s = -80 + j * 9.4, x = cx + ux * s - uz * 3.7, z = cz + uz * s + ux * 3.7; k.cyl(x, 0, z, .16, 10, '#8d989d', .13, 6); } }
  storey(O.east, 9.6 + 1.6); w.box(-60, 4.4, -47, 1, .2, .2, '#fff0cc'); S.put(board('KUALA LUMPUR', 13, 1.5, '#f3f0e6', '#23372c', -70, 12.2, 4.3, -.05)); return S.done();
}

export function buildKTM(groundAt){
  const S = new Site('KTM HQ', 'ktm', groundAt, { reach: 2400, stain: .35 }), { k, r, d, g } = S, P = OUT.ktm.hq, C = '#cfc6b3', T = '#ece6d8', H = 14.4; skirt(k, P, -8, .4, '#a79f8d', .8);
  around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b), ry = -Math.atan2(v - b, u - a); if (L < 3){ k.box((a + u) / 2, .4, (b + v) / 2, L + .1, H - .4, .5, C, ry); return; }
    wall(k, a, b, u, v, .4, 5, C, { bay: 4, ow: 2.6, oh: 4.2, kind: 'round', trim: .3, trimCol: T, back: d, dp: 1 }); wall(k, a, b, u, v, 5.4, 4.8, C, { bay: 4, ow: 2.4, oh: 3.9, sill: .3, kind: 'horse', trim: .3, trimCol: T, back: d, dp: .8 }); wall(k, a, b, u, v, 10.2, H - 10.2, C, { bay: 2, ow: 1.1, oh: 2.6, sill: .5, kind: 'point', trim: .15, trimCol: T, back: d }); for (let y = 1.4; y < H - 1; y += 1.5) for (const q of [0, 1]) k.box(q ? u : a, y, q ? v : b, .9, .42, .9, T, ry); merlons(k, a, b, u, v, H + .5, T, { s: 1.3, w: .75, h: .9, tip: true }); }, .3);
  for (const y of [5.2, 10, H]) band(k, P, y, .45, .3, T); slab(k, P, H - .3, .3, '#8a7a68');
  for (const [x0, z0, x1, z1, wd] of [[25, 17.5, -25, -16.5, 18], [30, 20, 64, 11, 17], [30, 20, 23.5, 42, 17], [-24, -17, -62, -10.4, 18], [-26, -20, -32, -51, 16]]) hipRoof(r, (x0 + x1) / 2, H + .2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) + 1, wd, 4.6, '#6b5344', -Math.atan2(z1 - z0, x1 - x0), 0);
  k.cyl(-.5, H - 1, -3, 6.4, 7.5, C, 6.4, 8); for (let i = 0; i < 8; i++){ const a = (i + .5) * Math.PI / 4; d.box(-.5 + Math.cos(a) * 6, H + 2, -3 + Math.sin(a) * 6, .2, 3, 1.4, '#3a4144', -a); } k.cyl(-.5, H + 6.4, -3, 6.9, .5, T, 6.9, 16); chhatri(k, k, g, -.5, H + 6.9, -3, 5.4, { n: 8, col: T, domeCol: '#d8d2c4', h: 5, dh: 6, arch: 'horse' });
  for (const [x, z, R] of [[-63, -18.6, 2.4], [-34, -51.2, 2.4], [-30, -9, 1.7], [-19.5, -27.5, 1.7], [20, 24.5, 1.7], [31.5, 8.2, 1.7], [62, 4, 2.4]]){ k.box(x, H - 2, z, R * 2.2, 5, R * 2.2, C); chhatri(k, k, g, x, H + 3, z, R, { n: 8, col: T, domeCol: '#d8d2c4', h: R * 1.7, dh: R * 1.6 }); } return S.done();
}

// one bay of the Dayabumi screen, two floors high: white pointed-arch lattice over dark glass
function lattice(){
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const q = c.getContext('2d'), e = document.createElement('canvas'); e.width = 128; e.height = 256; const n = e.getContext('2d'); q.fillStyle = '#26333c'; q.fillRect(0, 0, 128, 256); n.fillStyle = '#000'; n.fillRect(0, 0, 128, 256); n.fillStyle = '#c99a50'; for (const [x, y] of [[8, 20], [70, 150]]) n.fillRect(x, y, 48, 80);
  q.strokeStyle = '#f2f1ec'; q.lineWidth = 9; for (const o of [0, 128]) for (let i = -1; i < 5; i++){ q.beginPath(); q.moveTo(o - 64, i * 64); q.lineTo(o, i * 64 + 32); q.lineTo(o + 64, i * 64); q.moveTo(o - 64, i * 64); q.lineTo(o, i * 64 - 32); q.lineTo(o + 64, i * 64); q.stroke(); } q.fillStyle = '#f6f5f1'; q.fillRect(0, 0, 11, 256); q.fillRect(117, 0, 11, 256); q.fillRect(59, 0, 10, 256); for (const y of [0, 128]) q.fillRect(0, y, 128, 9);
  for (const o of [q]) n.globalCompositeOperation = 'source-over'; const T = (x, s) => { const t = new THREE.CanvasTexture(x); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; return [T(c), T(e)];
}
export function buildDayabumi(groundAt){
  const S = new Site('Dayabumi', 'dayabumi', groundAt, { reach: 9000, stain: .1 }), { k, d, w, l } = S, O = OUT.dayabumi, W = '#f3f2ed', P = right(O.tower), H = 158, inset = P.map(([x, z]) => [x * .97, z * .97]);
  const [map, em] = lattice(), mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffd9a0', emissiveIntensity: 0, roughness: .55, metalness: .05 }), body = new THREE.Mesh(prism(inset, 16, 147, { tileW: 3.4, tileH: 8.4 }), mat); body.name = 'Dayabumi screen'; body.castShadow = body.receiveShadow = true; S.put(body);
  // the plan is a sixteen-pointed step pattern: tall pointed arches at the foot and again at the crown, plain corner piers between
  around(P, (a, b, u, v) => { const L = Math.hypot(u - a, v - b), n = Math.max(1, Math.round(L / 6.4)), ry = -Math.atan2(v - b, u - a); if (L < 3){ k.box((a + u) / 2, 0, (b + v) / 2, L + .1, H - 2, .6, W, ry); return; } wall(k, a, b, u, v, 0, 16.5, W, { n, ow: L / n * .74, oh: 14.6, kind: 'point', dp: 1.4, trim: .3, trimCol: '#fff' }); wall(k, a, b, u, v, 146.5, H - 146.5, W, { n, ow: L / n * .72, oh: 9, kind: 'point', dp: 1.2, trim: .25, trimCol: '#fff' }); for (let i = 0; i <= n; i++){ const q = i / n; k.box(a + (u - a) * q, 0, b + (v - b) * q, .9, H - 1, .9, W, ry); } }, .3);
  for (const [y, h] of [[16.2, .8], [146, .8], [H - .8, 1.4]]) band(k, P, y, h, .45, '#fbfaf6'); slab(k, P, H - 1.2, .6, '#d9d7cf'); slab(d, inset, 146.4, .4, '#333c42'); d.add(prism(inset.map(([x, z]) => [x * .86, z * .86]), .2, 16.4), 0, 0, 0, '#2c3a43'); d.add(prism(inset.map(([x, z]) => [x * .9, z * .9]), 146.6, H - 1), 0, 0, 0, '#2c3a43'); k.box(0, H - 1, 0, 20, 5, 20, '#e4e2da');
  for (const [P2, h] of [[O.podium, 9.6], [O.shops, 13]]){ skirt(k, P2, -9, .2, '#cfcabd'); around(P2, (a, b, u, v) => { wall(k, a, b, u, v, 0, 5, W, { bay: 5.4, ow: 3.8, oh: 4.3, kind: 'point', back: d, trim: .2, trimCol: '#fff', dp: .8 }); wall(k, a, b, u, v, 5, h - 5, W, { bay: 2.7, ow: 1.7, oh: h - 6.4, sill: .7, kind: 'point', back: d, trim: .12, trimCol: '#fff' }); }); band(k, P2, h - .3, .9, .3, '#fbfaf6'); slab(k, P2, h - .3, .3, '#d3cfc4'); }
  const G = S.done(), old = G.userData.night; G.userData.night = on => { old(on); mat.emissiveIntensity = on ? .9 : 0; }; return G;
}

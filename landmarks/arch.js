// Architecture pieces for the famous buildings of Kuala Lumpur: walls with real arched openings, domes, chhatris, palms and
// one Site per place (its kits, frame, night lights and viewing distance).
import * as THREE from 'three';
import { LITE } from '../render/util.js';
import { Kit } from './kit.js';
import { finish, site, hip, poly } from './parts.js';
import { strut } from './geom.js';
import { FRAME } from './famous_data.js';

// the outline of an opening, from bottom left over the top to bottom right, centred on x = 0
export function archPts(w, h, kind = 'round', n = LITE ? 6 : 10){
  const r = w / 2, P = []; if (kind === 'rect') return [[-r, 0], [-r, h], [r, h], [r, 0]];
  if (kind === 'point'){ const R = w * .82, s = Math.sqrt(R * R - (R - r) ** 2), y = h - s, a1 = Math.asin(s / R), m = Math.max(3, n >> 1); P.push([-r, 0]); for (let i = 0; i <= m; i++){ const a = a1 * i / m; P.push([-r + R - R * Math.cos(a), y + R * Math.sin(a)]); } for (let i = m - 1; i >= 0; i--){ const a = a1 * i / m; P.push([r - R + R * Math.cos(a), y + R * Math.sin(a)]); } P.push([r, 0]); return P; }
  const horse = kind === 'horse', R = horse ? r * 1.14 : r, dip = horse ? Math.acos(r * .9 / R) : 0, y = h - R, foil = kind === 'foil', m = foil ? n * 2 : n; P.push([horse ? -r * .9 : -r, 0]);
  for (let i = 0; i <= m; i++){ const a = Math.PI + dip - i / m * (Math.PI + dip * 2), q = foil ? R * (.86 + .14 * Math.abs(Math.sin(i / m * Math.PI * 5))) : R; P.push([Math.cos(a) * q, y + Math.sin(a) * q]); } P.push([horse ? r * .9 : r, 0]); return P;
}
const cache = new Map(), memo = (key, f) => cache.get(key) ?? (cache.set(key, f()), cache.get(key));
const shape = P => { const s = new THREE.Shape(); P.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return s; };
const extr = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, steps: 1 }).translate(0, 0, -d);
// one bay of wall, w wide and h high, with an opening; its face lies on z = 0 and it is dp thick
const bayGeo = (w, h, ow, oh, sill, kind, dp) => memo(['b', w, h, ow, oh, sill, kind, dp].join(), () => {
  const A = archPts(ow, oh, kind); if (sill <= 0) return extr(shape([[-w / 2, 0], ...A, [w / 2, 0], [w / 2, h], [-w / 2, h]]), dp);
  const s = shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]); s.holes.push(new THREE.Path(A.map(([x, y]) => new THREE.Vector2(x, y + sill)))); return extr(s, dp);
});
const ringGeo = (ow, oh, t, kind, dp) => memo(['r', ow, oh, t, kind, dp].join(), () => extr(shape([...archPts(ow + t * 2, oh + t, kind), ...archPts(ow, oh, kind).reverse()]), dp));
const fillGeo = (ow, oh, kind) => memo(['f', ow, oh, kind].join(), () => new THREE.ShapeGeometry(shape(archPts(ow, oh, kind))));
const r2 = v => Math.round(v * 50) / 50;

// A wall from (x0, z0) to (x1, z1); its outside is on the right hand when walking along it. n bays, or a bay width.
// ow, oh, sill, kind: the opening. back: kit and colour behind it (none = open arcade). trim: a moulding round the arch.
export function wall(k, x0, z0, x1, z1, y, h, col, { n = 0, bay = 4, ow = 2, oh = 3, sill = 0, kind = 'round', dp = .5, back = null, backCol = '#2b2f31', trim = 0, trimCol = '#f3efe4', bars = 0, pier = 0, pierCol } = {}){
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, N = n || Math.max(1, Math.round(L / bay)), w = L / N, o = Math.min(ow, w * .86);
  const at = (t, out) => [x0 + ux * t - uz * out, z0 + uz * t + ux * out];
  if (L < ow * 1.05){ const [cx, cz] = at(L / 2, -dp / 2); k.box(cx, y, cz, L, h, dp, col, ry); return; }
  for (let i = 0; i < N; i++){
    const [cx, cz] = at((i + .5) * w, 0); k.add(bayGeo(r2(w), r2(h), r2(o), r2(oh), r2(sill), kind, dp), cx, y, cz, col, ry);
    if (trim && !LITE) { const [a, b] = at((i + .5) * w, .12); k.add(ringGeo(r2(o), r2(oh), trim, kind, .14), a, y + sill, b, trimCol, ry); }
    if (back){ const [a, b] = at((i + .5) * w, -dp * .7); back.add(fillGeo(r2(o), r2(oh), kind), a, y + sill, b, backCol, ry); }
    if (bars && !LITE){ const [a, b] = at((i + .5) * w, -dp * .55); for (let j = 1; j <= bars; j++){ const q = (j / (bars + 1) - .5) * o; k.box(a + ux * q, y + sill, b + uz * q, .07, oh - o * .5, .07, trimCol, ry); } k.box(a, y + sill + oh * .5, b, o, .08, .08, trimCol, ry); }
  }
  if (pier) for (let i = 0; i <= N; i++){ const [a, b] = at(i * w, .06); k.box(a, y, b, pier, h, .3, pierCol ?? col, ry); }
}
export const right = P => { let a = 0; P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length]; a += x * v - u * z; }); return a > 0 ? [...P].reverse() : P; };        // so that every edge has the outside on its right
export const rect = (x0, x1, z0, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export function around(P, f, min = .4){ P = right(P); P.forEach(([x, z], i) => { const [u, v] = P[(i + 1) % P.length]; if (Math.hypot(u - x, v - z) > min) f(x, z, u, v, i); }); }
// a flat slab over an outline, with thickness, and a moulding band around an outline
export function slab(k, P, y, t, col){ k.add(new THREE.ExtrudeGeometry(shape(P.map(([x, z]) => [x, -z])), { depth: t, bevelEnabled: false, steps: 1 }).rotateX(-Math.PI / 2), 0, y, 0, col); }
export function band(k, P, y, h, out, col){ around(P, (x, z, u, v) => { const L = Math.hypot(u - x, v - z); k.box((x + u) / 2, y, (z + v) / 2, L + out * 1.6, h, out * 2, col, -Math.atan2(v - z, u - x)); }, .2); }
// battlements along an outline or a line
export function merlons(k, x0, z0, x1, z1, y, col, { s = 1.1, w = .6, h = .8, dp = .35, tip = false } = {}){ const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / (LITE ? s * 2 : s))), ry = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++){ const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; k.box(x, y, z, w, h, dp, col, ry); if (tip) k.add(new THREE.ConeGeometry(w * .7, h * .6, 4).rotateY(Math.PI / 4), x, y + h * 1.3, z, col, ry); } }

// domes: half (round), point (slightly pointed), onion (bulging). ribs: number of gadroons, deep: how deep they are
const PROFILE = {
  half: t => [Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)],
  point: t => [Math.cos(t * Math.PI / 2) ** .92, .9 * Math.sin(t * Math.PI / 2) + .1 * t ** 5],
  onion: t => t < .3 ? [.9 + .13 * Math.sin(t / .3 * Math.PI / 2), t] : [1.03 * Math.cos((t - .3) / .7 * Math.PI / 2) ** (.95 + .5 * t), t],
};
export function dome(k, x, y, z, r, h, col, { kind = 'half', seg = r > 6 ? 40 : 16, ribs = 0, deep = .05, a0 = 0, a = Math.PI * 2, ry = 0 } = {}){
  if (LITE) seg = Math.max(8, seg >> 1); if (ribs) seg = ribs * (LITE ? 2 : r > 3 ? 6 : 4); const m = LITE ? 7 : 14, P = []; for (let i = 0; i <= m; i++){ const [u, v] = PROFILE[kind](i / m); P.push(new THREE.Vector2(Math.max(.001, u * r), v * h)); }
  const g = new THREE.LatheGeometry(P, seg, a0, a); if (ribs){ const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++){ const u = p.getX(i), w = p.getZ(i), f = 1 - deep * (1 - Math.abs(Math.sin(Math.atan2(w, u) * ribs / 2))) ; p.setX(i, u * f); p.setZ(i, w * f); } g.computeVertexNormals(); } k.add(g, x, y, z, col, ry);
}
export function finial(k, x, y, z, h, col = '#d9a93a', moon = false){ k.cyl(x, y - h * .05, z, h * .05, h, col, h * .012, 6); k.add(new THREE.SphereGeometry(h * .11, 8, 6), x, y + h * .22, z, col); k.add(new THREE.SphereGeometry(h * .07, 8, 6), x, y + h * .45, z, col); if (moon) k.add(new THREE.TorusGeometry(h * .16, h * .035, 5, 12, Math.PI * 1.5).rotateZ(-Math.PI * .25 + Math.PI / 2), x, y + h * 1.05, z, col); }
// open kiosk on columns with arches between, an eave and a dome
export function chhatri(k, m, g, x, y, z, r, { n = 8, h = r * 1.7, col = '#f4f1ea', domeCol = '#f4f1ea', kind = 'onion', dh = r * 1.5, ribs = 0, arch = 'point', eave = 1.28, deep = .05 } = {}){
  const R = r * Math.cos(Math.PI / n), s = 2 * r * Math.sin(Math.PI / n), t = Math.max(.12, r * .1), P = Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
  k.cyl(x, y, z, r * 1.12, r * .14, col, r * 1.12, n * 2); around(P, (a, b, u, v) => wall(k, a, b, u, v, y, h, col, { n: 1, ow: s * .68, oh: h * .82, kind: arch, dp: t }), .05); k.cyl(x, y + h, z, r * 1.02, r * .14, col, r * eave, n * 2); k.cyl(x, y + h + r * .14, z, r * eave, r * .06, col, r * eave, n * 2); k.cyl(x, y + h + r * .2, z, r * .94, r * .16, col, r * .9, n * 2);
  dome(m, x, y + h + r * .34, z, r * .92, dh, domeCol, { kind, ribs, deep }); finial(g, x, y + h + r * .34 + dh * .98, z, r * .75);
}
// folded umbrella roof: n ridges running to points at R, valleys ending at Rv; ink = colour of the ridge lines
export function star(k, x, y, z, n, R, Rv, H, col, { ink = null, fold = 1.6, pow = 1.5, ry = 0, col2 = col, g = k, w = .16, lip = .5 } = {}){
  const m = LITE ? 4 : 8, pt = (i, t) => { const a = i / n * Math.PI + ry, odd = i % 2, q = t * (odd ? Rv : R); return [Math.cos(a) * q, H * (1 - t) ** pow + (odd ? -fold : fold * .6) * Math.sqrt(t) * (t > .98 ? 1 : .95) * Math.min(1, t * 3), Math.sin(a) * q]; };
  for (let half = 0; half < 2; half++){ const v = []; for (let i = half; i < n * 2; i += 2) for (let j = 0; j < m; j++){ const a = pt(i, j / m), b = pt(i, (j + 1) / m), c = pt(i + 1, (j + 1) / m), d = pt(i + 1, j / m); v.push(...a, ...c, ...b); if (j) v.push(...a, ...d, ...c); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); G.computeVertexNormals(); k.add(G, x, y, z, half ? col2 : col); }
  if (lip) for (let i = 0; i < n * 2; i++){ const a = pt(i, 1), b = pt(i + 1, 1), G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, b[0], b[1] - lip, b[2], ...a, b[0], b[1] - lip, b[2], a[0], a[1] - lip, a[2]], 3)); G.computeVertexNormals(); g.add(G, x, y, z, ink ?? col); }
  if (ink) for (let i = 0; i < n * 2; i += LITE ? 2 : 1) for (let j = 0; j < m; j++) g.add(strut(pt(i, Math.max(j / m, .02)), pt(i, (j + 1) / m), i % 2 ? w * .6 : w, i % 2 ? w * .6 : w, 4), x, y + .05, z, ink);
}
export const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export function column(k, x, y, z, r, h, col, cap = col){ k.box(x, y, z, r * 2.8, r * .8, r * 2.8, cap); k.cyl(x, y + r * .8, z, r, h - r * 2.4, col, r * .88, LITE ? 6 : 10); k.box(x, y + h - r * 1.6, z, r * 2.6, r * .7, r * 2.6, cap); k.box(x, y + h - r * .9, z, r * 3.1, r * .9, r * 3.1, cap); }
export function hipRoof(r, x, y, z, w, d, h, col, ry = 0, eave = .9){ r.add(hip(w + eave * 2, d + eave * 2, h), x, y, z, col, ry); r.box(x, y - .14, z, w + eave * 2, .16, d + eave * 2, col, ry); }
export function pyramid(r, x, y, z, R, h, col, n = 8, ry = Math.PI / n){ r.add(new THREE.ConeGeometry(R, h, n, 1).rotateY(ry), x, y + h / 2, z, col); }
// palms: date (stout, arching fronds) and royal (tall, smooth grey stem)
export function palm(k, x, y, z, h, { royal = false, seed = 1, R = royal ? 3 : 2.6 } = {}){
  const n = LITE ? 7 : 14, top = y + h; k.cyl(x, y, z, royal ? .3 : .32, h, royal ? '#a7a396' : '#6e5a43', royal ? .19 : .26, 7); if (royal) k.cyl(x, top - .1, z, .22, 1.5, '#6f9148', .13, 7); const y0 = top + (royal ? 1.3 : 0);
  for (let i = 0; i < n; i++){ const a = i / n * Math.PI * 2 + seed * 1.7, up = .35 + .55 * ((i * 7 + seed * 3) % 5) / 4, c = i % 3 ? '#4c7430' : '#5d8638'; let px = 0, py = 0; for (let j = 0; j < 3; j++){ const e = up - j * .62, l = R * [.36, .36, .34][j], qx = px + Math.cos(e) * l, qy = py + Math.sin(e) * l; k.add(memo('frond' + j + R, () => new THREE.PlaneGeometry(R * .37, [.62, .7, .42][j] * R / 2.6).rotateX(-Math.PI / 2)), x + Math.cos(a) * (px + qx) / 2, y0 + (py + qy) / 2, z - Math.sin(a) * (px + qx) / 2, c, a, 0, e); px = qx; py = qy; } }
}
export function lamp(k, w, x, y, z, h = 4){ k.cyl(x, y, z, .16, .5, '#23302b', .1, 6); k.cyl(x, y + .5, z, .06, h - .5, '#23302b', .05, 6); w.add(new THREE.SphereGeometry(.24, 8, 6), x, y + h + .2, z, '#fff4dc'); }

// One place. Kits: k walls, r roofs, m domes and painted metal, g gold, d dark glass, w lamps and lit openings, f paving, t plants, p pools, l pierced screens
export class Site {
  constructor(name, frame, groundAt, { reach = 2600, roof = 'tile', stain = .3, dy = 0 } = {}){
    const [x, z, a] = Array.isArray(frame) ? frame : FRAME[frame]; Object.assign(this, { name, x, z, a, reach, roof, stain, groundAt, extra: [], y: groundAt(x, z) + dy }); for (const q of 'krmgdwftpl') this[q] = new Kit().at(x, z, -a, this.y);
  }
  world(x, z){ const c = Math.cos(this.a), s = Math.sin(this.a); return [this.x + x * c - z * s, this.z + x * s + z * c]; }
  ground(x, z){ return this.groundAt(...this.world(x, z)) - this.y; }                                    // real ground here, in the site's own heights
  put(mesh){ const [x, z] = this.world(mesh.position.x, mesh.position.z); mesh.position.set(x, mesh.position.y + this.y, z); mesh.rotation.y -= this.a; this.extra.push(mesh); return mesh; }
  done(){
    const out = [], add = (q, mat, fin, stain) => { if (!this[q].p.length) return; const m = this[q].mesh(this.name + ' ' + q, { shadowSide: THREE.BackSide, ...mat }); if (fin) finish(m, fin, stain); out.push(m); this[q] = null; return m; };
    add('k', { roughness: .85 }, 'plaster', this.stain); add('r', { roughness: .75 }, this.roof); add('l', { roughness: .8 }, 'screen'); add('m', { roughness: .42, metalness: .12 }); add('g', { roughness: .3, metalness: .75, emissive: '#5a3c08', emissiveIntensity: .35 });
    add('d', { roughness: .16, metalness: .35 }); const lit = add('w', { roughness: .5, emissive: '#ffc873', emissiveIntensity: 0 }); add('t', { roughness: .95 }, LITE ? null : 'leaf');
    const f = add('f', { roughness: .92, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); if (f) f.castShadow = false; const p = add('p', { roughness: .06, metalness: .25, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); if (p) p.castShadow = false;
    const g = site(this.name, this.x, this.z, this.reach * (LITE ? .7 : 1), [...out, ...this.extra]); g.userData.night = on => { if (lit) lit.material.emissiveIntensity = on ? 1.6 : 0; for (const e of this.extra) if (e.name.startsWith('Sign ')) e.material.emissiveIntensity = on ? .7 : 0; }; return g;
  }
}
export { poly, hip, LITE };

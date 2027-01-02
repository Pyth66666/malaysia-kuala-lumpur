// Traffic models: family cars, SUV, MPV, pickup, van, taxi, lorry, motorbike and city bus, unbranded, in real sizes. Forward is -z,
// wheels touch y = 0, x is right. One mesh and one material for each model: `surf` says what every vertex is made of, so a model is a single draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, canvasTex, lin } from './util.js';
import { ANIME } from './anime.js';
import { ANIME_MODELS, ANIME_GLSS } from './animecars.js';

const flat = list => mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
// what things are made of: colour, roughness, metalness, and what they do (1 takes the paint colour, 2 front lamp, 3 tail lamp, 4 turns with the wheel, 5 also steers, 6 sign that is lit at night, 7 window of a lit saloon, 8 daytime light strip)
const M = { paint: [0xffffff, .26, .35, 1], white: [0xf3f3f0, .35, .1, 0], glass: [0x0c1114, .05, .3, 0], black: [0x17181a, .75, 0, 0], trim: [0x2a2c2f, .55, .1, 0], chrome: [0xd5d8da, .18, .9, 0], plate: [0x0b0b0c, .5, 0, 0], head: [0xf4f6f8, .12, .1, 2], tail: [0x8c0d10, .2, 0, 3], sign: [0xffa21f, .6, 0, 6], blue: [0x14428c, .35, .1, 0], red: [0xc4161c, .35, .1, 0], skin: [0x9a6a48, .8, 0, 0], denim: [0x27354c, .9, 0, 0], box: [0xe9eae6, .6, .05, 0], bed: [0x202225, .9, 0, 0], pane: [0x1b262b, .06, .35, 7], mask: [0x0a0b0d, .1, .2, 0], steel: [0xc9ccce, .32, .55, 0], under: [0x34373a, .85, .1, 0], led: [0xf4f8ff, .2, 0, 8], rubber: [0x232427, .95, 0, 0] };
export class Kit {
  constructor(){ this.g = []; }
  put(geo, m, ax = null){ geo = geo.index ? geo.toNonIndexed() : geo; const n = geo.getAttribute('position').count, [hex, r, me, tag] = M[m] ?? m, c = lin(hex), C = new Float32Array(n * 3), S = new Float32Array(n * 3), A = new Float32Array(n * 3); for (let i = 0; i < n; i++){ C.set(c, i * 3); S.set([r, me, ax ? ax[3] : tag], i * 3); if (ax) A.set([ax[0], ax[1], ax[2]], i * 3); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', geo.getAttribute('position')); o.setAttribute('normal', geo.getAttribute('normal')); o.setAttribute('tint', new THREE.BufferAttribute(C, 3)); o.setAttribute('surf', new THREE.BufferAttribute(S, 3)); o.setAttribute('axle', new THREE.BufferAttribute(A, 3)); this.g.push(o); return this; }
  box(w, h, d, x, y, z, m, rx = 0){ return this.put(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), m); }
  pair(w, h, d, x, y, z, m, rx = 0){ this.box(w, h, d, x, y, z, m, rx); return this.box(w, h, d, -x, y, z, m, rx); }
  // straight bar between two points
  bar(p, q, w, h, m){ const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), l = a.distanceTo(b), g = new THREE.BoxGeometry(w, h, l), t = new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, .001)); g.applyMatrix4(t.setPosition(a.add(b).multiplyScalar(.5))); return this.put(g, m); }
  wheel(x, z, r, w, front, lod){ const ax = [x, r, z, front ? 5 : 4], n = lod ? 8 : 18, side = Math.sign(x); this.put(new THREE.CylinderGeometry(r, r, w, n).rotateZ(Math.PI / 2).translate(x, r, z), M.black, ax); if (lod) return;
    this.put(new THREE.CylinderGeometry(r * .66, r * .66, .02, 14).rotateZ(Math.PI / 2).translate(x + side * (w / 2 + .004), r, z), M.trim, ax); for (let k = 0; k < 5; k++) this.put(new THREE.BoxGeometry(.025, r * .62, r * .17).translate(0, r * .34, 0).rotateX(k * 1.2566).translate(x + side * (w / 2 + .014), r, z), M.chrome, ax); this.put(new THREE.CylinderGeometry(r * .16, r * .16, .04, 8).rotateZ(Math.PI / 2).translate(x + side * (w / 2 + .012), r, z), M.chrome, ax); }
  done(){ return mergeGeometries(this.g); }
}
// a smooth body drawn through cross-sections: `top` is the height of its upper edge along the car, wheel arches are cut out of the lower edge
function loft(L, W, top, clear, wheels, a, r, lod){
  const F = -L / 2, B = L / 2, Z = new Set([F, F + .04, F + .13, F + .32, F + .6, B - .5, B - .25, B - .1, B - .03, B]); for (const t of top) Z.add(t[0]); for (const w of wheels) for (const q of lod ? [-1.001, -.8, 0, .8, 1.001] : [-1.001, -1, -.9, -.7, -.45, -.15, .15, .45, .7, .9, 1, 1.001]) Z.add(w + q * a);
  const z = [...Z].filter(v => v >= F && v <= B).sort((p, q) => p - q), pos = [], idx = [], N = lod ? 5 : 9, up = v => { let i = 0; while (i < top.length - 2 && top[i + 1][0] < v) i++; const [p, h] = top[i], [q, k] = top[i + 1], f = Math.max(0, Math.min(1, (v - p) / (q - p))), s = f * f * (3 - 2 * f); return h + (k - h) * (.5 * f + .5 * s); };
  for (const v of z){ const e = Math.max(0, .62 - Math.min(v - F, B - v)) / .62, w = W / 2 * (1 - .17 * e * e * e), y1 = up(v); let y0 = clear + .12 * e * e; for (const c of wheels) if (Math.abs(v - c) <= a) y0 = Math.max(y0, r + Math.sqrt(Math.max(0, a * a - (v - c) ** 2)));
    const h = y1 - y0, S = lod ? [[w, y0], [w, y0 + h * .55], [w * .985, y1 - .05], [w * .9, y1], [0, y1 + .02]] : [[w * .94, y0], [w * .985, y0 + .02], [w, y0 + h * .25], [w, y0 + h * .55], [w * .992, y1 - h * .16], [w * .975, y1 - .035], [w * .935, y1 - .006], [w * .6, y1 + .015], [0, y1 + .025]];
    for (const s of [1, -1]) for (const [x, y] of s > 0 ? S : S.slice(0, -1).reverse()) pos.push(s * x, y, v); }
  const M = N * 2 - 1; for (let i = 0; i + 1 < z.length; i++) for (let k = 0; k + 1 < M; k++){ const p = i * M + k; idx.push(p, p + 1, p + M, p + 1, p + M + 1, p + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const out = [g.toNonIndexed()];
  for (const [i, f] of [[0, 1], [z.length - 1, 0]]){ const p = []; for (let k = 1; k + 1 < M; k++) for (const q of f ? [0, k + 1, k] : [0, k, k + 1]) p.push(...pos.slice((i * M + q) * 3, (i * M + q) * 3 + 3)); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); c.computeVertexNormals(); out.push(c); } return out; }
function hull(y0, z0, z1, w0, y1, z2, z3, w1, bottom = false){
  const v = [[-w0, y0, z0], [w0, y0, z0], [w0, y0, z1], [-w0, y0, z1], [-w1, y1, z2], [w1, y1, z2], [w1, y1, z3], [-w1, y1, z3]], p = [], uv = [];
  for (const [a, b, c, d] of [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [4, 7, 6, 5], ...(bottom ? [[0, 1, 2, 3]] : [])]) for (const k of [a, b, c, a, c, d]){ p.push(...v[k]); uv.push(0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
// L, W, H, wheelbase, wheel radius, waist height, bonnet height, cowl z, windscreen top z, roof end z, rear window foot z, boot (saloon) or not
function car(o, lod){
  const { L, W, H, wb, r, belt, hood, cowl, top, roof, back, boot = 0, clear = .2, taxi, bed } = o, k = new Kit(), F = -L / 2, B = L / 2, fz = o.fz ?? F + (L - wb) * .47, rz = fz + wb, a = r + .06, w = W / 2, rear = bed ? hood : boot || belt;
  for (const g of loft(L, W, [[F, hood - .2], [F + .1, hood - .11], [F + .4, hood - .05], [(F + cowl) / 2 + .1, hood], [cowl, belt], [back, belt], ...(back < B - .4 ? [[back + .1, rear], [B - .3, rear]] : []), [B - .06, rear - .03], [B, rear - .14]], clear, [fz, rz], a, r, lod)) k.put(g, 'paint');
  k.box(W - .34, .5, wb + 2 * a - .1, 0, clear + .32, (fz + rz) / 2, 'black');      // dark behind the wheel arches
  const wt = w * .77, wb0 = w * .93, y0 = belt - .03, y1 = H - .06; k.put(hull(y0, cowl, back, wb0, y1, top, roof, wt), 'glass'); k.put(hull(y1 - .015, top - .03, roof + .03, wt + .025, H, top + .16, roof - .14, wt - .1), 'paint');
  if (!lod){
    for (const s of [-1, 1]){ const lo = z => [s * (wb0 + .012), y0, z], hi = z => [s * (wt + .012), y1, z], mid = (cowl + back) / 2 + .05; k.bar(lo(cowl), hi(top), .05, .07, 'paint').bar(lo(mid), hi((top + roof) / 2 + .12), .03, .09, 'black').bar(lo(back), hi(roof), .06, boot ? .1 : .16, 'paint'); if (o.pillar) k.bar(lo(o.pillar), hi(o.pillar - .05), .03, .1, 'paint'); k.bar(lo(cowl + .08), lo(back - .05), .02, .03, 'trim');
      for (const z of [cowl + .32, mid + .02, back - (boot ? .1 : .5)]) k.box(.012, belt - clear - .3, .014, s * (w - .001), (belt + clear) / 2 + .1, z, 'black'); for (const z of [mid - .22, back - (boot ? .32 : .72)]) k.box(.035, .035, .17, s * (w + .008), belt - .13, z, 'chrome'); k.box(.18, .12, .1, s * (w + .07), belt + .07, cowl + .42, 'paint').box(.03, .05, .06, s * (w - .02), belt + .03, cowl + .42, 'black'); }
    k.box(W * .52, .13, .05, 0, hood - .3, F + .015, 'black').box(W * .48, .02, .06, 0, hood - .3, F + .005, 'chrome').box(W * .62, .14, .05, 0, clear + .17, F + .03, 'black').box(.44, .11, .02, 0, .47, F - .012, 'plate').box(.44, .11, .02, 0, boot ? .62 : .72, B + .012, 'plate').box(W * .7, .1, .05, 0, clear + .17, B - .03, 'black');
    k.bar([-.45, belt + .03, cowl - .02], [.1, belt + .05, cowl - .01], .02, .02, 'black').bar([.05, belt + .03, cowl - .02], [.6, belt + .05, cowl - .01], .02, .02, 'black'); if (o.rails) k.pair(.04, .05, (roof - top) * .8, wt - .1, H + .03, (top + roof) / 2, 'chrome'); if (o.flare) k.pair(.04, .1, wb - 2 * a, w, clear + .06, (fz + rz) / 2, 'trim');
  }
  k.pair(.36, .12, .3, w * .84 - .19, hood - .25, F + .13, 'head').pair(.1, .1, .3, w * .9 - .03, hood - .24, F + .22, 'head').pair(boot ? .36 : .15, boot ? .14 : .36, .2, w * .84 - (boot ? .17 : .06), boot ? rear - .2 : belt - .14, B - .08, 'tail');
  if (taxi) k.box(.62, .16, .2, 0, H + .08, (top + roof) / 2 - .1, 'sign');
  if (bed){ k.box(W - .12, .02, B - back - .12, 0, hood + .002, (B + back) / 2 - .03, 'bed').pair(.06, .3, B - back - .1, w - .05, hood + .12, (B + back) / 2 - .03, 'paint').box(W - .06, .3, .06, 0, hood + .12, B - .07, 'paint'); }
  for (const [z, f] of [[fz, 1], [rz, 0]]) for (const s of [-1, 1]) k.wheel(s * (w - .12), z, r, .21, f, lod); return k.done();
}
function lorry(lod){ const k = new Kit(), W = 2.1; k.put(hull(.62, -3.05, -1.45, W / 2, 2.35, -2.85, -1.45, W / 2 - .08), 'paint').put(hull(1.42, -3.0, -2.2, W / 2 + .01, 2.12, -2.9, -2.2, W / 2 - .05), 'glass').box(W, .32, 1.6, 0, .55, -2.28, 'black').box(W + .1, 2.1, 4.3, 0, 1.95, .95, 'box').box(.9, .24, 4.4, 0, .74, .9, 'black').pair(.32, .16, .06, .78, .82, -3.08, 'head').pair(.22, .12, .05, .85, .72, 3.1, 'tail');
  if (!lod) k.box(W + .12, .06, 4.32, 0, 1.02, .95, 'trim').box(.03, 2, .03, 0, 1.95, 3.11, 'trim').box(1.2, .2, .05, 0, 1.12, -3.09, 'black').pair(.12, .3, .16, W / 2 + .14, 1.75, -2.85, 'black').box(.44, .11, .02, 0, .5, -3.09, 'plate').box(W, .1, .08, 0, .5, 3.08, 'chrome');
  for (const [z, f] of [[-2.3, 1], [1.75, 0]]) for (const s of [-1, 1]) k.wheel(s * (W / 2 - .14), z, .4, .26, f, lod); return k.done(); }
function bike(lod, parked = false){      // a small motorbike and its rider; parked: without one, and leaning on its stand
  const k = new Kit(), cap = (p, q, r, m) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), l = a.distanceTo(b), g = new THREE.CylinderGeometry(r * .82, r, l, lod ? 5 : 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); k.put(g, m); };
  for (const [z, f] of [[-.62, 1], [.62, 0]]){ const ax = [0, .29, z, f ? 5 : 4]; k.put(new THREE.TorusGeometry(.25, .045, lod ? 4 : 6, lod ? 8 : 16).rotateY(Math.PI / 2).translate(0, .29, z), M.black, ax); if (!lod) for (let i = 0; i < 3; i++) k.put(new THREE.BoxGeometry(.03, .46, .03).rotateX(i * 1.047).translate(0, .29, z), M.chrome, ax); }
  const body = parked ? 'paint' : 'black'; if (parked) k.put(new THREE.BoxGeometry(.2, .26, .62).rotateX(-.12).translate(0, .6, .42), 'paint').put(new THREE.BoxGeometry(.1, .1, .5).rotateX(.35).translate(0, .5, -.05), 'trim').put(new THREE.BoxGeometry(.36, .46, .045).rotateX(-.38).translate(0, .62, -.36), 'paint').put(new THREE.BoxGeometry(.24, .2, .16).rotateX(-.3).translate(0, .95, -.44), 'paint').box(.24, .24, .34, 0, .32, .06, 'steel').put(new THREE.BoxGeometry(.11, .03, .34).rotateX(.25).translate(0, .575, -.66), 'paint').put(new THREE.BoxGeometry(.13, .03, .3).rotateX(-.4).translate(0, .6, .82), 'black'); else k.put(hull(.32, -.1, .5, .1, .72, -.28, .82, .13, true), body).box(.24, .09, .74, 0, .78, .36, 'black').bar([0, .95, -.42], [0, .3, -.62], .07, .09, body).bar([-.3, 1.0, -.36], [.3, 1.0, -.36], .03, .03, 'black').put(hull(.42, -.44, -.3, .17, .95, -.5, -.36, .12, true), parked ? 'trim' : 'white').box(.16, .13, .08, 0, .93, -.5, 'head').box(.14, .08, .05, 0, .7, .85, 'tail').box(.18, .1, .02, 0, .52, .86, 'plate').bar([.12, .3, .1], [.12, .4, .8], .07, .07, 'chrome');
  if (parked){ k.bar([-.1, .3, .15], [-.27, .02, .22], .03, .03, 'trim').box(.3, .24, .26, 0, .98, .78, 'trim'); if (!lod) for (const s of [-1, 1]) k.bar([s * .26, 1.0, -.36], [s * .33, 1.24, -.4], .012, .012, 'black').box(.13, .08, .02, s * .34, 1.27, -.4, 'black'); const g = k.done(); g.rotateZ(.1); return g; }
  cap([0, .8, .28], [0, 1.36, .12], .17, 'paint'); for (const s of [-1, 1]){ cap([s * .1, .84, .24], [s * .17, .62, -.16], .085, 'denim'); cap([s * .17, .62, -.16], [s * .14, .26, .06], .065, 'denim'); k.box(.09, .08, .24, s * .15, .24, 0, 'black'); cap([s * .19, 1.3, .12], [s * .27, 1.05, -.08], .055, 'paint'); cap([s * .27, 1.05, -.08], [s * .27, 1.02, -.34], .045, 'skin'); }
  k.put(new THREE.SphereGeometry(.15, lod ? 6 : 12, lod ? 5 : 9).translate(0, 1.55, .06), 'white').put(new THREE.SphereGeometry(.137, lod ? 5 : 10, lod ? 4 : 7).scale(1, .62, 1).translate(0, 1.54, .025), 'glass'); return k.done(); }
// A long rounded body for buses and trains. rows: [height, half width, what the strip above it is made of]; from z0 to z1. An end { d, lean(y), mat(y, side, m) } is a
// curved nose of depth d that leans back by lean(y); without it that end stays open.
export function shell(k, rows, z0, z1, fore, aft, N = 12){
  const put = (P, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); k.put(g, m); };
  const list = new Map(), add = (m, ...q) => { const n = Array.isArray(m) ? m.join() : m; (list.get(n) ?? list.set(n, { m, P: [] }).get(n)).P.push(...q); }, quad = (m, a, b, c, d) => add(m, ...a, ...b, ...c, ...a, ...c, ...d), edge = (e, s, y) => (s < 0 ? z0 : z1) - s * (e ? e.d + e.lean(y) : 0);
  for (let i = 0; i + 1 < rows.length; i++){ const [y, w, m] = rows[i], [Y, W] = rows[i + 1]; for (const x of [1, -1]){ const a = [x * w, y, edge(fore, -1, y)], b = [x * w, y, edge(aft, 1, y)], c = [x * W, Y, edge(aft, 1, Y)], d = [x * W, Y, edge(fore, -1, Y)]; x > 0 ? quad(m, a, d, c, b) : quad(m, a, b, c, d); }
    for (const [e, s] of [[fore, -1], [aft, 1]]) if (e){ const at = (t, y, w) => { const a = t * Math.PI / 2, c = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** .62 * w, y, edge(e, s, y) + s * e.d * Math.cos(a) ** .62]; }; for (let j = 0; j < N; j++){ const t = -1 + 2 * j / N, u = -1 + 2 * (j + 1) / N, q = [at(t, y, w), at(u, y, w), at(u, Y, W), at(t, Y, W)], n = e.mat?.((y + Y) / 2, Math.abs(t + u) / 2, m) ?? m; s < 0 ? quad(n, q[0], q[3], q[2], q[1]) : quad(n, ...q); } } }
  for (const { m, P } of list.values()) put(P, m); return k; }
export const BUS = { L: 12, W: 2.5, H: 3.1, floor: .42, front: -6 };
// A low-floor city bus: a big curved windscreen, the line number over it, two double doors on the kerb side (the left in Malaysia), the colour of the operator sweeping up behind
function cityBus(lod){
  const k = new Kit(), { L, W, H } = BUS, w = W / 2, F = -L / 2, B = L / 2, cut = 3.1, N = lod ? 6 : 14, up = y => Math.max(0, y - 1.2) * .1;
  const rows = (low, high) => [[.3, w * .97, 'under'], [.42, w, low], [.98, w, low], [1.06, w, 'mask'], [2.52, w * .985, high], [2.9, w * .965, high], [3.02, w * .88, high], [3.08, w * .6, high], [3.1, 0, high]];
  shell(k, rows('paint', 'white'), F, cut, { d: .34, lean: up, mat: (y, u, m) => y > 1.06 && y < 2.9 ? (u < .97 ? 'mask' : m) : y > 1 ? 'white' : m }, null, N); shell(k, rows('paint', 'paint'), cut, B, null, { d: .2, lean: y => Math.max(0, y - 2) * .06, mat: (y, u, m) => y > 1.9 && y < 2.52 && u < .8 ? 'pane' : y < .42 || (y > 1 && y < 1.1) ? 'under' : 'paint' }, N);
  if (!lod) for (let i = 0; i < 5; i++) k.pair(.012, 2.45 - i * .3, .16, w + .002, 1.66 - i * .03, cut - .1 - i * .2, 'paint');
  // windows, a thin frame between them, small sliding lights at the top
  const doors = [[-4.86, 1.2], [-.5, 1.3]], free = (z, s) => s > 0 || doors.every(([d, l]) => Math.abs(z - d) > l / 2 + .62); for (let z = F + 1.9; z < B - .9; z += 1.36) for (const s of [-1, 1]) if (free(z, s)){ k.box(.014, 1.2, 1.26, s * (w - .002), 1.78, z, 'pane'); if (!lod) k.box(.016, .02, 1.26, s * (w + .002), 2.14, z, 'trim').box(.018, .36, .02, s * (w + .002), 2.32, z, 'trim'); }
  k.box(.014, 1.12, .84, w - .002, 1.82, F + .92, 'pane');
  for (const [z, l] of doors){ k.box(.03, 2.18, l + .12, -w + .002, 1.46, z, 'mask'); for (const e of [-1, 1]){ k.box(.02, 1.98, l / 2 - .05, -w - .016, 1.45, z + e * l / 4, 'pane'); if (!lod) k.box(.024, 2.02, .035, -w - .018, 1.45, z + e * (l / 2 - .02), 'trim').box(.05, 1.1, .03, -w - .03, 1.45, z + e * .09, 'chrome'); } }
  for (const [z, f] of [[-3.3, 1], [2.6, 0]]) for (const s of [-1, 1]){ k.put(new THREE.CylinderGeometry(.62, .62, .03, lod ? 8 : 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).rotateX(-Math.PI / 2).translate(s * (w + .002), .48, z), 'black'); k.box(.028, .3, 1.24, s * (w + .002), .42, z, 'black'); k.wheel(s * (w - .13), z, .48, .28, f, lod); if (!lod && !f) k.wheel(s * (w - .46), z, .48, .28, f, true); }
  // the front: line number and destination, wipers, lamps, plate, mirrors on long arms
  k.box(1.78, .27, .03, 0, 2.7, F + .1, 'black', -.1); if (lod) k.box(1.6, .17, .03, 0, 2.7, F + .08, 'sign', -.1); else { for (const [x, l] of [[-.72, .1], [-.57, .13], [-.42, .1]]) k.box(l, .16, .03, x, 2.7, F + .08, 'sign', -.1); for (let i = 0; i < 9; i++) k.box(.07, i % 3 ? .11 : .15, .03, -.18 + i * .115, i % 3 ? 2.68 : 2.7, F + .08, 'sign', -.1); }
  k.pair(.36, .15, .1, .86, .72, F + .1, 'head').pair(.34, .025, .1, .86, .83, F + .1, 'led').pair(.09, .5, .06, 1.06, 1.35, B - .1, 'tail').pair(.09, .16, .06, 1.06, .85, B - .1, 'sign').box(.5, .12, .02, 0, .5, F - .012, 'plate').box(.5, .12, .02, 0, .62, B + .012, 'plate').box(1.0, .17, .03, 0, 2.72, B - .02, 'black').box(.44, .11, .03, -.2, 2.72, B - .005, 'sign');
  k.box(1.9, .26, 2.9, 0, H + .1, -1.2, 'white').box(1.7, .2, 1.8, 0, H + .08, 3.2, 'steel');
  if (!lod){ k.bar([-.7, 1.12, F - .012], [-.05, 1.2, F - .02], .025, .025, 'black').bar([.1, 1.12, F - .012], [.75, 1.2, F - .02], .025, .025, 'black'); for (let i = 0; i < 7; i++) k.box(1.3, .025, .03, 0, .86 + i * .09, B + .008, 'black').box(1.7, .02, .05, 0, H + .24, -2.4 + i * .4, 'trim'); k.box(1.6, .05, .04, 0, .4, F - .005, 'chrome');
    k.pair(.12, .4, .2, w + .22, 2.02, F - .2, 'black').bar([w - .16, 2.86, F + .16], [w + .22, 2.62, F - .2], .045, .045, 'black').bar([w + .22, 2.62, F - .2], [w + .22, 2.2, F - .2], .035, .035, 'black').bar([-w + .16, 2.86, F + .16], [-w - .22, 2.62, F - .2], .045, .045, 'black').bar([-w - .22, 2.62, F - .2], [-w - .22, 2.2, F - .2], .035, .035, 'black'); for (let z = F + 1.4; z < B - 1; z += 2.4) if (Math.abs(z + 3.3) > .8 && Math.abs(z - 2.6) > .8) k.pair(.02, .05, .1, w + .004, .62, z, 'sign'); k.pair(.012, .36, .8, w + .003, .68, B - 1.1, 'trim'); }
  return k.done(); }

const S = (o, len = o.L) => ({ make: lod => car(o, lod), len, wid: o.W, high: o.H, wb: o.wb });
export const MODELS = ANIME ? ANIME_MODELS : {
  saloon: S({ L: 4.62, W: 1.8, H: 1.46, wb: 2.7, r: .33, belt: .95, hood: .92, cowl: -.98, top: -.2, roof: 1.02, back: 1.66, boot: 1.0 }),
  hatch: S({ L: 3.9, W: 1.74, H: 1.52, wb: 2.5, r: .31, belt: .98, hood: .96, cowl: -.95, top: -.28, roof: 1.45, back: 1.8 }),
  taxi: S({ L: 4.5, W: 1.74, H: 1.48, wb: 2.62, r: .31, belt: .95, hood: .92, cowl: -.98, top: -.22, roof: 1.0, back: 1.62, boot: .99, taxi: true }),
  suv: S({ L: 4.6, W: 1.88, H: 1.72, wb: 2.68, r: .37, belt: 1.12, hood: 1.1, cowl: -.98, top: -.3, roof: 1.75, back: 2.14, clear: .26, rails: true, flare: true, pillar: 1.35 }),
  mpv: S({ L: 4.5, W: 1.76, H: 1.7, wb: 2.75, r: .32, belt: 1.02, hood: .98, cowl: -1.25, top: -.4, roof: 1.85, back: 2.14, pillar: 1.3 }),
  pickup: S({ L: 5.3, W: 1.86, H: 1.8, wb: 3.08, r: .39, belt: 1.16, hood: 1.08, cowl: -1.35, top: -.72, roof: .72, back: .88, clear: .3, bed: true, flare: true }),
  van: S({ L: 4.7, W: 1.72, H: 1.96, wb: 2.6, r: .33, belt: 1.1, hood: 1.04, cowl: -1.95, top: -1.4, roof: 2.15, back: 2.28, pillar: .9, fz: -1.35 }),
  lorry: { make: lorry, len: 6.2, wid: 2.2, high: 3, wb: 4.05 },
  bike: { make: bike, len: 1.95, wid: .7, high: 1.7, wb: 1.24 },
  parkedBike: { make: lod => bike(lod, true), len: 1.95, wid: .8, high: 1.3, wb: 1.24 },
  bus: { make: cityBus, len: 12, wid: 2.5, high: 3.2, wb: 5.9 },
};
// One carriage: 0 is the top of the rail (or of the monorail beam), the floor is level with the platform at 1 m, z runs along the train.
// end: -1 or 1 = a cab at that end, 0 = none
export const CAR = { W: 2.75, floor: 1.02, roof: 3.62, sill: 1.86, head: 2.86 };
export const carDoors = (L, kind) => kind === 'monorail' ? [-L * .25, L * .25] : kind === 'light_rail' ? [-L * .32, 0, L * .32] : [-L * .36, -L * .12, L * .12, L * .36];
export function trainCar({ kind, L, end, color }){
  const k = new Kit(), { W, roof, sill, head } = CAR, w = W / 2, mono = kind === 'monorail', line = [color, .3, .12, 0], body = kind === 'rail' || kind === 'subway' ? 'steel' : 'white', lite = kind === 'light_rail';
  // the section: a dark skirt, the body with the colour of its line, a dark window band, a rounded roof
  const rows = [[mono ? -1.1 : .36, w * .93, mono ? body : 'under'], [.62, w * .985, body], [1.12, w, line], [1.34, w, body], [sill - .06, w, 'mask'], [head + .06, w * .985, body], [3.06, w * .975, lite || mono ? line : body], [3.18, w * .95, body], [3.4, w * .84, 'steel'], [3.56, w * .6, 'steel'], [roof + .03, w * .3, 'steel'], [roof + .06, 0, 'steel']];
  const d = { subway: .95, light_rail: .8, monorail: 1.15, rail: .6 }[kind], tilt = { subway: .34, light_rail: .3, monorail: .42, rail: .2 }[kind], lean = y => y > 1.1 ? (y - 1.1) * tilt : (1.1 - y) * .16;
  const nose = { d, lean, mat: (y, u, m) => y > 1.34 && y < 3.18 ? (u < .9 ? 'mask' : m === 'mask' ? 'mask' : body) : y > 1.12 && y < 1.34 ? line : m === 'under' ? 'under' : y < 1.12 ? body : m };
  const z0 = -L / 2 + (end < 0 ? 0 : .28), z1 = L / 2 - (end > 0 ? 0 : .28), a = z0 + (end < 0 ? d + 1.0 : .1), b = z1 - (end > 0 ? d + 1.0 : .1); shell(k, rows, z0, z1, end < 0 ? nose : null, end > 0 ? nose : null);
  // the wall at an end without a cab, and the bellows to the next carriage
  for (const s of [-1, 1]) if (s !== end){ const z = s < 0 ? z0 : z1; k.box(W * .96, 2.86, .04, 0, 2.02, z - s * .02, 'trim').box(W * .7, .3, .04, 0, 3.42, z - s * .02, 'trim'); for (let i = 0; i < 4; i++) k.box(1.62 + (i % 2) * .12, 2.3 + (i % 2) * .1, .08, 0, 2.06, z + s * (.05 + i * .085), 'rubber'); }
  // doors: two leaves with tall windows, a coloured surround and a lit strip over them
  const doors = carDoors(L, kind).filter(z => z > a + .7 && z < b - .7), half = mono || lite ? .66 : .74;
  for (const z of doors){ k.pair(.03, 2.14, half * 2 + .16, w - .004, 2.05, z, 'mask').pair(.03, .06, half * 2, w + .004, 3.0, z, 'led'); for (const e of [-1, 1]) k.pair(.03, 2.02, half - .02, w + .008, 2.03, z + e * half / 2, line).pair(.03, 1.26, half - .2, w + .016, 2.24, z + e * half / 2, 'pane').pair(.02, .3, .03, w + .02, 1.36, z + e * .1, 'chrome'); k.pair(.1, .05, half * 2, w - .01, 1.0, z, 'chrome'); }
  // windows between the doors
  const gaps = [a, ...doors.flatMap(z => [z - half - .2, z + half + .2]), b]; for (let i = 0; i < gaps.length; i += 2){ const p = gaps[i], q = gaps[i + 1], n = Math.max(1, Math.round((q - p) / 1.9)), l = (q - p) / n; if (q - p < .5) continue; for (let j = 0; j < n; j++){ const z = p + (j + .5) * l; k.pair(.02, head - sill - .1, l - .12, w - .004, (sill + head) / 2, z, 'pane').pair(.024, .018, l - .12, w - .002, head - .3, z, 'trim'); } }
  // on the roof: two cooling units with grilles, a cable duct
  for (const z of [(a + b) / 2 - L * .24, (a + b) / 2 + L * .24]){ k.box(1.56, .3, 2.7, 0, roof + .1, z, 'steel'); for (let i = 0; i < 6; i++) k.box(1.3, .03, .12, 0, roof + .26, z - 1 + i * .4, 'trim'); k.pair(.02, .18, 2.3, .79, roof + .1, z, 'trim'); } k.pair(.1, .1, L * .3, .5, roof + .06, (a + b) / 2, 'trim');
  if (mono){ k.pair(.05, .44, L - 1.6, w * .95, -.2, 0, line); for (const z of [-L * .33, L * .33]) k.box(.7, .5, 1.5, 0, .1, z, 'rubber'); }
  else { for (const z of [-L * .34, L * .34]){ k.pair(.16, .3, 2.9, 1.0, .42, z, 'under').box(1.9, .24, .5, 0, .46, z, 'under').pair(.2, .1, .5, 1.24, .3, z, 'rubber'); for (const o of [-1.02, 1.02]) k.put(new THREE.CylinderGeometry(.42, .42, 1.56, 16).rotateZ(Math.PI / 2).translate(0, .42, z + o), 'under').pair(.05, .24, .24, 1.1, .42, z + o, 'steel'); }
    let i = 0; for (let z = -L * .34 + 2.4; z < L * .34 - 2; z += 1.75) k.pair(.5, .42 - (i % 3) * .06, 1.45, 1.0, .42 + (i++ % 3) * .03, z, i % 2 ? 'under' : 'trim'); }
  if (kind === 'rail' && !end) k.bar([0, roof + .15, .4], [0, roof + .75, 1.5], .07, .07, 'black').bar([0, roof + .75, 1.5], [0, roof + 1.3, .5], .05, .05, 'black').box(1.6, .05, .1, 0, roof + 1.32, .4, 'black').box(1.6, .05, .1, 0, roof + 1.32, .65, 'black');
  if (end){ const s = end, f = y => s * (L / 2 - lean(y)), P = (y, x, o = .012) => { const t = Math.min(1, x / w), c = Math.sqrt(Math.max(0, 1 - t ** (2 / .62))) ** .62; return s * (L / 2 - d - lean(y) + d * c + o); };
    // the lamps as two slim strips that turn the corner, the destination over the windscreen, a coupler, a wiper
    for (let i = 0; i < 6; i++){ const x = .62 + i * .1; k.pair(.12, .07, .09, x, 1.44 + i * .035, P(1.44 + i * .035, x), 'head'); } for (let i = 0; i < 4; i++){ const x = .72 + i * .1; k.pair(.11, .05, .08, x, .92, P(.92, x), 'tail'); } if (kind === 'subway') for (let i = 0; i < 9; i++) k.pair(.035, .17, .09, 1.02 - i * .012, 1.72 + i * .15, P(1.72 + i * .15, 1.02 - i * .012, .0), 'led');
    k.box(1.3, .2, .05, 0, 3.0, f(3.0) + s * .015, 'black').box(.96, .12, .05, 0, 3.0, f(3.0) + s * .03, 'sign').bar([-.25, 1.5, f(1.5) + s * .02], [.12, 2.25, f(2.25) + s * .02], .03, .03, 'trim'); if (!mono) k.box(.42, .3, .5, 0, .62, s * (L / 2 + .06), 'under').box(.3, .2, .16, 0, .62, s * (L / 2 + .36), 'steel').box(1.9, .1, .3, 0, .22, s * (L / 2 - .5), 'under');
    for (const y of [1.66]) k.pair(.03, 1.1, .5, w * .93, 2.3, s * (L / 2 - d - lean(2.3) - .3), 'pane'); }
  return k.done(); }
// `state` for each vehicle: how far the wheels have turned, steering, brake lights
export function vehicleMaterial(){
  const u = { uLamps: { value: 0 }, uBlink: { value: 0 } }, m = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }); m.userData.lamps = u.uLamps; m.userData.blink = u.uBlink;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    const turn = `vec3 spin(vec3 v, vec4 s, float w){ float a = s.x, c = cos(a), n = sin(a); v = vec3(v.x, v.y * c + v.z * n, v.z * c - v.y * n); if (w > 4.5){ c = cos(s.y); n = sin(s.y); v = vec3(v.x * c + v.z * n, v.y, v.z * c - v.x * n); } return v; }`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 tint; attribute vec3 surf; attribute vec3 axle; attribute vec4 state; varying vec3 vTint; varying vec3 vSurf; varying float vBrake;\n${turn}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nbool wheel = surf.z > 3.5 && surf.z < 5.5; if (wheel) objectNormal = spin(objectNormal, vec4(state.x, state.y, 0.0, 0.0), surf.z);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (wheel) transformed = axle + spin(position - axle, state, surf.z);')
      .replace('#include <color_vertex>', 'vTint = tint; vSurf = surf; vBrake = state.z;\n#ifdef USE_INSTANCING_COLOR\nif (surf.z > 0.5 && surf.z < 1.5) vTint *= instanceColor;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamps; varying vec3 vTint; varying vec3 vSurf; varying float vBrake;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'if (vSurf.z > 1.5 && vSurf.z < 2.5) totalEmissiveRadiance += vec3(1.0, .92, .74) * uLamps * 2.2; else if (vSurf.z > 2.5 && vSurf.z < 3.5) totalEmissiveRadiance += vec3(1.0, .05, .03) * (uLamps * .8 + vBrake * 1.6); else if (vSurf.z > 5.5 && vSurf.z < 6.5) totalEmissiveRadiance += vec3(1.0, .5, .08) * (.35 + uLamps * .9); else if (vSurf.z > 6.5 && vSurf.z < 7.5) totalEmissiveRadiance += vec3(1.0, .80, .52) * uLamps * .85; else if (vSurf.z > 7.5) totalEmissiveRadiance += vec3(.92, .96, 1.0) * (.55 + uLamps);'); };
  if (ANIME){ const was = m.onBeforeCompile; m.customProgramCacheKey = () => 'animeVehicle'; m.onBeforeCompile = sh => { was(sh);
    sh.vertexShader = sh.vertexShader.replace('varying float vBrake;', 'varying float vBrake; varying float vTurn; varying vec3 vLoc; varying vec2 vGo;').replace('vBrake = state.z;', 'vBrake = state.z; vTurn = state.w; vLoc = position; vGo = modelMatrix[3].xz;\n#ifdef USE_INSTANCING\nvGo = instanceMatrix[3].xz;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('uniform float uLamps;', 'uniform float uLamps; uniform float uBlink; varying float vTurn; varying vec3 vLoc; varying vec2 vGo;').replace('else if (vSurf.z > 7.5) totalEmissiveRadiance', 'else if (vSurf.z > 9.5) totalEmissiveRadiance += vec3(1.0, .42, .04) * 2.4 * uBlink * step(.5, vSurf.z < 10.5 ? -vTurn : vTurn); else if (vSurf.z > 7.5 && vSurf.z < 8.5) totalEmissiveRadiance').replace('#include <opaque_fragment>', ANIME_GLSS + '\n#include <opaque_fragment>'); }; }
  return m; }

// the bus of the bus terminal in Banting (landmarks/banting.js)
export function bus(){
  const c = canvas(512, 128), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#20282e'; g.fillRect(10, 22, 492, 46); g.fillStyle = '#e8e8e6'; for (let x = 58; x < 500; x += 56) g.fillRect(x, 22, 5, 46); g.fillStyle = 'rgba(160,190,210,.25)'; g.fillRect(10, 22, 492, 12); g.fillStyle = '#2b3136'; g.fillRect(70, 24, 34, 88); g.fillRect(290, 24, 34, 88); g.fillStyle = '#33383c'; g.fillRect(0, 114, 512, 14); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 84, 512, 6);
  const wheel = new THREE.CylinderGeometry(.48, .48, .3, 12).rotateZ(Math.PI / 2), G = flat([new THREE.BoxGeometry(2.5, 2.75, 11.4).translate(0, .22, 0)]), col = n => new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3); G.setAttribute('color', col(G.getAttribute('position').count));
  const W = flat([[-1.1, -3.7], [1.1, -3.7], [-1.1, 3.4], [1.1, 3.4]].map(([x, z]) => wheel.clone().translate(x, -.87, z))); W.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(W.getAttribute('position').count * 3).fill(.03), 3)); return { geo: mergeGeometries([G, W]), map: canvasTex(c) };
}

// Traffic models: family cars, SUV, MPV, pickup, van, taxi, lorry, motorbike and city bus, unbranded, in real sizes. Forward is -z,
// wheels touch y = 0, x is right. One mesh and one material for each model: `surf` says what every vertex is made of, so a model is a single draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, canvasTex, lin } from './util.js';

const flat = list => mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
// what things are made of: colour, roughness, metalness, and what they do (1 takes the paint colour, 2 front lamp, 3 tail lamp, 4 turns with the wheel, 5 also steers, 6 sign that is lit at night)
const M = { paint: [0xffffff, .26, .35, 1], white: [0xf3f3f0, .35, .1, 0], glass: [0x0c1114, .05, .3, 0], black: [0x17181a, .75, 0, 0], trim: [0x2a2c2f, .55, .1, 0], chrome: [0xd5d8da, .18, .9, 0], plate: [0x0b0b0c, .5, 0, 0], head: [0xf4f6f8, .12, .1, 2], tail: [0x8c0d10, .2, 0, 3], sign: [0xffa21f, .6, 0, 6], blue: [0x14428c, .35, .1, 0], red: [0xc4161c, .35, .1, 0], skin: [0x9a6a48, .8, 0, 0], denim: [0x27354c, .9, 0, 0], box: [0xe9eae6, .6, .05, 0], bed: [0x202225, .9, 0, 0] };
class Kit {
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
function bike(lod){      // a small motorbike and its rider
  const k = new Kit(), cap = (p, q, r, m) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), l = a.distanceTo(b), g = new THREE.CylinderGeometry(r * .82, r, l, lod ? 5 : 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); k.put(g, m); };
  for (const [z, f] of [[-.62, 1], [.62, 0]]){ const ax = [0, .29, z, f ? 5 : 4]; k.put(new THREE.TorusGeometry(.25, .045, lod ? 4 : 6, lod ? 8 : 16).rotateY(Math.PI / 2).translate(0, .29, z), M.black, ax); if (!lod) for (let i = 0; i < 3; i++) k.put(new THREE.BoxGeometry(.03, .46, .03).rotateX(i * 1.047).translate(0, .29, z), M.chrome, ax); }
  const body = 'black'; k.put(hull(.32, -.1, .5, .1, .72, -.28, .82, .13, true), body).box(.24, .09, .74, 0, .78, .36, 'black').bar([0, .95, -.42], [0, .3, -.62], .07, .09, body).bar([-.3, 1.0, -.36], [.3, 1.0, -.36], .03, .03, 'black').put(hull(.42, -.44, -.3, .17, .95, -.5, -.36, .12, true), 'white').box(.16, .13, .08, 0, .93, -.5, 'head').box(.14, .08, .05, 0, .7, .85, 'tail').box(.18, .1, .02, 0, .52, .86, 'plate').bar([.12, .3, .1], [.12, .4, .8], .07, .07, 'chrome');
  cap([0, .8, .28], [0, 1.36, .12], .17, 'paint'); for (const s of [-1, 1]){ cap([s * .1, .84, .24], [s * .17, .62, -.16], .085, 'denim'); cap([s * .17, .62, -.16], [s * .14, .26, .06], .065, 'denim'); k.box(.09, .08, .24, s * .15, .24, 0, 'black'); cap([s * .19, 1.3, .12], [s * .27, 1.05, -.08], .055, 'paint'); cap([s * .27, 1.05, -.08], [s * .27, 1.02, -.34], .045, 'skin'); }
  k.put(new THREE.SphereGeometry(.15, lod ? 6 : 12, lod ? 5 : 9).translate(0, 1.55, .06), 'white').put(new THREE.SphereGeometry(.137, lod ? 5 : 10, lod ? 4 : 7).scale(1, .62, 1).translate(0, 1.54, .025), 'glass'); return k.done(); }
export const BUS = { L: 12, W: 2.5, H: 3.1, floor: .42, front: -6 };
function cityBus(lod){
  const k = new Kit(), { L, W, H } = BUS, w = W / 2; const plan = (hw, l, rad) => { const s = new THREE.Shape(); s.moveTo(-hw + rad, -l / 2); s.lineTo(hw - rad, -l / 2); s.quadraticCurveTo(hw, -l / 2, hw, -l / 2 + rad); s.lineTo(hw, l / 2 - rad); s.quadraticCurveTo(hw, l / 2, hw - rad, l / 2); s.lineTo(-hw + rad, l / 2); s.quadraticCurveTo(-hw, l / 2, -hw, l / 2 - rad); s.lineTo(-hw, -l / 2 + rad); s.quadraticCurveTo(-hw, -l / 2, -hw + rad, -l / 2); return s; };
  const slab = (hw, l, y0, y1, m, rad = .22) => k.put(new THREE.ExtrudeGeometry(plan(hw, l, rad), { depth: y1 - y0, bevelEnabled: false, curveSegments: lod ? 1 : 4 }).rotateX(-Math.PI / 2).translate(0, y0, 0), m);
  slab(w, L, .32, .98, 'paint'); slab(w + .005, L + .01, .98, 1.12, 'white'); slab(w - .012, L - .02, 1.12, 2.5, 'glass'); slab(w, L, 2.5, 2.98, 'white'); slab(w - .16, L - .5, 2.98, H, 'white', .3); k.box(1.9, .24, 3, 0, H + .06, .8, 'white').box(1.7, .26, .03, 0, 2.72, -L / 2 - .012, 'black').box(1.5, .17, .03, 0, 2.72, -L / 2 - .02, 'sign').box(1.1, .16, .03, 0, 2.7, L / 2 + .012, 'black');
  for (const [z, f] of [[-3.3, 1], [2.6, 0]]) for (const s of [-1, 1]){ k.box(.02, .62, 1.24, s * (w + .002), .55, z, 'black'); k.wheel(s * (w - .13), z, .48, .28, f, lod); }
  k.pair(.42, .16, .06, .92, .72, -L / 2 - .01, 'head').pair(.16, .42, .05, 1.08, .8, L / 2 + .01, 'tail').box(.5, .12, .02, 0, .5, -L / 2 - .02, 'plate').box(1.5, .5, .03, 0, .78, L / 2 + .015, 'trim');
  if (!lod){ for (let z = -L / 2 + 1.5; z < L / 2 - .4; z += 1.42) k.pair(.02, 1.4, .07, w - .004, 1.8, z, 'black'); for (const [z, d] of [[-5.15, 1.15], [-.4, 1.25]]){ k.box(.03, 2.12, d, -w - .004, 1.42, z, 'trim').box(.02, 1.92, d / 2 - .09, -w - .02, 1.44, z - d / 4, 'glass').box(.02, 1.92, d / 2 - .09, -w - .02, 1.44, z + d / 4, 'glass'); }      // doors on the kerb side: the left in Malaysia
    k.pair(.1, .34, .2, w + .2, 2.1, -L / 2 - .16, 'black').bar([w - .1, 2.5, -L / 2 + .1], [w + .2, 2.28, -L / 2 - .16], .04, .04, 'black').bar([-w + .1, 2.5, -L / 2 + .1], [-w - .2, 2.28, -L / 2 - .16], .04, .04, 'black').pair(.015, .1, L - 1, w + .006, .9, 0, 'red'); }
  return k.done(); }

const S = (o, len = o.L) => ({ make: lod => car(o, lod), len, wid: o.W, high: o.H, wb: o.wb });
export const MODELS = {
  saloon: S({ L: 4.62, W: 1.8, H: 1.46, wb: 2.7, r: .33, belt: .95, hood: .92, cowl: -.98, top: -.2, roof: 1.02, back: 1.66, boot: 1.0 }),
  hatch: S({ L: 3.9, W: 1.74, H: 1.52, wb: 2.5, r: .31, belt: .98, hood: .96, cowl: -.95, top: -.28, roof: 1.45, back: 1.8 }),
  taxi: S({ L: 4.5, W: 1.74, H: 1.48, wb: 2.62, r: .31, belt: .95, hood: .92, cowl: -.98, top: -.22, roof: 1.0, back: 1.62, boot: .99, taxi: true }),
  suv: S({ L: 4.6, W: 1.88, H: 1.72, wb: 2.68, r: .37, belt: 1.12, hood: 1.1, cowl: -.98, top: -.3, roof: 1.75, back: 2.14, clear: .26, rails: true, flare: true, pillar: 1.35 }),
  mpv: S({ L: 4.5, W: 1.76, H: 1.7, wb: 2.75, r: .32, belt: 1.02, hood: .98, cowl: -1.25, top: -.4, roof: 1.85, back: 2.14, pillar: 1.3 }),
  pickup: S({ L: 5.3, W: 1.86, H: 1.8, wb: 3.08, r: .39, belt: 1.16, hood: 1.08, cowl: -1.35, top: -.72, roof: .72, back: .88, clear: .3, bed: true, flare: true }),
  van: S({ L: 4.7, W: 1.72, H: 1.96, wb: 2.6, r: .33, belt: 1.1, hood: 1.04, cowl: -1.95, top: -1.4, roof: 2.15, back: 2.28, pillar: .9, fz: -1.35 }),
  lorry: { make: lorry, len: 6.2, wid: 2.2, high: 3, wb: 4.05 },
  bike: { make: bike, len: 1.95, wid: .7, high: 1.7, wb: 1.24 },
  bus: { make: cityBus, len: 12, wid: 2.5, high: 3.2, wb: 5.9 },
};
// One carriage: 0 is the top of the rail (or of the monorail beam), the floor is level with the platform at 1 m, z runs along the train.
// end: -1 or 1 = a cab at that end, 0 = none
export const CAR = { W: 2.75, floor: 1.02, roof: 3.62, sill: 1.86, head: 2.86 };
export const carDoors = (L, kind) => kind === 'monorail' ? [-L * .25, L * .25] : kind === 'light_rail' ? [-L * .32, 0, L * .32] : [-L * .36, -L * .12, L * .12, L * .36];
export function trainCar({ kind, L, end, color }){
  const k = new Kit(), { W, floor, roof, sill, head } = CAR, w = W / 2, z0 = -L / 2 + (end < 0 ? 1.5 : 0), z1 = L / 2 - (end > 0 ? 1.5 : 0), len = z1 - z0, mid = (z0 + z1) / 2, line = [color, .35, .1, 0], pane = (y0, y1, m, o = 0) => k.box(W + o, y1 - y0, len, 0, (y0 + y1) / 2, mid, m);
  pane(.42, sill, 'white'); pane(1.5, 1.68, line, .012); pane(sill, head, 'glass', -.03); pane(head, 3.3, 'white'); pane(3.12, 3.24, line, .012); k.put(hull(3.3, z0, z1, w, roof, z0, z1, w - .42), 'white');
  k.box(1.5, .26, len * .4, 0, roof + .1, mid, 'trim');
  for (const z of carDoors(L, kind)) if (Math.abs(z - mid) < len / 2 - .7){ k.pair(.03, 2.02, 1.5, w + .004, 2.04, z, line).pair(.03, 1.94, .66, w + .016, 2.02, z - .36, 'white').pair(.03, 1.94, .66, w + .016, 2.02, z + .36, 'white').pair(.03, .98, .44, w + .024, 2.36, z - .36, 'glass').pair(.03, .98, .44, w + .024, 2.36, z + .36, 'glass'); }
  for (const s of end ? [end] : []){ const a = s < 0 ? [-L / 2, z0] : [z1, L / 2], at = (t, y, x) => [x, y, s < 0 ? a[1] - t * 1.5 : a[0] + t * 1.5]; const quad = (p, q, r, t, m) => { const g = new THREE.BufferGeometry(), v = [p, q, r, p, r, t].flat(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); k.put(g, m); };
    const P = [[.42, .82, w * .84], [1.3, 1, w * .88], [sill, .92, w * .86], [head, .42, w * .8], [roof, .12, w * .62]], B = [[.42, w], [1.3, w], [sill, w], [head, w], [roof, w - .42]]; for (let i = 0; i < 4; i++){ const [y0, t0, x0] = P[i], [y1, t1, x1] = P[i + 1], f = i === 2 ? 'glass' : i === 3 ? 'white' : i ? line : 'white'; quad(at(t0, y0, -x0), at(t0, y0, x0), at(t1, y1, x1), at(t1, y1, -x1), f); for (const e of [-1, 1]) quad(at(0, y0, e * B[i][1]), at(t0, y0, e * x0), at(t1, y1, e * x1), at(0, y1, e * B[i + 1][1]), i === 2 ? 'glass' : 'white'); }
    k.pair(.3, .16, .12, .78, 1.12, (s < 0 ? a[1] - 1.42 : a[0] + 1.42), 'head').pair(.2, .1, .1, .5, .82, (s < 0 ? a[1] - 1.36 : a[0] + 1.36), 'tail').box(1.1, .2, .06, 0, 3.0, (s < 0 ? a[1] - .62 : a[0] + .62), 'sign'); }
  if (kind === 'monorail') k.pair(.52, 1.55, len - .6, w - .3, -.32, mid, 'white').pair(.03, .5, len - 1.4, w - .02, -.5, mid, line); else { k.box(W - .5, .3, len - .4, 0, .34, mid, 'black'); for (const z of [-L * .34, L * .34]) for (const o of [-1.05, 1.05]) k.put(new THREE.CylinderGeometry(.4, .4, 1.6, 14).rotateZ(Math.PI / 2).translate(0, .4, z + o), 'black'); }
  if (kind === 'rail' && !end) k.bar([0, roof + .15, 1], [0, roof + 1.2, 2.2], .06, .06, 'black').box(1.5, .05, .3, 0, roof + 1.22, 2.2, 'black');
  k.box(1.5, 2.1, L - (end ? 1.6 : -.7), 0, 2.05, -end * .8, 'trim'); return k.done(); }      // the gangway between carriages
// `state` for each vehicle: how far the wheels have turned, steering, brake lights
export function vehicleMaterial(){
  const u = { uLamps: { value: 0 } }, m = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }); m.userData.lamps = u.uLamps;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    const turn = `vec3 spin(vec3 v, vec4 s, float w){ float a = s.x, c = cos(a), n = sin(a); v = vec3(v.x, v.y * c + v.z * n, v.z * c - v.y * n); if (w > 4.5){ c = cos(s.y); n = sin(s.y); v = vec3(v.x * c + v.z * n, v.y, v.z * c - v.x * n); } return v; }`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 tint; attribute vec3 surf; attribute vec3 axle; attribute vec4 state; varying vec3 vTint; varying vec3 vSurf; varying float vBrake;\n${turn}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nbool wheel = surf.z > 3.5 && surf.z < 5.5; if (wheel) objectNormal = spin(objectNormal, vec4(state.x, state.y, 0.0, 0.0), surf.z);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (wheel) transformed = axle + spin(position - axle, state, surf.z);')
      .replace('#include <color_vertex>', 'vTint = tint; vSurf = surf; vBrake = state.z;\n#ifdef USE_INSTANCING_COLOR\nif (surf.z > 0.5 && surf.z < 1.5) vTint *= instanceColor;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamps; varying vec3 vTint; varying vec3 vSurf; varying float vBrake;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'if (vSurf.z > 1.5 && vSurf.z < 2.5) totalEmissiveRadiance += vec3(1.0, .92, .74) * uLamps * 2.2; else if (vSurf.z > 2.5 && vSurf.z < 3.5) totalEmissiveRadiance += vec3(1.0, .05, .03) * (uLamps * .8 + vBrake * 1.6); else if (vSurf.z > 5.5) totalEmissiveRadiance += vec3(1.0, .5, .08) * (.35 + uLamps * .9);'); };
  return m; }

// the bus of the bus terminal in Banting (landmarks/banting.js)
export function bus(){
  const c = canvas(512, 128), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#20282e'; g.fillRect(10, 22, 492, 46); g.fillStyle = '#e8e8e6'; for (let x = 58; x < 500; x += 56) g.fillRect(x, 22, 5, 46); g.fillStyle = 'rgba(160,190,210,.25)'; g.fillRect(10, 22, 492, 12); g.fillStyle = '#2b3136'; g.fillRect(70, 24, 34, 88); g.fillRect(290, 24, 34, 88); g.fillStyle = '#33383c'; g.fillRect(0, 114, 512, 14); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 84, 512, 6);
  const wheel = new THREE.CylinderGeometry(.48, .48, .3, 12).rotateZ(Math.PI / 2), G = flat([new THREE.BoxGeometry(2.5, 2.75, 11.4).translate(0, .22, 0)]), col = n => new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3); G.setAttribute('color', col(G.getAttribute('position').count));
  const W = flat([[-1.1, -3.7], [1.1, -3.7], [-1.1, 3.4], [1.1, 3.4]].map(([x, z]) => wheel.clone().translate(x, -.87, z))); W.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(W.getAttribute('position').count * 3).fill(.03), 3)); return { geo: mergeGeometries([G, W]), map: canvasTex(c) };
}

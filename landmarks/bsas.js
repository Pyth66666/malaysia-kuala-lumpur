// Bangunan Sultan Abdul Samad (1897, A. C. Norman), built from the OSM footprint and photos: real arches, stair
// turrets and the 41.2 m clock tower. Same model as the documentary film.
// Local frame, metres: +x runs south along the facade, +z faces the Padang (west), y up. Clock tower near x = 1.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, canvas, finish, LITE } from '../render/util.js';

const G1 = 6.3, G2 = 11.7;                       // floor levels: first floor, cornice
const buckets = () => ({ brick: [], trim: [], dark: [], roof: [], copper: [], white: [], clock: [] });

function clean(g){
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
const box = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };
const lathe = (prof, x, y, z, seg = 28) => { const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(Math.max(r, .001), h)), seg); g.translate(x, y, z); return g; };

// horseshoe opening: half width a, springing height ys, from y0
function archPath(p, cx, y0, a, ys, tip = .16){
  const r = a * 1.13, cy = ys + Math.sqrt(r * r - a * a), a0 = Math.asin((ys - cy) / r);
  p.moveTo(cx + a, y0); p.lineTo(cx + a, ys);
  const N = 12; for (let i = 0; i <= N; i++){ const t = a0 + (Math.PI - 2 * a0) * i / N, k = Math.pow(Math.max(0, Math.sin(t)), 6) * tip * a; p.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r + k); }
  p.lineTo(cx - a, y0); p.lineTo(cx + a, y0);
  return { r, cy, a0, tip };
}
function ringSegs(cx, A, a, w, depth, z){           // striped voussoirs around an arch
  const out = [[], []], N = LITE ? 7 : 11;
  for (let k = 0; k < N; k++){
    const s = new THREE.Shape(), t0 = A.a0 + (Math.PI - 2 * A.a0) * k / N, t1 = A.a0 + (Math.PI - 2 * A.a0) * (k + 1) / N, P = (t, r) => [cx + Math.cos(t) * r, A.cy + Math.sin(t) * r + Math.pow(Math.max(0, Math.sin(t)), 6) * A.tip * a];
    s.moveTo(...P(t0, A.r)); s.lineTo(...P(t0, A.r + w)); s.lineTo(...P((t0 + t1) / 2, A.r + w)); s.lineTo(...P(t1, A.r + w)); s.lineTo(...P(t1, A.r)); s.lineTo(...P((t0 + t1) / 2, A.r));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.translate(0, 0, z); out[k % 2].push(g);
  }
  return out;
}
const bayCache = new Map();
// one bay of the facade in its own frame: x 0..w, outer face at z = 0, wall runs back to z = -0.55
function bay(w, lower, upper, y0, y1, y2){
  const key = [w.toFixed(2), lower, upper, y0, y1, y2].join(); if (bayCache.has(key)) return bayCache.get(key);
  const B = { brick: [], trim: [], dark: [] }, D = .55;
  const panel = (a, b, arches) => {
    const s = new THREE.Shape(); s.moveTo(0, a); s.lineTo(w, a); s.lineTo(w, b); s.lineTo(0, b); s.lineTo(0, a);
    for (const [cx, base, half, spring] of arches){
      const h = new THREE.Path(), A = archPath(h, cx, base, half, spring); s.holes.push(h);
      const [c, d] = ringSegs(cx, A, half, Math.min(.34, half * .3), .1, 0); B.trim.push(...c); B.brick.push(...d);
      for (const q of [-1, 1]) B.trim.push(box(cx + q * half - .13, base, -.42, cx + q * half + .13, spring + .1, .07));
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: LITE ? 3 : 6 }); g.translate(0, 0, -D); B.brick.push(g);
  };
  if (lower === 'arch') panel(y0, y1, [[w / 2, y0 + .05, Math.min(1.32, w * .36), y0 + 3.05]]);
  else if (lower === 'solid') panel(y0, y1, []);
  if (upper === 'twin'){ const q = Math.min(.66, w * .18); panel(y1, y2, [[w / 2 - q * 1.32, y1 + .95, q, y1 + 3.0], [w / 2 + q * 1.32, y1 + .95, q, y1 + 3.0]]); }
  else if (upper === 'arch') panel(y1, y2, [[w / 2, y1 + .95, Math.min(1.0, w * .34), y1 + 2.85]]);
  else if (upper === 'solid') panel(y1, y2, []);
  if (!LITE && upper && upper !== 'solid') for (let x = .3; x < w; x += .42) B.trim.push(box(x - .07, y1 + .15, -.32, x + .07, y1 + .85, -.18));
  B.trim.push(box(0, y1 - .28, -.1, w, y1 + .1, .2), box(0, y1 + .84, -.4, w, y1 + 1.0, .1), box(0, y2 - .5, -.1, w, y2, .32), box(0, y0, -.1, w, y0 + .7, .12));
  B.trim.push(box(-.2, y0, -.1, .2, y2, .14));
  B.dark.push(box(0, y1 - .35, -3.2, w, y1 - .1, -.5));
  const R = {}; for (const k in B) R[k] = B[k].length ? mergeGeometries(B[k].map(clean)) : null;
  bayCache.set(key, R); return R;
}

// where the local frame sits in the city: the clock tower corner in OSM, x axis along Jalan Raja
export const ORIGIN = [-1926, 1011], ROT = Math.atan2(-0.978017, -0.208526);
const at = (x, z) => [ORIGIN[0] + x * Math.cos(ROT) + z * Math.sin(ROT), ORIGIN[1] - x * Math.sin(ROT) + z * Math.cos(ROT)];
// walls you cannot walk through: [x0, x1, z0, z1, height]
export const SOLIDS = [[-71.8, 73.2, -24, -7.1, 12], [-71.8, -53.6, -7.1, -3, 13], [55.1, 73.2, -7.1, -3, 13], [-12.8, 14.3, -7.1, -3.6, 13], [-39.3, -11, -42.8, -24, 12], [1.5, 20, -30.7, -24, 12], [55, 73, -54, -24, 12], [14, 70.5, -77, -54, 12], [84, 151.5, -25, -1.2, 12], [73.2, 84, -21, -15, 12], [-37, -29.2, -7.1, -.5, 12], [31, 38.8, -7.1, -.5, 12]]
  .map(([a, b, c, d, h]) => { const [x, z] = at((a + b) / 2, (c + d) / 2); return { x, z, w: b - a, d: d - c, h, ry: ROT }; });

export const buildBsas = () => finish(bsasSteps());
export function* bsasSteps(){
  const main = buckets(), post = buckets(); let P = main;
  const put = (k, g) => P[k].push(clean(g));
  const M = new THREE.Matrix4();
  // wall from a to b; the outside is on the left when walking a -> b seen from above with z down... fixed by `flip`
  function wall(ax, az, bx, bz, o = {}){
    const { y0 = 0, y1 = G1, y2 = G2, lower = 'arch', upper = 'twin', bw = 3.7, inner = true } = o, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / bw)), w = L / n, ang = Math.atan2(-(bz - az), bx - ax);
    const b = bay(w, lower, upper, y0, y1, y2);
    for (let i = 0; i < n; i++){ M.makeRotationY(ang).setPosition(ax + (bx - ax) * i / n, 0, az + (bz - az) * i / n); for (const k of ['brick', 'trim', 'dark']) if (b[k]) P[k].push(b[k].clone().applyMatrix4(M)); }
    // crenellated parapet
    const m = []; for (let x = .3; x < L; x += .85) m.push(box(x - .26, y2 + .55, -.35, x + .26, y2 + 1.15, .1)); m.push(box(0, y2, -.4, L, y2 + .6, .06));
    for (let i = 0; i <= n; i += 2) m.push(box(i * w - .32, y2, -.45, i * w + .32, y2 + 1.7, .16));
    const g = mergeGeometries(m.map(clean)); M.makeRotationY(ang).setPosition(ax, 0, az); P.trim.push(g.applyMatrix4(M));
    if (inner){ const d = clean(box(0, y0, -3.3, L, y2, -3.1)); P.dark.push(d.applyMatrix4(M)); }
  }
  const hip = (x0, x1, z0, z1, y, h) => {             // hipped tile roof
    const lx = x1 - x0, lz = z1 - z0, q = Math.min(lx, lz) / 2, A = [x0, y, z0], B = [x1, y, z0], C = [x1, y, z1], D = [x0, y, z1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const R1 = lx > lz ? [x0 + q, y + h, cz] : [cx, y + h, z0 + q], R2 = lx > lz ? [x1 - q, y + h, cz] : [cx, y + h, z1 - q];
    const T = lx > lz ? [[A, R1, R2], [A, R2, B], [B, R2, C], [C, R2, R1], [C, R1, D], [D, R1, A]] : [[A, R1, B], [B, R1, R2], [B, R2, C], [C, R2, D], [D, R2, R1], [D, R1, A]];
    const p = [], u = []; for (const t of T) for (const v of t){ p.push(...v); u.push(v[0] / 2, v[2] / 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); P.roof.push(g);
  };
  // rectangular range with arcades on the listed sides
  function range(x0, x1, z0, z1, o = {}){
    const f = o.sides ?? 'fbnr';                      // f = +z (Padang), b = -z (river), n = -x, r = +x
    if (f.includes('f')) wall(x0, z1, x1, z1, o); if (f.includes('b')) wall(x1, z0, x0, z0, o); if (f.includes('n')) wall(x0, z0, x0, z1, o); if (f.includes('r')) wall(x1, z1, x1, z0, o);
    hip(x0 + .5, x1 - .5, z0 + .5, z1 - .5, (o.y2 ?? G2) + .1, o.roof ?? 3.2);
  }
  const finial = (x, y, z, s = 1, k = 'copper') => put(k, lathe([[.22, 0], [.34, .25], [.1, .55], [.26, .9], [.08, 1.2], [.2, 1.5], [.05, 1.8], [.12, 2.05], [.02, 2.9], [0, 3]].map(([r, h]) => [r * s, h * s]), x, y, z, 10));
  const bulb = (r, h) => [[r * .9, 0], [r * 1.0, h * .1], [r * 1.045, h * .25], [r * 1.02, h * .42], [r * .92, h * .58], [r * .74, h * .74], [r * .5, h * .87], [r * .24, h * .96], [0, h]];
  const gable = (x0, x1, z, y, h, face) => {          // stepped Mughal gable over the end pavilions
    const s = new THREE.Shape(), c = (x0 + x1) / 2, w = (x1 - x0) / 2; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, .9); s.lineTo(w * .8, 1.0); s.lineTo(w * .42, h * .62); s.lineTo(w * .4, h * .74); s.lineTo(w * .2, h * .8); s.quadraticCurveTo(w * .16, h * .97, 0, h * 1.04); s.quadraticCurveTo(-w * .16, h * .97, -w * .2, h * .8); s.lineTo(-w * .4, h * .74); s.lineTo(-w * .42, h * .62); s.lineTo(-w * .8, 1.0); s.lineTo(-w, .9);
    const g = new THREE.ExtrudeGeometry(s, { depth: .6, bevelEnabled: false }); g.translate(c, y, z - .3); put('brick', g);
    for (const q of [-1, 1]){ const a = [w * .8, 1.0], b = [w * .42, h * .62], L = Math.hypot(a[0] - b[0], a[1] - b[1]), t = clean(new THREE.BoxGeometry(L, .35, .95)); t.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) * 1); if (q < 0) t.scale(-1, 1, 1); t.translate(c + q * (a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2, z); if (q < 0) flipWinding(t); P.trim.push(t); }
    for (const q of [-1, 1]){ put('trim', box(c + q * w - .55, y - .3, z - .55, c + q * w + .55, y + 2.0, z + .55)); put('trim', box(c + q * w - .75, y + 2.0, z - .75, c + q * w + .75, y + 2.35, z + .75)); put('trim', lathe([[.5, 0], [.42, .5], [.18, 1.0], [.32, 1.3], [.12, 1.7], [0, 2.6]], c + q * w, y + 2.35, z, 10)); }
  };
  function flipWinding(g){ for (const n of ['position', 'normal', 'uv']){ const a = g.attributes[n], s = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < s; k++){ const t = a.array[(i + 1) * s + k]; a.array[(i + 1) * s + k] = a.array[(i + 2) * s + k]; a.array[(i + 2) * s + k] = t; } } }

  // ---- 1894-97: the long front range, end pavilions and north arm ----
  const F = -7.1, Bk = -24;
  yield; for (const [a, b] of [[-53.6, -37.3], [-28.9, -12.8], [14.3, 30.7], [39.1, 55.1]]) wall(a, F, b, F);
  yield; wall(73.2, Bk, 55, Bk); wall(55, Bk, 20, Bk); wall(1.5, Bk, -11, Bk); wall(-39, Bk, -65.6, Bk);
  yield; hip(-54, -12.8, Bk + .5, F - .5, G2 + .1, 3.4); hip(14.3, 55.5, Bk + .5, F - .5, G2 + .1, 3.4);
  const PH = 13.4;
  yield; for (const [a, b] of [[-71.8, -53.6], [55.1, 73.2]]){ yield; range(a, b, -20.5, -3.0, { y2: PH, upper: 'twin', roof: 3 }); yield; gable(a, b, -3.2, PH + .3, 5.6); gable(a, b, -20.3, PH + .3, 5.0); }
  yield; range(-39.3, -11, -42.8, Bk, { sides: 'bnr' });
  yield; range(1.5, 20, -30.7, Bk, { sides: 'bnr', roof: 1.8 });
  // centre block and attic
  yield; range(-12.8, 14.3, -20, -3.6, { y2: 12.6, roof: .4 });
  yield; put('brick', box(-9, 12.6, -18, 10.8, 15.6, -5.2)); put('trim', box(-9.3, 15.3, -18.3, 11.1, 15.9, -4.9)); for (let x = -8.8; x < 11; x += 1) put('trim', box(x - .3, 15.9, -5.3, x + .3, 16.5, -4.95));
  // carriage porch with its white kiosks
  yield; wall(-6.6, 4.4, 8.4, 4.4, { y1: 6.2, y2: 6.6, upper: null, bw: 5, inner: false }); wall(-6.6, -3.6, -6.6, 4.4, { y1: 6.2, y2: 6.6, upper: null, bw: 4, inner: false }); wall(8.4, 4.4, 8.4, -3.6, { y1: 6.2, y2: 6.6, upper: null, bw: 4, inner: false });
  yield; put('trim', box(-6.6, 6.0, -3.6, 8.4, 6.5, 4.4));
  yield; for (const x of [-6.4, -1.6, 3.4, 8.2]){ for (const [a, b] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) put('white', lathe([[.16, 0], [.12, .2], [.12, 1.7], [.2, 1.9]], x + a, 7.2, 4.2 + b, 6)); put('white', box(x - .95, 9.1, 3.25, x + .95, 9.35, 5.15)); put('white', lathe([[.7, 0], [.95, .35], [.98, .7], [.7, 1.15], [.3, 1.5], [.1, 1.9], [0, 2.4]], x, 9.35, 4.2, 14)); }
  // round stair turrets
  yield; for (const cx of [-33.1, 34.9]){
    const cz = -4.2, r = 4.35, N = 12, pt = (i, q = r) => { const a = -i / N * Math.PI * 2; return [cx + Math.cos(a) * q, cz + Math.sin(a) * q]; };
    for (let i = 0; i < N; i++){ const [x0, z0] = pt(i), [x1, z1] = pt(i + 1); wall(x0, z0, x1, z1, { lower: "solid", upper: 'arch', bw: 9, y2: 12.4, inner: false }); }
    put('dark', lathe([[3.3, 0], [3.3, 12.4]], cx, 0, cz, 20));
    for (let i = 0; i < 22; i++){ const a = -.2 + i / 21 * 2.6, g = clean(box(-.42, 0, -.12, .42, .35, .22)); g.rotateY(Math.PI / 2 - a); g.translate(cx + Math.cos(a) * 4.45, 1.0 + i * .215, cz + Math.sin(a) * 4.45); P.trim.push(g); }
    put('brick', lathe([[3.75, 12.4], [3.75, 17.4]], cx, 0, cz, 32)); put('trim', lathe([[3.75, 12.9], [4.0, 13.0], [4.0, 13.4], [3.75, 13.5]], cx, 0, cz, 32));
    yield; for (let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2, s = new THREE.Shape(); archPath(s, 0, 0, .42, 1.5); const g = clean(new THREE.ShapeGeometry(s)); g.rotateY(a); g.translate(cx + Math.sin(a) * 3.82, 14.2, cz + Math.cos(a) * 3.82); P.dark.push(g); for (const q of [-1, 1]){ const c = clean(box(q * .56 - .1, 0, 0, q * .56 + .1, 2.2, .2)); c.rotateY(a); c.translate(cx + Math.sin(a) * 3.72, 14.0, cz + Math.cos(a) * 3.72); P.trim.push(c); } }
    put('trim', lathe([[3.75, 16.9], [4.25, 17.3], [4.45, 17.7], [4.45, 18.1], [3.6, 18.2]], cx, 0, cz, 36)); for (let i = 0; i < 30; i++){ const a = i / 30 * Math.PI * 2, c = clean(box(-.26, 18.0, -.12, .26, 18.75, .12)); c.rotateY(a); c.translate(cx + Math.sin(a) * 4.25, 0, cz + Math.cos(a) * 4.25); P.trim.push(c); }
    put('copper', lathe(bulb(4.0, 5.9), cx, 18.2, cz, 40)); finial(cx, 24.0, cz, 1.35);
  }
  // clock tower, 41.2 m to the tip of the finial
  yield; { const cx = .9, cz = -11.2, w = 3.75, sq = (h0, h1, q, k) => put(k, box(cx - q, h0, cz - q, cx + q, h1, cz + q));
    sq(12, 26.2, w, 'brick'); sq(15.6, 16.6, w + .45, 'trim'); sq(20.6, 20.9, w + .12, 'trim');
    for (let f = 0; f < 4; f++) for (const q of [-1, 0, 1]){ const a = f * Math.PI / 2, add = (k, g) => { g = clean(g); g.rotateY(a); g.translate(cx + Math.sin(a) * (w + .03), 0, cz + Math.cos(a) * (w + .03)); P[k].push(g); };
      const s = new THREE.Shape(); archPath(s, q * 2.25, 17.3, .5, 23.2); add('trim', new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: false })); const v = new THREE.Shape(); archPath(v, q * 2.25, 19.4, .26, 21.4); const g = new THREE.ShapeGeometry(v); g.translate(0, 0, .16); add('dark', g); add('trim', box(q * 2.25 - 1.18, 16.6, 0, q * 2.25 - .98, 25, .24)); if (q === 1) add('trim', box(3.2, 16.6, 0, 3.75, 25, .24)); }
    for (let i = 0; i < 3; i++) sq(25 + i * .42, 25.42 + i * .42, w + .18 + i * .22, 'trim');
    sq(26.2, 31.4, w + .25, 'brick'); sq(31.2, 31.8, w + .7, 'trim');
    for (let f = 0; f < 4; f++){ const a = f * Math.PI / 2, W = w + .27, add = (k, g) => { g = clean(g); g.rotateY(a); g.translate(cx + Math.sin(a) * W, 0, cz + Math.cos(a) * W); P[k].push(g); };
      const c = new THREE.CircleGeometry(1.55, 40); c.translate(0, 28.9, .1); add('clock', c); const t = new THREE.TorusGeometry(1.68, .2, 8, 36); t.translate(0, 28.9, .08); add('trim', t);
      const s = new THREE.Shape(); s.moveTo(-2.3, 0); s.lineTo(2.3, 0); s.quadraticCurveTo(2.0, 1.2, .9, 1.7); s.quadraticCurveTo(.3, 2.0, 0, 3.0); s.quadraticCurveTo(-.3, 2.0, -.9, 1.7); s.quadraticCurveTo(-2.0, 1.2, -2.3, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }); g.translate(0, 31.5, -.1); add('trim', g);
      for (const q of [-1, 1]) add('trim', box(q * 3.6 - .35, 26.4, -.2, q * 3.6 + .35, 31.4, .22)); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) put('trim', lathe([[.62, 0], [.62, 1.6], [.8, 1.8], [.42, 2.1], [.5, 2.7], [.2, 3.2], [0, 4.2]], cx + a * 3.85, 31.6, cz + b * 3.85, 10));
    put('trim', lathe([[3.6, 31.8], [3.6, 32.5], [3.3, 32.6]], cx, 0, cz, 32));
    put('copper', lathe(bulb(3.75, 4.7), cx, 32.5, cz, 40)); put('copper', lathe([[.9, 36.4], [.8, 37.4], [2.0, 37.5], [1.25, 38.0], [.75, 38.2], [.95, 38.6], [.75, 39.1], [.2, 39.5], [0, 39.6]], cx, 0, cz, 16)); finial(cx, 39.2, cz, .7);
  }
  // ---- later rear wing (1903) ----
  yield; range(55, 73, -54, Bk, { sides: 'nr' }); range(14, 70.5, -77, -54, { sides: 'fbn' }); { const cx = 69.6, cz = -80.6; put('brick', lathe([[4.3, 0], [4.3, 13]], cx, 0, cz, 28)); put('trim', lathe([[4.3, 12.4], [4.8, 13], [4.8, 13.6], [0, 13.7]], cx, 0, cz, 28)); put('copper', lathe(bulb(3.9, 5.2), cx, 13.6, cz, 32)); finial(cx, 18.7, cz); }
  // ---- the neighbouring old General Post Office (1904-07): on higher ground, so it is placed on its own ----
  yield; P = post;
  yield; range(84, 151.5, -25, -1.2, { y2: 12.6 }); range(73.2, 84, -21, -15, { sides: 'fb', roof: 1.4 });
  yield; for (const [a, b] of [[84, 97], [139, 151.5]]) gable(a, b, -1.4, 13.0, 4.6);

  yield; P = main;
  // foundation, so no wall hangs in the air where the ground falls towards the river
  yield; for (const [a, b, c, d] of [[-72, 73.4, -24.2, -3], [-39.5, -10.8, -43, -24], [1.3, 20.2, -31, -24], [55, 73.2, -54, -24], [13.8, 73.9, -77.2, -54], [-6.8, 8.6, -4, 4.6]]) P.trim.push(clean(box(a, -4, c, b, .04, d)));
  yield; P = post; for (const [a, b, c, d] of [[73, 151.7, -25.2, -1]]) put('trim', box(a, -4, c, b, .04, d));

  const tex = brickTex();
  const mats = {
    brick: new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: .92 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xd6cbb4, roughness: .85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x55483c, roughness: 1 }),
    roof: new THREE.MeshStandardMaterial({ color: 0xa5563a, roughness: .92 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb4583a, roughness: .42, metalness: .55 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: .7 }),
    clock: new THREE.MeshStandardMaterial({ map: clockTex(), roughness: .6 }),
  };
  // floodlights at night: warm, strongest near the ground, and lamps behind the arches
  const glow = { brick: 'diffuseColor.rgb * vec3(1.0, 0.56, 0.26) * (0.16 + 0.75 * exp(-max(vBy, 0.0) * 0.16) + 0.30 * smoothstep(12.0, 22.0, vBy))', trim: 'diffuseColor.rgb * vec3(1.0, 0.64, 0.32) * (0.20 + 0.42 * exp(-max(vBy, 0.0) * 0.07) + 0.18 * smoothstep(14.0, 30.0, vBy))', white: 'diffuseColor.rgb * vec3(1.0, 0.7, 0.4) * 0.5', copper: 'diffuseColor.rgb * vec3(1.0, 0.6, 0.35) * 0.3', dark: 'vec3(1.0, 0.50, 0.17) * 0.55', clock: 'diffuseColor.rgb * vec3(1.0, 0.85, 0.6) * 1.6' };
  const uLit = { value: 0 }, root = new THREE.Group(); root.name = 'SultanAbdulSamad';
  for (const [P, cx, cz] of [[main, 0, 0], [post, 112, -8]]){
   const g = new THREE.Group(), [x, z] = at(cx, cz); g.position.set(x, 0, z); g.rotation.y = ROT; root.add(g);   // the map lifts each group to the ground under it
   for (const k in P){
    if (!P[k].length) continue; yield;
    let geo = mergeGeometries(P[k].map(clean)); geo.translate(-cx, 0, -cz); if (k === 'brick') worldUV(geo); if (!mats[k].map) geo.deleteAttribute('uv');
    if (!LITE) geo = mergeVertices(geo, 1e-3);      // takes seconds on a phone. shared corners: about half the memory
    const m = new THREE.Mesh(geo, mats[k]); m.name = 'Bsas_' + k; m.castShadow = m.receiveShadow = true; if (k !== 'clock') m.material.side = THREE.DoubleSide;
    if (glow[k]){ m.material.onBeforeCompile = sh => { sh.uniforms.uLit = uLit; sh.vertexShader = 'varying float vBy;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBy = position.y;'); sh.fragmentShader = 'varying float vBy; uniform float uLit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${glow[k]} * uLit;`); }; m.material.customProgramCacheKey = () => 'bsas_' + k; }
    g.add(m);
   }
  }
  return { group: root, setNight: on => { uLit.value = on ? .4 : 0; } };
}
function worldUV(g){ const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++){ const a = Math.abs(n.getX(i)) > .7; u.setXY(i, (a ? p.getZ(i) : p.getX(i)) / 3, p.getY(i) / 3); } }
function brickTex(){
  const S = LITE ? 384 : 768, c = canvas(S), g = c.getContext('2d'), R = rng(4); g.fillStyle = '#c9b7a2'; g.fillRect(0, 0, S, S); const bw = S / 12, bh = S / 36, C = new THREE.Color();
  for (let r = 0; r < 36; r++) for (let i = -1; i < 13; i++){ C.set(['#b5795c', '#c08c70', '#a96a50', '#cda78c', '#bb8064'][R() * 5 | 0]).multiplyScalar(.86 + R() * .28); g.fillStyle = '#' + C.getHexString(); g.fillRect((i + (r % 2) / 2) * bw + S / 512, r * bh + S / 512, bw - S / 256, bh - S / 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function clockTex(){
  const c = canvas(256), g = c.getContext('2d'); g.fillStyle = '#20232a'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e8dfc8'; g.fillStyle = '#e8dfc8'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
  for (let i = 0; i < 12; i++){ const a = i * Math.PI / 6; g.lineWidth = 8; g.beginPath(); g.moveTo(128 + Math.sin(a) * 82, 128 - Math.cos(a) * 82); g.lineTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); g.stroke(); }
  const h = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); }; h(-.05, 56, 13); h(.02, 84, 9);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

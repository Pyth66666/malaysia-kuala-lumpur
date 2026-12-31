// Electricity and telephone poles along the smaller streets, as in Kampung Baru, Chow Kit or Pudu: concrete poles with a cross-arm and insulators,
// wires that sag between them, a bundle of black telephone cable lower down, a wire to the houses, now and then a transformer.
// In the centre the cables lie under the street, so there are none around KLCC, Bukit Bintang and TRX.
import * as THREE from 'three';
import { mergeGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
import { InstCull } from './chunks.js';
import { LITE } from '../render/util.js';

const CORE = [[150, 60, 1000], [-100, 1230, 560], [909, 1652, 420], [-1050, 1740, 300], [-1960, 1060, 260], [-2800, 2600, 380]], KIND = /^(residential|living_street|unclassified|tertiary)$/, GAP = 36, C = 200, REACH = LITE ? 200 : 380, TOP = 8.3;
const hash = (a, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

export class Poles {
  constructor(city, ways){
    const kl = city.kl, g = this.g = kl.groundAt, bh = kl.buildingHeightAt; this.kl = kl; this.group = new THREE.Group(); this.group.name = 'Poles'; this.group.userData.noDrape = true; this.cells = new Map(); const P = [], near = new Map(), key = (x, z) => Math.floor(x / 50) * 65536 + Math.floor(z / 50);
    const around = (x, z, r) => { const o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of near.get((Math.floor(x / 50) + a) * 65536 + Math.floor(z / 50) + b) ?? []){ const d = Math.hypot(p.x - x, p.z - z); if (d < r) o.push([d, p]); } return o.sort((a, b) => a[0] - b[0]).map(q => q[1]); };
    const open = (x, z) => bh(x, z) < .5 && !kl.onRoad(x, z, 0, .35), wires = this.wires = [], link = (a, b) => { if (!a || !b || a === b || a.to.has(b)) return; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < 6 || d > 58) return; for (let t = .1; t < .95; t += .1) if (bh(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) > 5.5) return; a.to.add(b); b.to.add(a); wires.push([a, b]); };
    let no = 0; for (const w of ways){ no++; if (w.t || !KIND.test(w.h) || w.own) continue; const p = w.p; if (w.y && Math.max(...w.y) > .6) continue; let len = 0; for (let i = 0; i + 3 < p.length; i += 2) len += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (len < 30) continue;
      const side = hash(no, 3) < .5 ? 1 : -1, off = (w.w || 6) / 2 + .75; let run = 0, want = 6 + hash(no) * 10, last = null, first = null;
      for (let i = 0; i + 3 < p.length; i += 2){ const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz); if (L < .01) continue; const ux = dx / L, uz = dz / L;
        while (want < run + L){ const t = want - run; let put = null; for (const e of [0, .5, 1.1]){ const x = p[i] + ux * t - uz * side * (off + e), z = p[i + 1] + uz * t + ux * side * (off + e); if (open(x, z)){ put = [x, z]; break; } } if (!put){ want += 5; if (last && want - last.at > 58) last = null; continue; }
          const [x, z] = put; if (CORE.some(([a, b, r]) => Math.hypot(x - a, z - b) < r) || around(x, z, 17).length){ want += 12; last = null; continue; } const o = { x, z, y: g(x, z), a: Math.atan2(ux, uz), to: new Set(), n: P.length, at: want, nx: -uz * side, nz: ux * side }; P.push(o); const k = key(x, z); (near.get(k) ?? near.set(k, []).get(k)).push(o); link(last, o); first ??= o; last = o; want += GAP * (.88 + hash(P.length) * .24); }
        run += L; }
      if (first) for (const e of [first, last]) if (e && e.to.size < 2) link(e, around(e.x, e.z, 46).find(q => q !== e && !e.to.has(q) && Math.abs(q.n - e.n) > 1)); }
    this.list = P; if (!P.length) return;
    const cyl = (r0, r1, h, y, n = 9) => new THREE.CylinderGeometry(r0, r1, h, n).translate(0, y, 0), box = (x, y, z, a, b, c) => new THREE.BoxGeometry(x, y, z).translate(a, b, c), paint = (geo, c) => { const q = new THREE.Color(c), n = geo.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
    const parts = [paint(cyl(.105, .165, 9.2, 4.4), '#8d8980'), paint(box(1.9, .11, .11, 0, 8.25, .1), '#5b5148'), paint(box(1.1, .09, .09, 0, 7.55, .1), '#5b5148'), ...[-.85, -.35, .35, .85].map(x => paint(cyl(.045, .06, .17, 0, 6).translate(x, 8.39, .1), '#5d2f22')), ...[-.45, .45].map(x => paint(cyl(.045, .06, .15, 0, 6).translate(x, 7.67, .1), '#d8d5cc')), paint(box(.3, .42, .2, 0, 5.2, .2), '#777b7c'), paint(box(.2, .28, .02, 0, 2.2, .155), '#d8b21c'), paint(cyl(.02, .02, 4.6, 2.5, 5).translate(.14, 0, .03), '#2b2c2e')];
    const trans = merge([paint(box(.95, 1.15, .72, 0, 6.35, .52), '#7d8586'), ...[-.3, 0, .3].map(x => paint(cyl(.05, .07, .3, 0, 7).translate(x, 7.05, .5), '#5d2f22')), ...[-.49, .49].map(x => paint(box(.03, .9, .6, x, 6.35, .52), '#6a7273')), paint(box(1.3, .1, .9, 0, 5.72, .4), '#55595a')]);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), mk = (geo, L, name) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, L.length)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), E = new THREE.Euler(); L.forEach((p, i) => { E.set((hash(p.n, 5) - .5) * .035, p.a, (hash(p.n, 7) - .5) * .035); m.setMatrixAt(i, M.compose(v.set(p.x, p.y - .1, p.z), Q.setFromEuler(E), S)); }); m.count = L.length; m.name = name; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); return new InstCull(m, REACH + 60); };
    this.sets = [mk(merge(parts), P, 'Poles_poles'), mk(trans, P.filter(p => p.n % 13 === 6), 'Poles_transformers')];
    // wires by square; each square is spun when somebody comes near
    this.sq = new Map(); for (const w of wires) this.put(w[0], w); for (const p of P) this.put(p, [p, null]); this.mat = new THREE.LineBasicMaterial({ color: 0x17191b, transparent: true, opacity: .82 }); kl.scene.add(this.group); console.log('[poles]', P.length, 'poles,', wires.length, 'spans');
  }
  put(p, w){ const k = Math.floor(p.x / C) * 65536 + Math.floor(p.z / C), l = this.sq.get(k); l ? l.push(w) : this.sq.set(k, [w]); }
  spin(list){
    const V = [], sag = (a, b, s, n) => { let q = a; for (let i = 1; i <= n; i++){ const t = i / n, r = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - s * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; V.push(...q, ...r); q = r; } }, at = (p, x, y) => [p.x + Math.cos(p.a) * x, p.y + y - .1, p.z - Math.sin(p.a) * x];
    for (const [a, b] of list){
      if (b){ const L = Math.hypot(a.x - b.x, a.z - b.z), f = Math.cos(a.a - b.a) < 0 ? -1 : 1; for (const x of [-.85, -.35, .35, .85]) sag(at(a, x, 8.47), at(b, x * f, 8.47), L * .017 + hash(a.n, x) * .12, 9); for (const x of [-.45, .45]) sag(at(a, x, 7.75), at(b, x * f, 7.75), L * .02 + hash(a.n, x + 2) * .15, 9); for (const d of [0, .035, .07, .16]) sag(at(a, .1, 6.1 - d), at(b, .1 * f, 6.1 - d), L * .026 + d * 1.6, 10); }
      else { const bh = this.kl.buildingHeightAt; for (const s of [1, -1]) for (let d = 1.5; d < (s > 0 ? 13 : 19); d += 1){ const x = a.x + a.nx * d * s, z = a.z + a.nz * d * s, h = bh(x, z); if (h > 3){ const y = this.g(x, z) + Math.min(h - .35, 5.4); sag(at(a, .1, 7.5), [x - a.nx * s * .5, y, z - a.nz * s * .5], .45, 7); break; } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeBoundingSphere(); const m = new THREE.LineSegments(g, this.mat); m.name = 'Poles_wires'; this.group.add(m); return m;
  }
  update(x, z, up){
    if (!this.sets) return; this.group.visible = up < 260; if (!this.group.visible) return; for (const s of this.sets) s.update(x, z);
    if (Math.hypot(x - (this.lx ?? 1e9), z - (this.lz ?? 1e9)) < 25 && !this.more) return; this.lx = x; this.lz = z; let made = 0; this.more = false; const n = Math.ceil(REACH / C), a = Math.floor(x / C), b = Math.floor(z / C), keep = new Set();
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++){ const k = (a + i) * 65536 + b + j, L = this.sq.get(k); if (!L || Math.hypot((a + i + .5) * C - x, (b + j + .5) * C - z) > REACH + C * .5) continue; keep.add(k); if (!this.cells.has(k)){ if (made++ > 1){ this.more = true; continue; } this.cells.set(k, this.spin(L)); } }
    for (const [k, m] of this.cells) if (!keep.has(k)){ this.group.remove(m); m.geometry.dispose(); this.cells.delete(k); }
  }
}

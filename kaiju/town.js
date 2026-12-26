// The city as the cat meets it: every wall and roof as a solid, some buildings opened up and furnished, lamp posts to climb,
// pipes from roof to roof, and fish to find.
import * as THREE from 'three';
import { rng } from '../render/util.js';
import { World } from './move.js';
import { gaps } from '../roads/roads3d.js';

const IN = 1500, OPEN = 28, M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z), C = new THREE.Color();
// many small parts in one mesh, coloured per corner
class Bag {
  constructor(){ this.p = []; this.n = []; this.c = []; }
  add(geo, m, col){ const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal; C.set(col); for (let i = 0; i < p.count; i++){ this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(C.r, C.g, C.b); } }
  box(x, y, z, w, h, d, ry, col){ this.add(new THREE.BoxGeometry(w, h, d), M4.compose(V(x, y + h / 2, z), Q4.setFromAxisAngle(UP, ry), V(1, 1, 1)), col); }
  round(x, y, z, r, h, col, n = 14){ this.add(new THREE.CylinderGeometry(r, r, h, n), M4.makeTranslation(x, y + h / 2, z), col); }
  bar(a, b, r, col){ const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); this.add(new THREE.CylinderGeometry(r, r, l, 10), M4.compose(A.add(B).multiplyScalar(.5), Q4.setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)), col); }
  mesh(mat){ const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.noDrape = true; return m; }
}
const mat = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide, ...o });
const sign = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#ff9d2e'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#2a1600'; g.beginPath(); g.ellipse(52, 58, 19, 16, 0, 0, 7); for (const [x, y] of [[27, 38], [43, 24], [62, 24], [78, 38]]){ g.moveTo(x + 9, y); g.ellipse(x, y, 8, 10, 0, 0, 7); } g.fill(); g.font = '800 46px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('MASUK', 94, 51, 150); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function buildTown(kl){
  const g = kl.groundAt, w = new World(g), B = kl.buildings, at = kl.camera.position, near = b => Math.hypot(b.box.cx - at.x, b.box.cz - at.z), group = new THREE.Group(); group.name = 'CatTown'; group.userData.noDrape = true;
  for (const b of B){ if (b.ring.length > 3 && b.ring[0][0] === b.ring.at(-1)[0] && b.ring[0][1] === b.ring.at(-1)[1]) b.open = b.ring.slice(0, -1); else b.open = b.ring; b.solid = w.prism({ ring: b.open, y0: b.base - 12, y1: b.top - (b.gable ? .1 : 0), rim: b.rim, slope: b.gable, own: b }); }
  for (const s of kl.solids) w.block(s.x, s.z, s.w, s.d, s.ry, g(s.x, s.z) - 12, g(s.x, s.z) + s.h);
  const spots = { rooms: [], pipes: [], lamps: [], roofs: [] };

  // ---- lamp posts: climb the pole, walk out on the arm
  const L = kl.lamps.poleInst, m = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), s = V(), arm = V();
  for (let i = 0; i < L.count; i++){ L.getMatrixAt(i, m); m.decompose(p, q, s); arm.set(1, 0, 0).applyQuaternion(q); const pole = w.pole({ x: p.x, z: p.z, r: .11, y0: p.y, y1: p.y + 9.05 }); pole.rail = w.rail({ a: [p.x, p.y + 9.05, p.z], b: [p.x + arm.x * 2.9, p.y + 9.22, p.z + arm.z * 2.9], pole, dead: true }); if (Math.hypot(p.x - at.x, p.z - at.z) < IN) spots.lamps.push([p.x + arm.x * 2.7, p.y + 9.9, p.z + arm.z * 2.7]); }

  // ---- buildings one can enter: a street door on at least two sides, level ground, a plain shape
  const clear = (x, z, own, y) => !w.at(w.cells, x, z).some(k => k !== own && y > k.y0 && y < k.y1 && !w.outside(k, x, z));
  const doorsOf = b => { const r = b.open, out = []; let a2 = 0; for (let i = 0; i < r.length; i++){ const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length]; a2 += ax * bz - bx * az; } const sg = a2 > 0 ? 1 : -1;
    for (let i = 0; i < r.length; i++){ const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], l = Math.hypot(bx - ax, bz - az); if (l < .05) continue; const tx = (bx - ax) / l, tz = (bz - az) / l, nx = tz * sg, nz = -tx * sg, e = { ax, az, l, tx, tz, nx, nz, door: null }; if (l > 5) for (const u of [.5, .3, .7]){ const x = ax + tx * l * u, z = az + tz * l * u; if ([1, 2.5, 4].every(k => clear(x + nx * k, z + nz * k, b.solid, b.base + 1)) && Math.abs(g(x + nx * .6, z + nz * .6) - b.base) < .3){ e.door = l * u; break; } } out.push(e); } return out; };
  const chosen = []; for (const b of B.filter(b => b.front && b.area > 140 && b.area < 1800 && b.rect > .85 && b.open.length <= 8 && b.box.d > 8 && b.base - b.lo < .3 && near(b) < IN).sort((a, b) => near(a) - near(b))){
    if (chosen.length >= OPEN) break; if (chosen.some(c => Math.hypot(c.b.box.cx - b.box.cx, c.b.box.cz - b.box.cz) < 55)) continue; const E = doorsOf(b); if (E.filter(e => e.door !== null).length < 2) continue; chosen.push({ b, E }); }
  cutFronts(kl, chosen.map(c => c.b));
  const paw = new THREE.MeshBasicMaterial({ map: sign() }), glass = new THREE.MeshStandardMaterial({ color: 0x9fc4d8, transparent: true, opacity: .2, roughness: .08, metalness: .2, depthWrite: false, side: THREE.DoubleSide }), plain = mat({ emissive: 0x1a1814 }), light = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });
  const all = new Bag(), panes = new Bag(), lights = new Bag(), DOOR = 2.4, HIGH = 2.7, T = .16;
  chosen.forEach(({ b, E }, id) => {
    const R = rng(id * 97 + 5), y = b.base + .03, roof = b.base + b.front, bx = b.box, ry = Math.atan2(-bx.uz, bx.ux), paint = ['#c9b79c', '#8fa9a3', '#b98f7a', '#a8a29a', '#7f95ad'][id % 5];
    b.solid.y0 = roof - .12; w.prism({ ring: b.open, y0: b.base - 12, y1: y });      // the upper floors, and the floor inside
    for (const e of E){
      const P = (u, v = 0) => [e.ax + e.tx * u - e.nx * v, e.az + e.tz * u - e.nz * v], a = Math.atan2(-e.tz, e.tx);
      const wall = (u0, u1, y0, y1, col, see) => { if (u1 - u0 < .02) return; const [x, z] = P((u0 + u1) / 2, T / 2), l = u1 - u0; w.block(x, z, l, T, a, y0, y1); (see ? panes : all).box(x, y0, z, l, y1 - y0, see ? .03 : T, a, col); };
      if (e.door === null){ wall(0, e.l, b.base - .3, roof, paint); continue; }
      const d0 = e.door - DOOR / 2, d1 = e.door + DOOR / 2; wall(0, e.l, y + HIGH, roof, paint);
      for (const [u0, u1] of [[0, d0], [d1, e.l]]){ if (u1 - u0 < .05) continue; wall(u0, u1, b.base - .3, y + .55, paint); wall(u0, u1, y + .55, y + HIGH, '#ffffff', true); const n = Math.max(1, Math.round((u1 - u0) / 2.6)); for (let k = 0; k <= n; k++){ const [x, z] = P(u0 + (u1 - u0) * k / n, T / 2); all.box(x, y + .5, z, .1, HIGH - .5, T + .04, a, '#3a3f45'); } }
      for (const u of [d0 - .07, d1 + .07]){ const [x, z] = P(u, T / 2); all.box(x, b.base - .1, z, .16, HIGH + .15, T + .12, a, '#ff9d2e'); } { const [x, z] = P(e.door, T / 2); all.box(x, y + HIGH - .02, z, DOOR + .3, .16, T + .12, a, '#ff9d2e'); }
      const [x, z] = P(e.door, -.1), S = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .71), paw); S.position.set(x, y + HIGH + .52, z); S.rotation.y = Math.atan2(e.nx, e.nz); group.add(S);
    }
    // floor and ceiling
    const shape = b.open.map(([x, z]) => new THREE.Vector2(x, z)), F = THREE.ShapeUtils.triangulateShape(shape, []), slab = (h, ny, col) => { C.set(col); for (const f of F){ const t = f.map(k => b.open[k]), up = (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) > 0; for (const [X, Z] of up === ny > 0 ? t : [t[0], t[2], t[1]]){ all.p.push(X, h, Z); all.n.push(0, ny, 0); all.c.push(C.r, C.g, C.b); } } };
    slab(y, 1, ['#a89478', '#b8b2a6', '#8d8f90'][id % 3]); slab(roof - .12, -1, '#d9d5cc');
    // what is inside, on a grid turned with the building; the way from each door stays free
    const at2 = (u, v) => [bx.cx + bx.ux * u - bx.uz * v, bx.cz + bx.uz * u + bx.ux * v], doors = E.filter(e => e.door !== null).map(e => [e.ax + e.tx * e.door, e.az + e.tz * e.door]), mid = [bx.cx, bx.cz];
    const free = (x, z, r) => { if (w.outside(b.solid, x, z) || w.edge(b.solid, x, z).d < r + .35) return false; return doors.every(([X, Z]) => { const dx = mid[0] - X, dz = mid[1] - Z, l = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - X) * dx + (z - Z) * dz) / l)); return Math.hypot(X + dx * t - x, Z + dz * t - z) > r + .75; }); };
    const thing = (x, z, W, D, h, col, y0 = y) => { all.box(x, y0, z, W, h, D, ry, col); w.block(x, z, W, D, ry, y0, y0 + h); }, kind = id % 3, gx = kind === 0 ? 2.7 : kind === 1 ? 3.4 : 2.6, gz = kind === 0 ? 2.7 : kind === 1 ? 2.2 : 2.6;
    for (let u = -bx.w / 2 + 1.5; u < bx.w / 2 - 1; u += gx) for (let v = -bx.d / 2 + 1.5; v < bx.d / 2 - 1; v += gz){
      const [x, z] = at2(u, v); if (!free(x, z, kind === 1 ? 1.35 : 1.1)) continue;
      if (kind === 0){ all.round(x, y, z, .05, .72, '#4a4a4a', 8); all.round(x, y + .72, z, .52, .05, '#e9e4d8', 20); w.block(x, z, .8, .8, ry, y + .68, y + .77); for (let k = 0; k < 4; k++){ const a = ry + k * Math.PI / 2 + .4, X = x + Math.cos(a) * .85, Z = z + Math.sin(a) * .85; all.round(X, y, Z, .17, .45, k % 2 ? '#c8372d' : '#2f6fb3', 10); w.block(X, Z, .3, .3, 0, y, y + .45); } }      // kopitiam
      else if (kind === 1){ for (const h of [0, .5, 1, 1.5]){ all.box(x, y + h, z, 2.4, .05, .55, ry, '#8c9196'); if (h < 1.5) for (let k = 0; k < 7; k++){ const o = -1.02 + k * .34, X = x + bx.ux * o, Z = z + bx.uz * o; all.box(X, y + h + .05, Z, .28, .2 + R() * .2, .4, ry, ['#d8433b', '#f0b93a', '#3f9b57', '#3a78c2', '#e8e2d4', '#8a4fa0'][R() * 6 | 0]); } } w.block(x, z, 2.4, .55, ry, y, y + 1.55); }      // a shop
      else { const n = 1 + (R() * 2.6 | 0); if (R() < .25) continue; for (let k = 0; k < n; k++) thing(x + (R() - .5) * .1, z + (R() - .5) * .1, 1.05 - k * .08, 1.05 - k * .08, .9, ['#a97b48', '#94693b', '#b98a55'][R() * 3 | 0], y + k * .9); } }      // a store room full of crates
    for (let u = -bx.w / 2 + 2; u < bx.w / 2 - 1; u += 4.5) for (let v = -bx.d / 2 + 2; v < bx.d / 2 - 1; v += 4.5){ const [x, z] = at2(u, v); if (!w.outside(b.solid, x, z) && w.edge(b.solid, x, z).d > .9) lights.box(x, roof - .19, z, 1.3, .06, .3, ry, '#ffffff'); }
    if (kind === 2){ const A = at2(-bx.w / 2 + .5, 0), Z = at2(bx.w / 2 - .5, 0); if (bx.w < 40){ all.bar([A[0], y + 2.62, A[1]], [Z[0], y + 2.62, Z[1]], .07, '#c9a24b'); w.rail({ a: [A[0], y + 2.7, A[1]], b: [Z[0], y + 2.7, Z[1]] }); } }
    // outside: crates up the wall and a bamboo pole to balance on
    const e = E.filter(e => e.door !== null && e.door > 4.6).sort((a, c) => c.l - a.l)[0]; if (e){ const P = (u, v) => [e.ax + e.tx * u + e.nx * v, e.az + e.tz * u + e.nz * v], a = Math.atan2(-e.tz, e.tx), u = e.door - 2.2; for (const [k, h] of [[0, .8], [.95, 1.6]]){ const [x, z] = P(u - k, .55); all.box(x, g(x, z) + .05, z, .9, h, .9, a, k ? '#94693b' : '#b98a55'); w.block(x, z, .9, .9, a, g(x, z), g(x, z) + h + .05); }
      const [ax, az] = P(e.door + 2, 1.5), [cx, cz] = P(Math.min(e.door + 9, e.l + 1), 1.5); if (Math.hypot(ax - cx, az - cz) > 2.5 && clear(cx, cz, b.solid, b.base + 1)){ const h = b.base + 1.35; for (const [X, Z] of [[ax, az], [cx, cz]]){ all.bar([X, g(X, Z) - .1, Z], [X, h + .18, Z], .06, '#8f7a3a'); } all.bar([ax, h, az], [cx, h, cz], .055, '#c9a24b'); w.rail({ a: [ax, h + .06, az], b: [cx, h + .06, cz] }); spots.pipes.push([(ax + cx) / 2, h + .65, (az + cz) / 2]); } }
    spots.rooms.push({ b, E, y, x: mid[0], z: mid[1] }); });

  // ---- pipes between flat roofs that stand close together
  const flat = B.filter(b => !b.gable && b.area > 90 && b.top - b.base > 6 && b.top - b.base < 70 && near(b) < IN * .8), used = new Map(); let pipes = 0;
  for (let i = 0; i < flat.length && pipes < 90; i++){ const a = flat[i]; if ((used.get(a) ?? 0) > 1) continue; for (let j = i + 1; j < flat.length; j++){ const b = flat[j], ta = a.top + (a.rim ? .9 : 0), tb = b.top + (b.rim ? .9 : 0); if (Math.abs(ta - tb) > 3 || (used.get(b) ?? 0) > 1 || Math.abs(a.box.cx - b.box.cx) > 70 || Math.abs(a.box.cz - b.box.cz) > 70) continue;
    let best = null; for (const [x, z] of a.open){ const e = w.edge(b.solid, x, z); if (!e.inn && (!best || e.d < best.d)) best = { d: e.d, p: [x, z], q: [e.qx, e.qz] }; } for (const [x, z] of b.open){ const e = w.edge(a.solid, x, z); if (!e.inn && (!best || e.d < best.d)) best = { d: e.d, p: [e.qx, e.qz], q: [x, z] }; } if (!best || best.d < 2.5 || best.d > 13) continue;
    const { p: A, q: D, d } = best, ux = (D[0] - A[0]) / d, uz = (D[1] - A[1]) / d; let free = true; for (let t = 1; t < d - .5; t++) if (!clear(A[0] + ux * t, A[1] + uz * t, null, Math.min(ta, tb))) free = false; if (!free) continue;
    const o = .16, P0 = [A[0] - ux * o, ta + .02, A[1] - uz * o], P1 = [D[0] + ux * o, tb + .02, D[1] + uz * o]; all.bar(P0, P1, .1, pipes % 3 ? '#d77b2c' : '#8fa3ad'); w.rail({ a: [P0[0], ta + .1, P0[2]], b: [P1[0], tb + .1, P1[2]] }); spots.pipes.push([(P0[0] + P1[0]) / 2, (ta + tb) / 2 + .75, (P0[2] + P1[2]) / 2]); used.set(a, (used.get(a) ?? 0) + 1); used.set(b, (used.get(b) ?? 0) + 1); pipes++; break; } }
  for (const b of flat) if (b.area > 200 && b.top - b.base < 25) spots.roofs.push([b.box.cx, b.solid.y1 + .6, b.box.cz]);
  const body = all.mesh(plain), see = panes.mesh(glass); see.castShadow = false; see.renderOrder = 2; const lamps = lights.mesh(light); lamps.castShadow = false; group.add(body, see, lamps); kl.scene.add(group);
  return { world: w, group, spots, stats: { solids: B.length + kl.solids.length, rooms: chosen.length, pipes, lamps: L.count } };
}

// the painted shop fronts of the opened buildings go away: their triangles are folded to nothing
function cutFronts(kl, list){
  const cells = new Map(), K = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20); for (const b of list){ const xs = b.open.map(p => p[0]), zs = b.open.map(p => p[1]); for (let i = Math.floor((Math.min(...xs) - 1) / 20); i <= Math.floor((Math.max(...xs) + 1) / 20); i++) for (let j = Math.floor((Math.min(...zs) - 1) / 20); j <= Math.floor((Math.max(...zs) + 1) / 20); j++){ const k = i + ',' + j; cells.has(k) ? cells.get(k).push(b) : cells.set(k, [b]); } }
  const on = (b, x, z) => { const r = b.open; for (let i = 0; i < r.length; i++){ const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], dx = bx - ax, dz = bz - az, m = dx * dx + dz * dz; if (!m) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / m)); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < .06) return true; } return false; };
  for (const me of kl.cityMeshes){ if (me.name !== 'facade_front') continue; const at = me.geometry.attributes.position, p = at.array; let n = 0; for (let i = 0; i < p.length; i += 18){ const x = (p[i] + p[i + 3] + p[i + 6]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; for (const b of cells.get(K(x, z)) ?? []) if (Math.min(p[i + 1], p[i + 4], p[i + 7]) < b.base + .1 && Math.abs(Math.min(p[i + 1], p[i + 4], p[i + 7]) - b.base) < .1 && on(b, p[i], p[i + 2]) && on(b, x, z)){ for (let k = 3; k < 18; k += 3){ p[i + k] = p[i]; p[i + k + 1] = p[i + 1]; p[i + k + 2] = p[i + 2]; } n++; break; } } if (n) at.needsUpdate = true; }
}

// Raised roads and bridges as floors one can run on, with their parapets and earth banks. Same corners as roads/roads3d.js draws.
export function buildDecks(w, ways, bare){
  let decks = 0; const g = (x, z) => bare(x, z), mix = (a, b, t) => a + (b - a) * t;
  for (const v of ways){
    if (v.t || !v.y || v.p.length < 4 || Math.max(...v.y) < .05) continue; const P = v.p, n = P.length / 2, Y = v.y, half = v.w / 2, N = [], M = [];
    for (let i = 0; i < n - 1; i++){ const dx = P[2 * i + 2] - P[2 * i], dz = P[2 * i + 3] - P[2 * i + 1], L = Math.hypot(dx, dz) || 1; N.push([-dz / L, dx / L, L]); }
    for (let i = 0; i < n; i++){ const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)]; let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const c = Math.max(.5, x * b[0] + z * b[1]); M.push([x / c, z / c]); }
    const at = (i, k) => { const x = P[2 * i] + M[i][0] * k, z = P[2 * i + 1] + M[i][1] * k; return [x, g(x, z) + Y[i] + .1, z]; }; let run = 0;
    for (let i = 0; i < n - 1; i++){
      const L = N[i][2], top = Math.max(Y[i], Y[i + 1]); if (top > .05){ const full = top <= 3.2; w.deck({ c: [at(i, half), at(i, -half), at(i + 1, -half), at(i + 1, half)], thick: 1.5, full }); decks++;
        if (top >= .6 && !v.own) for (const k of [1, -1]){ const a = at(i, (half + .175) * k), b = at(i + 1, (half + .175) * k), cut = k > 0 ? v.l : v.r, low = (y, h) => full ? y - h - .6 : y - Math.min(1.5, h + .1); for (const [s, e] of cut ? gaps(cut, run, L) : [[0, 1]]) w.side({ t: .175, a: [mix(a[0], b[0], s), mix(a[2], b[2], s), mix(low(a[1], Y[i]), low(b[1], Y[i + 1]), s), mix(a[1], b[1], s) + 1], b: [mix(a[0], b[0], e), mix(a[2], b[2], e), mix(low(a[1], Y[i]), low(b[1], Y[i + 1]), e), mix(a[1], b[1], e) + 1] }); } }
      run += L; }
    if (!v.own){ let acc = 16; for (let i = 0; i < n - 1; i++){ const L = N[i][2]; if (L < .01) continue; const ux = N[i][1], uz = -N[i][0]; let d = 32 - acc; for (; d <= L; d += 32){ const h = mix(Y[i], Y[i + 1], d / L); if (h > 3.2) for (const o of v.w > 15 ? [-v.w / 4, v.w / 4] : [0]){ const x = P[2 * i] + ux * d - uz * o, z = P[2 * i + 1] + uz * d + ux * o; w.block(x, z, 1.5, 1.5, 0, g(x, z) - 2, g(x, z) + h - 1.4); } } acc = (acc + L) % 32; } }      // the columns under it
  }
  return decks;
}

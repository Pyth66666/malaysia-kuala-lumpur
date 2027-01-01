// What a walker bumps into and stands on. Walls come from the real outlines of the buildings, from the walls and parapets of raised roads, from
// river banks, and from the models of the landmarks themselves (every upright face that reaches down to the street); floors from raised roads,
// bridge decks, steps and terraces. Trees, posts and vehicles are round. No three.js classes are needed: it also runs in Node (tools/test_solid.mjs).
const { floor, min, max, hypot, abs, sqrt } = Math, C = 8, K = (a, b) => a * 65536 + b, NONE = [];
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
class Pile { constructor(w){ this.w = w; this.a = new Float32Array(w * 1024); this.n = 0; } add(v){ const i = this.n * this.w; if (i + this.w > this.a.length){ const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } for (let k = 0; k < this.w; k++) this.a[i + k] = v[k]; return this.n++; } }

const ROOF = 60;      // a slab this high still counts as a roof over one's head
export const STEP = .55, TALL = 1.75;      // what a foot climbs without a jump; how high a body is
export class Solid {
  constructor({ groundAt, buildings = [], water = () => null }){
    this.g = groundAt; this.water = water; this.b = buildings; this.W = new Pile(6); this.F = new Pile(9); this.wc = new Map(); this.fc = new Map(); this.bc = new Map(); this.round = [];      // round: functions (x, z, out) that add [x, z, r, top]
    buildings.forEach((b, i) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of b.ring){ x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); } this.put(this.bc, i, x0 - 1, x1 + 1, z0 - 1, z1 + 1, 32); });
  }
  put(map, i, x0, x1, z0, z1, c = C){ for (let a = floor(x0 / c); a <= floor(x1 / c); a++) for (let b = floor(z0 / c); b <= floor(z1 / c); b++){ const k = K(a, b), l = map.get(k); l ? l.push(i) : map.set(k, [i]); } }
  wall(ax, az, bx, bz, y0, y1){ if (abs(ax - bx) + abs(az - bz) < .02) return; this.put(this.wc, this.W.add([ax, az, bx, bz, y0, y1]), min(ax, bx) - .5, max(ax, bx) + .5, min(az, bz) - .5, max(az, bz) + .5); }
  walls(a){ for (let i = 0; i < a.length; i += 6) this.wall(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]); }
  flat(ax, ay, az, bx, by, bz, cx, cy, cz){ this.put(this.fc, this.F.add([ax, ay, az, bx, by, bz, cx, cy, cz]), min(ax, bx, cx), max(ax, bx, cx), min(az, bz, cz), max(az, bz, cz)); }
  flats(a){ for (let i = 0; i < a.length; i += 9) this.flat(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7], a[i + 8]); }
  // one triangle of a model: upright -> wall, level -> floor, steep -> the line where it crosses the height of the hips. `reach`: how high above the street still matters
  face(ax, ay, az, bx, by, bz, cx, cy, cz, reach = 13){
    const y0 = min(ay, by, cy), g = this.g(ax, az); if (y0 > g + ROOF || max(ay, by, cy) < g - .5) return;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = sqrt(nx * nx + ny * ny + nz * nz); if (n < .004) return;
    if (abs(ny) > n * .7){ if (n > .03) this.flat(ax, ay, az, bx, by, bz, cx, cy, cz); return; }
    if (y0 > g + reach) return; const y1 = max(ay, by, cy); if (y1 - y0 < .12) return;
    if (abs(ny) < n * .12){ const ab = hypot(ux, uz), ac = hypot(vx, vz), bc = hypot(cx - bx, cz - bz); ab >= ac && ab >= bc ? this.wall(ax, az, bx, bz, y0, y1) : ac >= bc ? this.wall(ax, az, cx, cz, y0, y1) : this.wall(bx, bz, cx, cz, y0, y1); return; }
    const h = max(y0 + .01, min(y1 - .01, g + 1)), P = []; for (const [px, py, pz, qx, qy, qz] of [[ax, ay, az, bx, by, bz], [bx, by, bz, cx, cy, cz], [cx, cy, cz, ax, ay, az]]) if ((py > h) !== (qy > h)){ const t = (h - py) / (qy - py); P.push(px + (qx - px) * t, pz + (qz - pz) * t); } if (P.length === 4) this.wall(P[0], P[1], P[2], P[3], max(y0, h - .9), min(y1, h + .9));
  }
  // a landmark, piece by piece (so the page keeps moving): all its meshes, copies included. `skip(mesh)` leaves out water, light and leaves
  *model(root, skip = () => false){
    const jobs = []; root.updateWorldMatrix(true, true); root.traverse(o => { if (o.isMesh && o.geometry?.attributes.position && !skip(o)) jobs.push(o); }); let n = 0;
    for (const o of jobs){
      const g = o.geometry, p = g.attributes.position, I = g.index, count = I ? I.count : p.count; if (!p.array && !p.isInterleavedBufferAttribute) continue; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, E = o.matrixWorld.elements;
      for (let k = 0, N = o.isInstancedMesh ? o.count : 1; k < N; k++){
        let M = E; if (o.isInstancedMesh){ const a = o.instanceMatrix.array, s = k * 16; M = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) M[c * 4 + r] = E[r] * a[s + c * 4] + E[r + 4] * a[s + c * 4 + 1] + E[r + 8] * a[s + c * 4 + 2] + E[r + 12] * a[s + c * 4 + 3]; }
        let low = M[13] + (M[1] > 0 ? bb.min.x : bb.max.x) * M[1] + (M[5] > 0 ? bb.min.y : bb.max.y) * M[5] + (M[9] > 0 ? bb.min.z : bb.max.z) * M[9]; const mx = (bb.min.x + bb.max.x) / 2, mz = (bb.min.z + bb.max.z) / 2, my = (bb.min.y + bb.max.y) / 2; if (low > this.g(M[0] * mx + M[4] * my + M[8] * mz + M[12], M[2] * mx + M[6] * my + M[10] * mz + M[14]) + ROOF) continue;
        const T = new Float64Array(9); for (let i = 0; i + 2 < count; i += 3){ for (let v = 0; v < 3; v++){ const q = I ? I.getX(i + v) : i + v, x = p.getX(q), y = p.getY(q), z = p.getZ(q); T[v * 3] = M[0] * x + M[4] * y + M[8] * z + M[12]; T[v * 3 + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; T[v * 3 + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; } this.face(T[0], T[1], T[2], T[3], T[4], T[5], T[6], T[7], T[8]); if ((++n & 8191) === 0) yield; } } }
    return n;
  }
  // ---- questions
  building(x, z){ for (const i of this.bc.get(K(floor(x / 32), floor(z / 32))) ?? NONE) if (inRing(this.b[i].ring, x, z)) return this.b[i]; return null; }
  // the highest thing under the feet that a step reaches; over water with nothing in between it is the river bed
  floor(x, z, feet){
    const w = this.water(x, z); let y = w ? w.bed : this.g(x, z); const top = feet + STEP, F = this.F.a;
    for (const i of this.fc.get(K(floor(x / C), floor(z / C))) ?? NONE){ const o = i * 9, ax = F[o], az = F[o + 2], bx = F[o + 3], bz = F[o + 5], cx = F[o + 6], cz = F[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (abs(d) < 1e-6) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const h = u * F[o + 1] + v * F[o + 4] + (1 - u - v) * F[o + 7]; if (h > y && h <= top) y = h; }
    const b = this.building(x, z); if (b && b.top <= top && b.top > y) y = b.top; return y;
  }
  // the lowest thing overhead (Infinity: open sky)
  roof(x, z, head){ let y = Infinity; const F = this.F.a; for (const i of this.fc.get(K(floor(x / C), floor(z / C))) ?? NONE){ const o = i * 9, ax = F[o], az = F[o + 2], bx = F[o + 3], bz = F[o + 5], cx = F[o + 6], cz = F[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (abs(d) < 1e-6) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * F[o + 1] + v * F[o + 4] + (1 - u - v) * F[o + 7]; if (h > head && h < y) y = h; } return y; }
  // push a round body out of everything that stands between its knees and its head; returns how often it touched
  push(p, feet, r, from = feet + STEP, to = feet + TALL){
    let hits = 0; const W = this.W.a, out = [];
    for (let turn = 0; turn < 4; turn++){ let bx = 0, bz = 0, deep = 1e-4; const see = (qx, qz, rr) => { const dx = p.x - qx, dz = p.z - qz, d = hypot(dx, dz), k = rr - d; if (k > deep && d > 1e-5){ deep = k; bx = dx / d * k; bz = dz / d * k; } };
      for (const i of this.wc.get(K(floor(p.x / C), floor(p.z / C))) ?? NONE){ const o = i * 6; if (W[o + 5] < from || W[o + 4] > to) continue; const ax = W[o], az = W[o + 1], dx = W[o + 2] - ax, dz = W[o + 3] - az, t = max(0, min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz))); see(ax + dx * t, az + dz * t, r); }
      for (const i of this.bc.get(K(floor(p.x / 32), floor(p.z / 32))) ?? NONE){ const b = this.b[i]; if (b.top < from || b.base > to + 3) continue; const R = b.ring; let bd = 1e9, qx = 0, qz = 0; for (let j = 0; j + 1 < R.length; j++){ const ax = R[j][0], az = R[j][1], dx = R[j + 1][0] - ax, dz = R[j + 1][1] - az, t = max(0, min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1))), d = hypot(ax + dx * t - p.x, az + dz * t - p.z); if (d < bd){ bd = d; qx = ax + dx * t; qz = az + dz * t; } }
        if (bd > 1.4 && bd > r) continue; if (inRing(R, p.x, p.z)){ const k = bd + r; if (bd < 1.4 && k > deep && bd > 1e-5){ deep = k; bx = (qx - p.x) / bd * k; bz = (qz - p.z) / bd * k; } } else see(qx, qz, r); }
      if (!turn) for (const f of this.round) f(p.x, p.z, out); for (const [x, z, R, y0, y1] of out) if (y1 > from && y0 < to) see(x, z, R + r);
      if (deep <= 1e-4) break; p.x += bx; p.z += bz; hits++; }
    return hits;
  }
  // the straight look from one point to another: how far along (0..1) the first wall of a building stands
  clear(x, y, z, X, Y, Z, own = .82){ const L = hypot(X - x, Z - z), n = Math.ceil(L / 3); for (let i = 2; i < n * own; i++){ const t = i / n, a = x + (X - x) * t, b = z + (Z - z) * t, h = y + (Y - y) * t, q = this.building(a, b); if (q && q.top > h && q.base < h || this.g(a, b) > h) return t; } return 1; }
}

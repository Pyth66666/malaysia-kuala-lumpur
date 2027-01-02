// The surface of the streets worked out beforehand by tools/make_streets.py: rounded junctions, pavements in one piece, planted strips,
// the lines of the kerbs, and the net people walk on. This file reads it and answers questions about it; game/ground.js draws it.
import * as THREE from 'three';
import { brickMaterial, kerbMaterial, lawnMaterial } from './ground.js';
import { ANIME } from './anime.js';
import { conform, faceUp, flatNormals, Grow, LITE } from './util.js';

// The scramble crossing of Bukit Bintang as it is painted in the street: one straight crossing over each arm, a short one over the lane that turns left, and two
// that cross each other in the middle. Metres; the anime edition uses these in place of the map's own lines there (render/bintang.js paints them yellow).
// the red boxes where motorcycles wait, in front of the cars: the left end of the crossing, the way to its right end, from where to where along it
export const BOXES = [[-55.2, 1244, .967, -.255, .8, 9.6], [-31.2, 1222.6, -.575, -.818, .8, 11.6]];
export const SCRAMBLE = [[-65.5, 1213.6, -46.6, 1208.9], [-31.2, 1222.6, -38.5, 1212.2], [-55.2, 1244, -37.4, 1239.3], [-70.5, 1233.2, -63.8, 1243.5], [-61, 1246.6, -61.5, 1251.8]].map(([ax, az, bx, bz]) => ({ ax, az, bx, bz, k: 1, sx: 0, sz: 0, own: true, len: Math.hypot(bx - ax, bz - az) })),
  CROSSWAYS = [[-60.6, 1225.8, -40.4, 1229.4], [-45, 1216.8, -56.6, 1240.6]];
export const TOP = .27, ROAD = .1;      // metres above the ground: pavement, asphalt
export async function loadStreets(city){
  if (typeof DecompressionStream !== 'function') return null; const res = await fetch(`./data/${city}_streets.pk`); if (!res.ok) return null;
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), hl = b[0] | b[1] << 8 | b[2] << 16 | b[3] << 24, H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), out = {};
  for (const [k, [s, o, n, zz, cols]] of Object.entries(H)){ const a = new Int32Array(n), rows = n / cols, at = 4 + hl + o; for (let c = 0, q = 0; c < cols; c++) for (let r = 0; r < rows; r++, q++){ let v = 0; for (let i = 0; i < s; i++) v |= b[at + n * i + q] << (8 * i); if (zz) v = (v >>> 1) ^ -(v & 1); a[r * cols + c] = v; }
    if (/V$|P$|I$/.test(k)) for (let i = cols; i < n; i++) a[i] += a[i - cols]; if (k === 'walkE') for (let i = 0, p = 0; i < n; i += 2){ p = a[i] += p; a[i + 1] += p; } out[k] = a; }
  return new Streets(out);
}
class Streets {
  constructor(d){ this.d = d; const n = d.walkV.length / 2; this.wx = new Float32Array(n); this.wz = new Float32Array(n); for (let i = 0; i < n; i++){ this.wx[i] = d.walkV[i * 2] / 10; this.wz[i] = d.walkV[i * 2 + 1] / 10; }
    this.cross = []; for (let i = 0; i < d.cross.length; i += 7){ const [ax, az, bx, bz, k, sx, sz] = Array.from(d.cross.subarray(i, i + 7), (v, j) => j === 4 ? v : v / 10); this.cross.push({ ax, az, bx, bz, k, sx, sz, len: Math.hypot(bx - ax, bz - az) }); }
    if (ANIME){ const n = this.cross.length; this.cross = this.cross.filter(c => !(c.k && Math.hypot((c.ax + c.bx) / 2 + 48, (c.az + c.bz) / 2 - 1221) < 18)); if (this.cross.length < n) this.cross.push(...SCRAMBLE); }
    // links of the walking net, per point
    const E = d.walkE, m = E.length / 2, deg = new Uint32Array(n + 1); for (let i = 0; i < E.length; i++) deg[E[i] + 1]++; for (let i = 0; i < n; i++) deg[i + 1] += deg[i]; const at = deg.slice(); this.first = deg; this.to = new Uint32Array(m * 2); this.via = new Uint16Array(m * 2);
    for (let i = 0; i < m; i++){ const a = E[i * 2], b = E[i * 2 + 1], c = d.walkC[i]; this.to[at[a]] = b; this.via[at[a]++] = c; this.to[at[b]] = a; this.via[at[b]++] = c; }
    this.cells = new Map(); for (let i = 0; i < n; i++){ const k = Math.floor(this.wx[i] / 50) * 65536 + Math.floor(this.wz[i] / 50), l = this.cells.get(k); l ? l.push(i) : this.cells.set(k, [i]); } }
  soup(k){ const V = this.d[k + 'V'], I = this.d[k + 'I'], P = new Float32Array(I.length * 3); for (let i = 0; i < I.length; i++){ P[i * 3] = V[I[i] * 2] / 10; P[i * 3 + 2] = V[I[i] * 2 + 1] / 10; } return P; }
  *kerbs(){ const { kerbN: N, kerbP: P } = this.d; for (let i = 0, o = 0; i < N.length; i++){ const n = N[i] >> 2; yield [N[i] & 3, P, o, n]; o += n * 2; } }
  // is this spot on a pavement (or, k = 'green', on a planted strip)?
  on(x, z, k = 'pave'){ const C = 14, G = this['g' + k] ??= (() => { const V = this.d[k + 'V'], I = this.d[k + 'I'], G = new Map(); for (let i = 0; i < I.length; i += 3){ const t = [0, 1, 2].flatMap(j => [V[I[i + j] * 2] / 10, V[I[i + j] * 2 + 1] / 10]); for (let a = Math.floor(Math.min(t[0], t[2], t[4]) / C); a <= Math.floor(Math.max(t[0], t[2], t[4]) / C); a++) for (let b = Math.floor(Math.min(t[1], t[3], t[5]) / C); b <= Math.floor(Math.max(t[1], t[3], t[5]) / C); b++){ const q = a * 65536 + b, l = G.get(q); l ? l.push(t) : G.set(q, [t]); } } return G; })();
    for (const [a, b, c, d, e, f] of G.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) ?? []){ const u = (c - a) * (z - b) - (d - b) * (x - a), v = (e - c) * (z - d) - (f - d) * (x - c), w = (a - e) * (z - f) - (b - f) * (x - e); if (u >= 0 && v >= 0 && w >= 0 || u <= 0 && v <= 0 && w <= 0) return true; } return false; }
  nearest(x, z, r){ let b = -1, d = r * r; const n = Math.ceil(r / 50), a = Math.floor(x / 50), c = Math.floor(z / 50); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const k of this.cells.get((a + i) * 65536 + c + j) ?? []){ const q = (this.wx[k] - x) ** 2 + (this.wz[k] - z) ** 2; if (q < d){ d = q; b = k; } } return b; }

  // the meshes, a little at a time; returns them with the places for trees and shrubs
  *build(kl, ways, low){
    const gnd = kl.groundAt, grid = kl.grid, geo = p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, out = [], trees = [], shrubs = [];
    // streets that begin to climb lift their pavement with them
    const lift = new Map(), C = 24; for (const w of ways) if (w.y && !w.t) for (let p = w.p, i = 0; i + 3 < p.length; i += 2){ const a = w.y[i / 2], b = w.y[i / 2 + 1]; if (Math.max(a, b) < .04 || Math.max(a, b) > .9) continue; const o = [p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1], (w.w || 6) / 2 + 3.4, a, b - a], R = o[4]; for (let q = Math.floor((Math.min(p[i], p[i + 2]) - R) / C); q <= Math.floor((Math.max(p[i], p[i + 2]) + R) / C); q++) for (let r = Math.floor((Math.min(p[i + 1], p[i + 3]) - R) / C); r <= Math.floor((Math.max(p[i + 1], p[i + 3]) + R) / C); r++){ const k = q * 65536 + r, l = lift.get(k); l ? l.push(o) : lift.set(k, [o]); } }
    const up = this.up = (x, z) => { let h = 0; for (const [ax, az, dx, dz, R, a, d] of lift.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) ?? []){ const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), q = Math.hypot(ax + dx * t - x, az + dz * t - z); if (q < R) h = Math.max(h, (a + d * t) * Math.min(1, (R - q) / 1.2 + .1)); } return h; }, H = (x, z) => gnd(x, z) + up(x, z);
    const flat = function* (P, h){ const parts = []; for (let i = 0; i < P.length; i += 90000){ const p = P.slice(i, i + 90000); for (let k = 1; k < p.length; k += 3) p[k] = h; parts.push(conform(p, grid, { groundAt: gnd }).pos); yield; } let n = 0; for (const p of parts) n += p.length; const o = new Float32Array(n); n = 0; for (const p of parts){ o.set(p, n); n += p.length; } for (let i = 0; i < o.length; i += 3){ o[i + 1] += H(o[i], o[i + 2]); if (i % 60000 === 0) yield; } return faceUp(geo(o)); };
    const fill = yield* flat(this.soup('fill'), ROAD), n = fill.attributes.position.count, col = new Float32Array(n * 3).fill(1), uv = new Float32Array(n * 2), fp = fill.attributes.position.array; for (let i = 0; i < n; i++){ uv[i * 2] = fp[i * 3] / 4.5; uv[i * 2 + 1] = fp[i * 3 + 2] / 4.5; } fill.setAttribute('color', new THREE.BufferAttribute(col, 3)); fill.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.push(new THREE.Mesh(fill, kl.meshes.roadMesh.material)); yield;
    out.push(new THREE.Mesh(yield* flat(this.soup('pave'), TOP), brickMaterial())); yield; out.push(new THREE.Mesh(yield* flat(this.soup('green'), TOP + .03), lawnMaterial(null))); yield;
    // sides of everything that stands above the asphalt: every outer edge, down into the ground
    const side = new Grow(); for (const k of ['pave', 'green']){ const V = this.d[k + 'V'], I = this.d[k + 'I'], E = new Map(), N = V.length / 2; for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++){ const a = I[i + j], b = I[i + (j + 1) % 3], q = a < b ? a * N + b : b * N + a; E.has(q) ? E.delete(q) : E.set(q, [a, b]); } yield; let c = 0; const h = TOP + (k === 'green' ? .03 : 0);
      for (const [a, b] of E.values()){ const x = V[a * 2] / 10, z = V[a * 2 + 1] / 10, dx = V[b * 2] / 10 - x, dz = V[b * 2 + 1] / 10 - z, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 7)); for (let i = 0; i < m; i++){ const p = [x + dx * i / m, 0, z + dz * i / m], q = [x + dx * (i + 1) / m, 0, z + dz * (i + 1) / m], u = H(p[0], p[2]), v = H(q[0], q[2]); side.quad([p[0], u + h, p[2]], [q[0], v + h, q[2]], [q[0], v - .1, q[2]], [p[0], u - .1, p[2]]); } if (++c % 1500 === 0) yield; } }
    out.push(new THREE.Mesh(flatNormals(geo(side.done())), new THREE.MeshStandardMaterial({ color: 0x9d9a92, roughness: .95, side: THREE.DoubleSide }))); yield;
    // painted kerbs, the white line at the edge of the carriageway, the strip for the blind
    const st = new Grow(), su = new Grow(), ln = new Grow(), bh = kl.buildingHeightAt; let turn = 0; const strip = (a, b, c, d, u0, u1, v) => { st.quad(a, b, c, d); su.push(u0, v, u1, v, u1, v, u0, v, u1, v, u0, v); };
    for (const [kind, P, o, m] of this.kerbs()){ if (++turn % 60 === 0) yield; if (!kind || m < 2) continue; const X = i => P[o + i * 2] / 10, Z = i => P[o + i * 2 + 1] / 10, nx = [], nz = [];
      for (let i = 0; i < m; i++){ const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1); let x = 0, z = 0; for (const [p, q] of [[a, i], [i, b]]) if (p !== q){ const dx = X(q) - X(p), dz = Z(q) - Z(p), l = Math.hypot(dx, dz) || 1; x -= dz / l; z += dx / l; } const l = Math.hypot(x, z) || 1; nx.push(x / l); nz.push(z / l); }
      const closed = Math.hypot(X(0) - X(m - 1), Z(0) - Z(m - 1)) < .15; if (closed){ const x = nx[0] + nx[m - 1], z = nz[0] + nz[m - 1], l = Math.hypot(x, z) || 1; nx[0] = nx[m - 1] = x / l; nz[0] = nz[m - 1] = z / l; }
      let s = 0; for (let i = 0; i + 1 < m; i++){ const L = Math.hypot(X(i + 1) - X(i), Z(i + 1) - Z(i)); if (L < .02) continue; const K = Math.max(1, Math.ceil(L / 7)); for (let k = 0; k < K; k++){ const at = (t, d, h) => { const x = X(i) + (X(i + 1) - X(i)) * t + (nx[i] + (nx[i + 1] - nx[i]) * t) * d, z = Z(i) + (Z(i + 1) - Z(i)) * t + (nz[i] + (nz[i + 1] - nz[i]) * t) * d; return [x, H(x, z) + h, z]; }, t0 = k / K, t1 = (k + 1) / K, u0 = s + L * t0, u1 = s + L * t1, T = TOP + .035;
          strip(at(t0, -.02, ROAD - .02), at(t1, -.02, ROAD - .02), at(t1, .015, T), at(t0, .015, T), u0, u1, 0); strip(at(t0, .015, T), at(t1, .015, T), at(t1, .19, T), at(t0, .19, T), u0, u1, 0);
          if (L > .5 || m > 6) ln.quad(at(t0, -.38, ROAD + .035), at(t1, -.38, ROAD + .035), at(t1, -.52, ROAD + .035), at(t0, -.52, ROAD + .035));
          if (kind === 1 && !LITE){ const q = at((t0 + t1) / 2, 2.1, 0); if (this.on(q[0], q[2])) strip(at(t0, .75, TOP + .012), at(t1, .75, TOP + .012), at(t1, 1.05, TOP + .012), at(t0, 1.05, TOP + .012), u0, u1, 1); } }
        if (!low) for (let d = Math.ceil(s / 1.4) * 1.4; d < s + L; d += 1.4){ const t = (d - s) / L, p = q => [X(i) + (X(i + 1) - X(i)) * t + nx[i] * q, Z(i) + (Z(i + 1) - Z(i)) * t + nz[i] * q], r = Math.abs(Math.sin(X(i) * 12.99 + d * 78.23) * 43758.5) % 1;
          if (kind === 2){ const [x, z] = p(.85 + r * .25), y = H(x, z) + TOP; if (Math.sin(d * .05 + o) > -.5 && this.on(x, z, 'green')) shrubs.push([x, y, z, r]); if (Math.floor(d / 1.4) % 11 === 5){ const [a, b] = p(1.35); if (this.on(a, b, 'green') && this.on(...p(2.4), 'green')) trees.push([a, H(a, b) + TOP, b, .15 + r * .4, o & 64 ? 'palm' : 'rain']); } }
          else if (Math.floor(d / 1.4) % 11 === 3 && r < .72){ const [x, z] = p(1.75); if (this.on(x, z) && this.on(...p(2.3))) trees.push([x, H(x, z) + TOP, z, r]); } }
        s += L; } }
    const sg = geo(st.done()); sg.setAttribute('uv', new THREE.BufferAttribute(su.done(), 2)); out.push(new THREE.Mesh(faceUp(geo(ln.done())), new THREE.MeshStandardMaterial({ color: 0xeeeee6, roughness: .75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))); yield; out.push(new THREE.Mesh(flatNormals(sg), kerbMaterial())); void bh;
    ['Junctions', 'Pavement', 'Strips', 'Kerb', 'Edge lines', 'Kerb paint'].forEach((k, i) => { out[i].name = 'Street_' + k; }); return { meshes: out, trees, shrubs };
  }
}

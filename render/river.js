// Rivers that lie in the ground. The land, lawns and paving are cut open along the mapped outline (a distance picture of the whole city, read by
// their shaders), the water stands three metres down between concrete walls with a railing on top, and streets that cross get a deck one can see
// under. Lakes and ponds keep a low stone edge. `at(x, z)` tells the walker where the water is.
import * as THREE from 'three';
import { conform, faceUp, Grow, LITE, NOISE } from './util.js';

export const RIVER = { on: false, tex: { value: null }, box: { value: new THREE.Vector4() } };
const REACH = 8;      // metres on each side of the bank that the distance picture covers
// for a material whose shader knows the place as vWP: nothing is drawn where the water is
export function cutRiver(sh){
  if (!RIVER.on) return; sh.uniforms.tRiver = RIVER.tex; sh.uniforms.uRiver = RIVER.box;
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRiver; uniform vec4 uRiver;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (texture2D(tRiver, (vWP.xz - uRiver.xy) * uRiver.zw).r > 0.506) discard;');
}
const DEEP = 3.1, SHALLOW = .42, FOOT = /^(footway|path|pedestrian|steps|cycleway|track|corridor)$/, { hypot, floor, ceil, min, max } = Math;

export function makeRivers({ water, groundAt, grid, land, ways, box }){
  const W = water, n = W.length / 9, out = { at: () => null, walls: [], floors: [], meshes: [] }; if (!n) return out;
  // ---- which triangles belong together, and whether that body is a river or a lake
  const up = Int32Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), edges = new Map(), key = (x, z) => Math.round(x * 10) + ',' + Math.round(z * 10);
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++){ const q = (v + 1) % 3, a = [W[t * 9 + v * 3], W[t * 9 + v * 3 + 2]], b = [W[t * 9 + q * 3], W[t * 9 + q * 3 + 2]], A = key(...a), B = key(...b), s = seen.get(A); s === undefined ? seen.set(A, t) : up[root(t)] = root(s); const id = A < B ? A + '|' + B : B + '|' + A, e = edges.get(id); e ? e.n++ : edges.set(id, { a, b, t, n: 1 }); }
  const size = new Map(); for (let t = 0; t < n; t++){ const o = size.get(root(t)) ?? size.set(root(t), { a: 0, p: 0 }).get(root(t)), i = t * 9; o.a += Math.abs((W[i + 3] - W[i]) * (W[i + 8] - W[i + 2]) - (W[i + 6] - W[i]) * (W[i + 5] - W[i + 2])) / 2; }
  for (const e of edges.values()) if (e.n === 1) size.get(root(e.t)).p += hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
  const lake = new Uint8Array(n); for (let t = 0; t < n; t++){ const o = size.get(root(t)); lake[t] = 4 * Math.PI * o.a / (o.p * o.p) > .1 ? 1 : 0; }
  // ---- where is water: triangles sorted into squares
  const C = 32, G = new Map(); for (let t = 0; t < n; t++){ const i = t * 9, x0 = min(W[i], W[i + 3], W[i + 6]), x1 = max(W[i], W[i + 3], W[i + 6]), z0 = min(W[i + 2], W[i + 5], W[i + 8]), z1 = max(W[i + 2], W[i + 5], W[i + 8]); for (let a = floor(x0 / C); a <= floor(x1 / C); a++) for (let b = floor(z0 / C); b <= floor(z1 / C); b++){ const k = a * 65536 + b, l = G.get(k); l ? l.push(t) : G.set(k, [t]); } }
  const hit = (t, x, z) => { const i = t * 9, ax = W[i], az = W[i + 2], bx = W[i + 3], bz = W[i + 5], cx = W[i + 6], cz = W[i + 8], p = (bx - ax) * (z - az) - (bz - az) * (x - ax), q = (cx - bx) * (z - bz) - (cz - bz) * (x - bx), r = (ax - cx) * (z - cz) - (az - cz) * (x - cx); return p >= 0 && q >= 0 && r >= 0 || p <= 0 && q <= 0 && r <= 0; };
  const inside = (x, z) => { for (const t of G.get(floor(x / C) * 65536 + floor(z / C)) ?? []) if (hit(t, x, z)) return t; return -1; };
  // the surface lies level across the river although the ground on both banks does not
  const level = (x, z, pond) => { const g = groundAt(x, z); if (pond) return g - SHALLOW; let s = g; for (let k = 0; k < 6; k++) s += groundAt(x + 18 * Math.cos(k * 1.047), z + 18 * Math.sin(k * 1.047)); return min(s / 7 - DEEP, g - DEEP * .62); };
  out.at = (x, z) => { const t = inside(x, z); if (t < 0) return null; const y = level(x, z, lake[t]); return { y, bed: y - (lake[t] ? 1.4 : 2.2), lake: !!lake[t] }; };

  // ---- the distance picture: how far each point is from the bank, positive in the water
  const S = LITE ? 2048 : 4096, wide = max(box.maxX - box.minX, box.maxZ - box.minZ), k = S / wide, H = min(S, ceil((box.maxZ - box.minZ) * k / 4) * 4), D = new Float32Array(S * H).fill(-REACH), bank = [];
  for (let t = 0; t < n; t++){ const i = t * 9, X = [W[i], W[i + 3], W[i + 6]].map(v => (v - box.minX) * k), Z = [W[i + 2], W[i + 5], W[i + 8]].map(v => (v - box.minZ) * k); for (let b = max(0, floor(min(...Z))); b <= min(H - 1, ceil(max(...Z))); b++) for (let a = max(0, floor(min(...X))); a <= min(S - 1, ceil(max(...X))); a++) if (hit(t, box.minX + (a + .5) / k, box.minZ + (b + .5) / k)) D[b * S + a] = REACH; }
  for (const { a, b, n: c, t } of edges.values()){
    if (c !== 1) continue; const L = hypot(b[0] - a[0], b[1] - a[1]), m = max(1, ceil(L / 6)); if (L < .05) continue; const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    for (let j = 0; j < m; j++){
      const p = [a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m], q = [a[0] + (b[0] - a[0]) * (j + 1) / m, a[1] + (b[1] - a[1]) * (j + 1) / m], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, one = inside(mx + nx * .4, mz + nz * .4) >= 0, two = inside(mx - nx * .4, mz - nz * .4) >= 0; if (one && two) continue;      // two mapped pieces of one river meet here: no bank
      const s = one ? -1 : 1; bank.push([...p, ...q, nx * s, nz * s, lake[t]]);      // the normal points to the land
      const r = REACH * k; for (let y = max(0, floor((min(p[1], q[1]) - box.minZ) * k - r)); y <= min(H - 1, ceil((max(p[1], q[1]) - box.minZ) * k + r)); y++) for (let x = max(0, floor((min(p[0], q[0]) - box.minX) * k - r)); x <= min(S - 1, ceil((max(p[0], q[0]) - box.minX) * k + r)); x++){ const X = box.minX + (x + .5) / k, Z = box.minZ + (y + .5) / k, dx = q[0] - p[0], dz = q[1] - p[1], u = max(0, min(1, ((X - p[0]) * dx + (Z - p[1]) * dz) / (dx * dx + dz * dz))), d = hypot(p[0] + dx * u - X, p[1] + dz * u - Z), o = y * S + x; if (d < Math.abs(D[o])) D[o] = D[o] > 0 ? d : -d; } } }
  const px = new Uint8Array(S * H); for (let i = 0; i < px.length; i++) px[i] = Math.round((.5 + D[i] / (2 * REACH)) * 255);
  const tex = new THREE.DataTexture(px, S, H, THREE.RedFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true; RIVER.tex.value = tex; RIVER.box.value.set(box.minX, box.minZ, k / S, k / H); RIVER.on = true;

  // ---- the water itself
  const flat = []; for (const pond of [0, 1]){ const src = new Grow(); for (let t = 0; t < n; t++) if (lake[t] === pond) src.copy(W, t * 9, 9); const P = conform(src.done(), grid, { keep: land }).pos; for (let i = 0; i < P.length; i += 3) P[i + 1] = level(P[i], P[i + 2], pond); flat.push(P); }
  out.water = new Float32Array(flat[0].length + flat[1].length); out.water.set(flat[0]); out.water.set(flat[1], flat[0].length);

  // ---- streets at the height of the land: where they cross there is a deck, and no railing in the way
  const Q = 24, R = new Map(); for (const w of ways){ if (w.t) continue; const p = w.p, h = (w.w || 3) / 2; for (let i = 0; i + 3 < p.length; i += 2){ const y = w.y ? max(w.y[i / 2], w.y[i / 2 + 1]) : 0; if (y > 1.4) continue; const e = [p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1], h, w]; for (let a = floor((min(p[i], p[i + 2]) - h - 2) / Q); a <= floor((max(p[i], p[i + 2]) + h + 2) / Q); a++) for (let b = floor((min(p[i + 1], p[i + 3]) - h - 2) / Q); b <= floor((max(p[i + 1], p[i + 3]) + h + 2) / Q); b++){ const c = a * 65536 + b, l = R.get(c); l ? l.push(e) : R.set(c, [e]); } } }
  const street = out.street = (x, z, pad = 0, not) => { for (const [ax, az, dx, dz, h, w] of R.get(floor(x / Q) * 65536 + floor(z / Q)) ?? []){ if (w === not) continue; const u = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (hypot(ax + dx * u - x, az + dz * u - z) < h + pad) return true; } return false; };
  const P = new Grow(), U = new Grow(), rail = new Grow(), deck = new Grow(), quad = (a, b, c, d, ua, ub, uc, ud) => { P.quad(a, b, c, d); U.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud); }, wall = (ax, az, bx, bz, y0, y1) => out.walls.push(ax, az, bx, bz, y0, y1);
  const fence = (ax, az, bx, bz, ya, yb, hgt = 1.05) => { const L = hypot(bx - ax, bz - az), m = max(1, Math.round(L / 2.4)), ux = (bx - ax) / L, uz = (bz - az) / L, r = .028; for (const h of LITE ? [hgt] : [.38, .7, hgt]){ const t = h === hgt ? .05 : .032; rail.quad([ax, ya + h - t, az], [bx, yb + h - t, bz], [bx, yb + h, bz], [ax, ya + h, az]); if (h === hgt) rail.quad([ax - uz * t, ya + h, az + ux * t], [bx - uz * t, yb + h, bz + ux * t], [bx + uz * t, yb + h, bz - ux * t], [ax + uz * t, ya + h, az - ux * t]); }
    for (let j = 0; j < m; j++){ const u = (j + .5) / m, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = ya + (yb - ya) * u; rail.quad([x - ux * r, y, z - uz * r], [x + ux * r, y, z + uz * r], [x + ux * r, y + hgt, z + uz * r], [x - ux * r, y + hgt, z - uz * r]); rail.quad([x - uz * r, y, z + ux * r], [x + uz * r, y, z - ux * r], [x + uz * r, y + hgt, z - ux * r], [x - uz * r, y + hgt, z + ux * r]); } wall(ax, az, bx, bz, min(ya, yb), max(ya, yb) + hgt); };
  let run = 0; for (const [ax, az, bx, bz, nx, nz, pond] of bank){
    const L = hypot(bx - ax, bz - az), ux = (bx - ax) / L * .1, uz = (bz - az) / L * .1, x0 = ax - ux, z0 = az - uz, x1 = bx + ux, z1 = bz + uz, g0 = groundAt(ax, az), g1 = groundAt(bx, bz), w0 = level(ax, az, pond), w1 = level(bx, bz, pond), mx = (ax + bx) / 2, mz = (az + bz) / 2, crossed = street(mx, mz, .6) || street(ax, az, .2) || street(bx, bz, .2), up2 = crossed ? .02 : pond ? .12 : .2, t = pond ? .4 : .46, r0 = run, r1 = run += L, low = pond ? 1.6 : 2.6;
    if (land && (mx < land.minX || mx > land.maxX || mz < land.minZ || mz > land.maxZ)) continue;
    quad([x0, w0 - low, z0], [x1, w1 - low, z1], [x1, g1 + up2, z1], [x0, g0 + up2, z0], [r0, -low], [r1, -low], [r1, g1 + up2 - w1], [r0, g0 + up2 - w0]);
    quad([x0, g0 + up2, z0], [x1, g1 + up2, z1], [x1 + nx * t, g1 + up2, z1 + nz * t], [x0 + nx * t, g0 + up2, z0 + nz * t], [r0, 40], [r1, 40], [r1, 40.5], [r0, 40.5]);
    if (!crossed) quad([x0 + nx * t, g0 + up2, z0 + nz * t], [x1 + nx * t, g1 + up2, z1 + nz * t], [x1 + nx * t, g1 - .25, z1 + nz * t], [x0 + nx * t, g0 - .25, z0 + nz * t], [r0, 41], [r1, 41], [r1, 41.4], [r0, 41.4]);
    wall(ax, az, bx, bz, min(w0, w1) - low, min(g0, g1) - .05); if (!crossed && !pond) fence(ax + nx * .24, az + nz * .24, bx + nx * .24, bz + nz * .24, g0 + up2, g1 + up2);
  }
  // ---- the decks
  for (const w of ways){
    if (w.t || w.own) continue; const p = w.p, N = p.length / 2, foot = FOOT.test(w.h), half = (w.w || 3) / 2, T = foot ? .3 : .85; if (w.y && Math.min(...w.y) > 1.4) continue;
    for (let i = 0; i < N - 1; i++){
      const ax = p[2 * i], az = p[2 * i + 1], dx = p[2 * i + 2] - ax, dz = p[2 * i + 3] - az, L = hypot(dx, dz); if (L < .2) continue; const ha = w.y ? w.y[i] : 0, hb = w.y ? w.y[i + 1] : 0; if (min(ha, hb) > 1.4) continue;
      const nx = -dz / L, nz = dx / L, m = ceil(L / 1.2), wet = u => { const x = ax + dx * u, z = az + dz * u; return inside(x, z) >= 0 || inside(x + nx * half, z + nz * half) >= 0 || inside(x - nx * half, z - nz * half) >= 0; };
      for (let j = 0; j < m;){ if (!wet((j + .5) / m)){ j++; continue; } let e = j; while (e < m && wet((e + .5) / m)) e++; const u0 = max(0, j / m - .5 / L), u1 = min(1, e / m + .5 / L); j = e;
        const pt = (u, s, y) => { const x = ax + dx * u + nx * s, z = az + dz * u + nz * s; return [x, groundAt(x, z) + ha + (hb - ha) * u + y, z]; }, high = max(ha, hb) >= .6, e2 = half + (high ? .35 : .12), under = high ? -.5 - min(ha, hb) : .1 - T, parts = max(1, ceil((u1 - u0) * L / 8));
        for (let c = 0; c < parts; c++){ const v0 = u0 + (u1 - u0) * c / parts, v1 = u0 + (u1 - u0) * (c + 1) / parts; deck.quad(pt(v0, e2, under), pt(v0, -e2, under), pt(v1, -e2, under), pt(v1, e2, under)); out.floors.push(...pt(v0, half, .1), ...pt(v0, -half, .1), ...pt(v1, -half, .1), ...pt(v0, half, .1), ...pt(v1, -half, .1), ...pt(v1, half, .1));
          for (const s of [1, -1]){ if (!high){ deck.quad(pt(v0, s * e2, under), pt(v1, s * e2, under), pt(v1, s * e2, .09), pt(v0, s * e2, .09)); deck.quad(pt(v0, s * e2, .09), pt(v1, s * e2, .09), pt(v1, s * half * .99, .09), pt(v0, s * half * .99, .09)); }
            const q = pt((v0 + v1) / 2, s * (half + 1), 0); if (high || inside(q[0], q[2]) < 0 || street(q[0], q[2], 0, w)) continue; const a = pt(v0, s * (half + .02), .1), b = pt(v1, s * (half + .02), .1); fence(a[0], a[2], b[0], b[2], a[1], b[1], foot ? 1.1 : 1); } } } } }
  const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.userData.noDrape = true; out.meshes.push(o); return o; }, geo = (a, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  mesh(geo(P.done(), U.done()), bankMaterial(), 'RiverEmbankment'); if (rail.length) mesh(geo(rail.done()), new THREE.MeshStandardMaterial({ color: 0x8f989b, roughness: .48, metalness: .7, side: THREE.DoubleSide }), 'RiverRail').castShadow = !LITE; if (deck.length) mesh(geo(deck.done()), new THREE.MeshStandardMaterial({ color: 0x8b877d, roughness: .9, side: THREE.DoubleSide }), 'RiverDecks');
  out.stats = { lakes: new Set([...lake.keys()].filter(t => lake[t]).map(root)).size, bankKm: +(run / 1000).toFixed(1), walls: out.walls.length / 6 }; return out;
}
// River wall: poured concrete in four-metre bays, rain marks running down, a dark green line where the water stands after rain. uv: metres along, metres above the water.
export function bankMaterial(){
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .93, side: THREE.DoubleSide }); m.name = 'river wall'; m.defines.USE_UV = '';
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${NOISE}`).replace('#include <map_fragment>', `
float bu = vUv.x, bv = vUv.y, top = step(30.0, bv), near = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition)); vec3 con = mix(vec3(0.30, 0.285, 0.255), vec3(0.47, 0.455, 0.42), kn(vec2(bu / 7.0, bv / 2.0)) * 0.6 + 0.4 * kn(vec2(bu * 1.7, bv * 1.7)));
float run = kn(vec2(bu * 1.9, bv * 0.16)) * 0.6 + kn(vec2(bu * 5.3, bv * 0.22 + 4.0)) * 0.4, j = min(fract(bu / 4.0), 1.0 - fract(bu / 4.0)) * 4.0, pw = max(fwidth(bu), 0.012); con *= 1.0 - (1.0 - top) * (0.42 * smoothstep(0.46, 0.78, run)); con *= 1.0 - 0.5 * (1.0 - smoothstep(0.012, 0.012 + pw, j)) * near * (1.0 - top);
float line = bv - 0.28 - 0.5 * kn(vec2(bu / 3.1, 2.0)); con = mix(con, mix(vec3(0.060, 0.066, 0.036), vec3(0.115, 0.125, 0.06), kn(vec2(bu * 2.3, bv * 3.0))), (1.0 - smoothstep(-0.1, 0.75, line)) * 0.88 * (1.0 - top)); con *= 1.0 + top * 0.18 - 0.10 * smoothstep(0.55, 0.8, kn(vec2(bu * 0.9, bv * 3.0))); diffuseColor.rgb *= con;`); };
  m.customProgramCacheKey = () => 'kl-bank'; return m;
}

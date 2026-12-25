// KL's rail lines at their real level (data/kl_rails.json): the monorail on its concrete beam, LRT and MRT viaducts, KTM
// tracks on the ground. Tunnels are not drawn. Stations and trains ride at the height of the line.
import * as THREE from 'three';
import { canvas, canvasTex, faceUp, Grow, flatNormals } from './util.js';

const UP = { monorail: 9.5, light_rail: 9, subway: 11, rail: 7.5 };
// join ways that share an end into long chains, then give every 10 m sample a smooth height
function chains(lines, groundAt){
  const key = (x, z) => Math.round(x) + ',' + Math.round(z), left = lines.map(w => ({ t: w.t, n: w.n, pts: w.p.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v, w.l) : a.push([v]), a), []) })), out = [];
  while (left.length){
    const c = left.pop(); let grown = true;
    while (grown){
      grown = false; const A = c.pts[0], B = c.pts[c.pts.length - 1], ka = key(A[0], A[1]), kb = key(B[0], B[1]);
      const dirOK = (p, q, r) => { const a = Math.atan2(q[1] - p[1], q[0] - p[0]), b = Math.atan2(r[1] - q[1], r[0] - q[0]); return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) < .6; };
      for (let i = 0; i < left.length; i++){ const w = left[i]; if (w.t !== c.t) continue; const P = w.pts, s = key(P[0][0], P[0][1]), e = key(P[P.length - 1][0], P[P.length - 1][1]), n = c.pts.length; let Q = null, tail = true;
        if (s === kb) Q = P; else if (e === kb) Q = P.slice().reverse(); else if (e === ka){ Q = P; tail = false; } else if (s === ka){ Q = P.slice().reverse(); tail = false; }
        if (!Q || !(tail ? dirOK(c.pts[n - 2], c.pts[n - 1], Q[1]) : dirOK(Q[Q.length - 2], c.pts[0], c.pts[1]))) continue;
        c.pts = tail ? [...c.pts, ...Q.slice(1)] : [...Q.slice(0, -1), ...c.pts]; left.splice(i, 1); grown = true; break; }
    }
    const S = []; for (let i = 0; i + 1 < c.pts.length; i++){ const [x, z] = c.pts[i], [X, Z, l] = c.pts[i + 1], L = Math.hypot(X - x, Z - z), n = Math.max(1, Math.round(L / 10)); for (let k = 0; k < n; k++) S.push({ x: x + (X - x) * k / n, z: z + (Z - z) * k / n, l }); }
    const q = c.pts[c.pts.length - 1]; S.push({ x: q[0], z: q[1], l: q[2] }); if (S.length < 3) continue;
    let y = S.map(p => groundAt(p.x, p.z) + (p.l > 0 ? UP[c.t] : p.l < 0 ? -10 : .35));
    for (let pass = 0; pass < 3; pass++) y = y.map((_, i) => { let a = 0, n = 0; for (let k = -6; k <= 6; k++) if (y[i + k] !== undefined){ a += y[i + k]; n++; } return a / n; });
    S.forEach((p, i) => { p.g = groundAt(p.x, p.z); p.y = p.l === 0 && Math.abs(y[i] - p.g) < 1.2 ? p.g + .35 : y[i]; });
    S.forEach((p, i) => { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.nx = -(b.z - a.z) / L; p.nz = (b.x - a.x) / L; p.show = p.y > p.g - .2; });
    out.push({ t: c.t, n: c.n, S, len: S.length * 10 });
  }
  return out;
}

function livery(kind){                                  // side of one carriage: windows, doors and a colour band
  const c = canvas(512, 128), g = c.getContext('2d'), band = { monorail: '#c22f2b', light_rail: '#1f4f9c', subway: '#2b6f8f', rail: '#d9a11e' }[kind];
  g.fillStyle = '#eceeef'; g.fillRect(0, 0, 512, 128); g.fillStyle = band; g.fillRect(0, 86, 512, 16); g.fillRect(0, 0, 512, 8); g.fillStyle = '#1b2227'; g.fillRect(8, 26, 496, 46);
  for (const x of [70, 220, 370]){ g.fillStyle = '#dfe2e3'; g.fillRect(x - 4, 14, 64, 100); g.fillStyle = '#20282e'; g.fillRect(x, 24, 26, 66); g.fillRect(x + 30, 24, 26, 66); } g.fillStyle = '#4b5156'; g.fillRect(0, 116, 512, 12);
  return canvasTex(c);
}

export function buildRails(data, places, groundAt){
  const group = new THREE.Group(); group.name = 'Railways'; group.userData.noDrape = true;
  const conc = new Grow(), steel = new Grow(), bed = new Grow(), C = chains(data.lines, groundAt), quad = (o, a, b, c, d) => o.quad(a, b, c, d);
  const at = (p, off, dy) => [p.x + p.nx * off, p.y + dy, p.z + p.nz * off];
  // extrude a cross-section [[offset, height], ...] along two samples
  const sweep = (o, p, q, sec) => { for (let i = 0; i < sec.length; i++){ const a = sec[i], b = sec[(i + 1) % sec.length]; quad(o, at(p, a[0], a[1]), at(q, a[0], a[1]), at(q, b[0], b[1]), at(p, b[0], b[1])); } };
  const post = (x, z, y0, y1, r, n = 8) => { for (let k = 0; k < n; k++){ const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, X2 = x + Math.cos(b) * r, Z2 = z + Math.sin(b) * r; quad(conc, [X, y0, Z], [X, y1, Z], [X2, y1, Z2], [X2, y0, Z2]); } };
  const BEAM = [[-.4, 0], [.4, 0], [.4, -1.5], [-.4, -1.5]], DECK = [[-2.5, .75], [-2.3, .75], [-2.3, -.25], [2.3, -.25], [2.3, .75], [2.5, .75], [2.5, -.55], [1.2, -1.7], [-1.2, -1.7], [-2.5, -.55]], RAIL = o => [[o - .04, .02], [o + .04, .02], [o, -.13]];
  for (const c of C) for (let i = 0; i + 1 < c.S.length; i++){
    const p = c.S[i], q = c.S[i + 1]; if (!p.show || !q.show) continue; const high = p.y - p.g > 1.4;
    if (c.t === 'monorail') sweep(conc, p, q, BEAM);
    else { for (const o of [-.72, .72]) sweep(steel, p, q, RAIL(o)); if (high) sweep(conc, p, q, DECK); else quad(bed, at(p, -2.1, -.16), at(q, -2.1, -.16), at(q, 2.1, -.16), at(p, 2.1, -.16)); }
    if (high && i % 3 === 1){ const under = p.y - (c.t === 'monorail' ? 1.5 : 1.7); post(p.x, p.z, p.g - .5, under, c.t === 'monorail' ? .55 : .85); if (c.t !== 'monorail') sweep(conc, { ...p, y: under, x: p.x - p.nz * .8, z: p.z + p.nx * .8 }, { ...p, y: under, x: p.x + p.nz * .8, z: p.z - p.nx * .8 }, [[-1.9, 0], [1.9, 0], [.9, -1.1], [-.9, -1.1]]); }
  }
  const mesh = (P, mat, name, cast) => { if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.done(), 3)); if (name === 'bed') faceUp(g); else flatNormals(g); const m = new THREE.Mesh(g, mat); m.name = 'Rail_' + name; m.castShadow = cast; m.receiveShadow = true; m.userData.noDrape = true; group.add(m); };
  const cm = new THREE.MeshStandardMaterial({ color: 0xa9a69d, roughness: .9, side: THREE.DoubleSide });
  mesh(conc, cm, 'viaduct', true); mesh(steel, new THREE.MeshStandardMaterial({ color: 0x8c8f93, roughness: .35, metalness: .85, side: THREE.DoubleSide }), 'steel', false); mesh(bed, new THREE.MeshStandardMaterial({ color: 0x6f685c, roughness: 1, side: THREE.DoubleSide }), 'bed', false);

  // ---- stations: platforms and a curved canopy, aligned to the line they are on
  const seen = [], slab = new Grow(), roof = new Grow();
  for (const p of places.filter(p => p.k === 'station')){
    let best = null; for (const c of C) for (const q of c.S){ const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.show && d < 45 && (!best || d < best.d)) best = { d, q, c }; }
    if (!best || seen.some(s => Math.hypot(s.x - best.q.x, s.z - best.q.z) < 110)) continue; const { q, c } = best; seen.push(q); const half = c.t === 'monorail' ? 27 : 45, dx = q.nz, dz = -q.nx, E = s => ({ ...q, x: q.x + dx * s, z: q.z + dz * s });
    for (const k of [-1, 1]) sweep(slab, E(-half), E(half), [[k * 2.2, 1.0], [k * 6.4, 1.0], [k * 6.4, .45], [k * 2.2, .45]]);
    const N = 9, arc = []; for (let i = 0; i <= N; i++){ const a = -7.4 + 14.8 * i / N; arc.push([a, 6.4 - a * a * .032]); } for (let i = 0; i < N; i++) quad(roof, at(E(-half - 3), ...arc[i]), at(E(half + 3), ...arc[i]), at(E(half + 3), ...arc[i + 1]), at(E(-half - 3), ...arc[i + 1]));
    for (let s = -half + 4; s < half; s += 11) for (const k of [-6.1, 6.1]){ const e = E(s), X = e.x + e.nx * k, Z = e.z + e.nz * k; for (const [y0, y1, r] of [[q.y + 1, q.y + 5.4, .13], ...(q.y - q.g > 3 ? [[q.g - .5, q.y + .5, .38]] : [])]) for (let n = 0; n < 6; n++){ const a = n * 1.0472, b = a + 1.0472; quad(slab, [X + Math.cos(a) * r, y0, Z + Math.sin(a) * r], [X + Math.cos(a) * r, y1, Z + Math.sin(a) * r], [X + Math.cos(b) * r, y1, Z + Math.sin(b) * r], [X + Math.cos(b) * r, y0, Z + Math.sin(b) * r]); } }
  }
  mesh(slab, new THREE.MeshStandardMaterial({ color: 0xcac6bb, roughness: .85, side: THREE.DoubleSide }), 'platforms', true); mesh(roof, new THREE.MeshStandardMaterial({ color: 0xb9c3c6, roughness: .45, metalness: .5, side: THREE.DoubleSide }), 'canopies', true);

  // ---- trains: every carriage follows the curve by itself
  const trains = [], long = C.filter(c => c.len > 700 && c.S.filter(p => p.show).length > 50).sort((a, b) => b.len - a.len), mats = {};
  for (const c of long.slice(0, 12)){
    const n = c.t === 'monorail' ? 2 : c.t === 'rail' ? 6 : 4, L = c.t === 'monorail' ? 13 : 20, W = 2.7, mat = mats[c.t] ??= [0, 0, 1, 1, 0, 0].map(k => new THREE.MeshStandardMaterial(k ? { color: 0xc9ccce, roughness: .6 } : { map: livery(c.t), roughness: .35, metalness: .3, emissive: 0xffe2b0, emissiveIntensity: 0 }));
    const geo = new THREE.BoxGeometry(W, 3.3, L), cars = []; for (let i = 0; i < n; i++){ const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.userData.noDrape = true; group.add(m); cars.push(m); }
    trains.push({ c, cars, L, d: Math.random() * c.len, v: (c.t === 'monorail' ? 11 : 16) * (trains.length % 2 ? 1 : -1), lift: c.t === 'monorail' ? 1.35 : 1.95 });
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), pos = (c, d, o) => { const f = Math.max(0, Math.min(c.S.length - 1.001, d / 10)), i = f | 0, k = f - i, p = c.S[i], q = c.S[i + 1]; o.set(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, p.z + (q.z - p.z) * k); return p.show && q.show; };
  const update = dt => { for (const t of trains){ const tot = t.cars.length * (t.L + .8); t.d += t.v * dt; if (t.d < 0 || t.d + tot > t.c.len){ t.v = -t.v; t.d = Math.max(0, Math.min(t.c.len - tot, t.d)); }
    t.cars.forEach((m, i) => { const s = t.d + i * (t.L + .8), a = pos(t.c, s, A), b = pos(t.c, s + t.L, B); m.visible = a && b; m.position.copy(A).add(B).multiplyScalar(.5); m.position.y += t.lift; B.y += t.lift; A.copy(m.position); m.lookAt(B); }); } };
  return { group, update, chains: C, stations: seen.length, trains };
}

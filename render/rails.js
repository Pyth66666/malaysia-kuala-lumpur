// KL's rail lines at their real level (data/kl_rails.json): the monorail on its concrete beam, LRT and MRT viaducts, KTM
// tracks on the ground. Tunnels are drawn only while somebody rides through them (game/transit.js). Every line knows its own stations
// from their codes (KJ10, KG16, MR5 ...), and the trains run between them and call at each one.
import * as THREE from 'three';
import { faceUp, Grow, flatNormals, LITE } from './util.js';
import { Stations, weathered } from './station.js';
import { trainCar, vehicleMaterial } from './vehicles.js';
import { monorailCar } from './animecars.js';
import { ANIME } from './anime.js';


const UP = { monorail: 9.5, light_rail: 9, subway: 11, rail: 7.5 };
// join ways that share an end into long chains, then give every 10 m sample a smooth height
function chains(lines, groundAt){
  const key = (x, z) => Math.round(x) + ',' + Math.round(z), left = lines.map(w => ({ t: w.t, n: w.n, pts: w.p.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v, w.t === 'monorail' ? Math.max(1, w.l) : w.l) : a.push([v]), a), []) })), out = [];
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

// code letters of the stations on a line, its name as people say it, and its map colour
const LINES = [[/Kajang/, 'KG', 'MRT Kajang Line', 0x047940], [/Putrajaya/, 'PY', 'MRT Putrajaya Line', 0xe8b80c], [/Kelana Jaya/, 'KJ', 'LRT Kelana Jaya Line', 0xd50032], [/Ampang|Petaling/i, 'AG|SP', 'LRT Ampang and Sri Petaling Lines', 0xd86a10], [/Monore?a?l/, 'MR', 'KL Monorail', 0x6fa300], [/KTM/, 'K[AB]', 'KTM Komuter', 0x1f56b0], [/ERL|KLIA/, 'KE', 'KLIA Ekspres', 0x6a2c91]];
const plain = p => (p.tags?.name || p.name || '').replace(/^[A-Z]{2}\d+[A-Z]?\s+/, '').replace(/\s*\((KG|PY|MRT|Monorail|KTM|AG SP|ERL)\).*$/, '');

// buildings on the map that are the station itself: the tracks run through them, so they give way to the model
export function stationHouses(data, places){
  const st = places.filter(p => p.k === 'station'), C = 40, grid = new Map(); for (const w of data.lines){ if (w.l < 0) continue; for (let i = 0; i + 3 < w.p.length; i += 2){ const [x, z, X, Z] = w.p.slice(i, i + 4), n = Math.ceil(Math.hypot(X - x, Z - z) / 3) || 1; for (let k = 0; k <= n; k++){ for (const o of w.t === 'monorail' ? [-5, -2.5, 0, 2.5, 5] : [0]){ const L = Math.hypot(X - x, Z - z) || 1, a = x + (X - x) * k / n - (Z - z) / L * o, b = z + (Z - z) * k / n + (X - x) / L * o, q = Math.floor(a / C) + ',' + Math.floor(b / C); (grid.get(q) ?? grid.set(q, []).get(q)).push(a, b); } } } }      // a monorail station's outline lies between its two beams
  return (r, area) => { if (area > 5200 || !st.some(p => Math.hypot(p.x - r[0][0], p.z - r[0][1]) < 110)) return false; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of r){ x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let a = Math.floor(x0 / C); a <= Math.floor(x1 / C); a++) for (let b = Math.floor(z0 / C); b <= Math.floor(z1 / C); b++){ const L = grid.get(a + ',' + b) ?? []; for (let i = 0; i < L.length; i += 2){ let on = false; for (let k = 0, j = r.length - 1; k < r.length; j = k++) if ((r[k][1] > L[i + 1]) !== (r[j][1] > L[i + 1]) && L[i] < (r[j][0] - r[k][0]) * (L[i + 1] - r[k][1]) / (r[j][1] - r[k][1]) + r[k][0]) on = !on; if (on) return true; } } return false; };
}

export function buildRails(data, places, groundAt, { onRoad, blocked } = {}){
  const group = new THREE.Group(); group.name = 'Railways'; group.userData.noDrape = true;
  const conc = new Grow(), steel = new Grow(), bed = new Grow(), C = chains(data.lines, groundAt), quad = (o, a, b, c, d) => o.quad(a, b, c, d);
  const at = (p, off, dy) => [p.x + p.nx * off, p.y + dy, p.z + p.nz * off];
  // extrude a cross-section [[offset, height], ...] along two samples
  const sweep = (o, p, q, sec) => { for (let i = 0; i < sec.length; i++){ const a = sec[i], b = sec[(i + 1) % sec.length]; quad(o, at(p, a[0], a[1]), at(q, a[0], a[1]), at(q, b[0], b[1]), at(p, b[0], b[1])); } };
  const post = (x, z, y0, y1, r, n = 8) => { for (let k = 0; k < n; k++){ const a = k / n * 6.2832, b = (k + 1) / n * 6.2832, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, X2 = x + Math.cos(b) * r, Z2 = z + Math.sin(b) * r; quad(conc, [X, y0, Z], [X, y1, Z], [X2, y1, Z2], [X2, y0, Z2]); } };
  const BEAM = [[-.4, 0], [.4, 0], [.4, -1.5], [-.4, -1.5]], DECK = [[-2.5, .75], [-2.3, .75], [-2.3, -.25], [2.3, -.25], [2.3, .75], [2.5, .75], [2.5, -.55], [1.2, -1.7], [-1.2, -1.7], [-2.5, -.55]], RAIL = o => [[o - .04, .02], [o + .04, .02], [o, -.13]];
  // where the piers stand: every 30 m, moved a little to keep out of the carriageway where that is possible
  for (const c of C){ let last = -9; const free = i => { const p = c.S[i]; return p && !onRoad?.(p.x, p.z, 0, .4); }; for (let i = 1; i < c.S.length - 1; i += 3){ const j = [i, i + 1, i - 1].find(j => j > last && free(j)) ?? (i - last > 4 || last < 0 ? i : -1); if (j < 0) continue; c.S[j].pier = true; last = j; } }
  for (const c of C) for (let i = 0; i + 1 < c.S.length; i++){
    const p = c.S[i], q = c.S[i + 1]; if (!p.show || !q.show) continue; const high = p.y - p.g > 1.4;
    if (c.t === 'monorail') sweep(conc, p, q, BEAM);
    else { for (const o of [-.72, .72]) sweep(steel, p, q, RAIL(o)); if (!LITE) for (const o of [-.72, .72]) sweep(conc, p, q, [[o - .24, -.25], [o - .2, -.13], [o + .2, -.13], [o + .24, -.25]]); if (c.t !== 'rail' && !LITE) sweep(steel, p, q, [[1.42, .02], [1.6, .02], [1.6, .14], [1.42, .14]]); if (high){ sweep(conc, p, q, DECK); if (!LITE){ sweep(bed, p, q, [[1.86, -.25], [1.86, .12], [2.28, .12]]); for (const e of [-2.4, 2.4]) sweep(steel, p, q, [[e - .03, 1.2], [e + .03, 1.2], [e, 1.14]]); for (const t of [0, .5]){ const m = { ...p, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t }, n = { ...m, x: m.x + m.nz * .05, z: m.z - m.nx * .05 }; for (const e of [-2.4, 2.4]) quad(steel, at(m, e, .75), at(m, e, 1.2), at(n, e, 1.2), at(n, e, .75)); } } } else quad(bed, at(p, -2.1, -.16), at(q, -2.1, -.16), at(q, 2.1, -.16), at(p, 2.1, -.16)); }
    if (high && p.pier){ const under = p.y - (c.t === 'monorail' ? 1.5 : 1.7); post(p.x, p.z, p.g - .5, under, c.t === 'monorail' ? .55 : .85); if (c.t !== 'monorail') sweep(conc, { ...p, y: under, x: p.x - p.nz * .8, z: p.z + p.nx * .8 }, { ...p, y: under, x: p.x + p.nz * .8, z: p.z - p.nx * .8 }, [[-1.9, 0], [1.9, 0], [.9, -1.1], [-.9, -1.1]]); }
  }
  const mesh = (P, mat, name, cast) => { if (!P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.done(), 3)); if (name === 'bed') faceUp(g); else flatNormals(g); const m = new THREE.Mesh(g, mat); m.name = 'Rail_' + name; m.castShadow = cast; m.receiveShadow = true; m.userData.noDrape = true; group.add(m); };
  const cm = weathered(new THREE.MeshStandardMaterial({ color: 0xa3a099, roughness: .9, side: THREE.DoubleSide, shadowSide: THREE.BackSide }));
  mesh(conc, cm, 'viaduct', true); mesh(steel, new THREE.MeshStandardMaterial({ color: 0x8c8f93, roughness: .35, metalness: .85, side: THREE.DoubleSide }), 'steel', false); mesh(bed, new THREE.MeshStandardMaterial({ color: 0x6f685c, roughness: 1, side: THREE.DoubleSide }), 'bed', false);

  // ---- stations: a platform on the outer side of each track and one canopy over both tracks
  const slab = new Grow(), halls = new Stations(groundAt, onRoad), stops = [], st = places.filter(p => p.k === 'station'); halls.block = blocked;
  for (const c of C){ const L = LINES.find(l => l[0].test(c.n)); c.stops = []; if (!L) continue; c.line = L[2]; c.color = L[3]; const re = new RegExp('^(' + L[1] + ')\\d'), by = new Map();
    for (const p of st){ const code = (p.tags?.ref || '').split(';').find(r => re.test(r)); if (!code) continue; let d = 42, i = -1; c.S.forEach((q, k) => { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d){ d = e; i = k; } }); if (i < 5 || i > c.S.length - 6) continue; const o = by.get(code), n = plain(p); if (!o || d < o.gap - 3) by.set(code, { code, name: n || o?.name || code, gap: d, i }); }
    for (const s of by.values()) if (!c.stops.some(o => Math.abs(o.i - s.i) < 12)){ const q = c.S[s.i]; const e = { ...s, c, d: s.i * 10, x: q.x, y: q.y, z: q.z, under: !q.show, half: c.t === 'monorail' ? 27 : c.t === 'rail' ? 62 : 45 }; c.stops.push(e); stops.push(e); } c.stops.sort((a, b) => a.d - b.d); }
  // the platform follows the track, so trains do not cut its edge in a bend
  const deck = (c, i, half, k) => { const n = Math.round(half / 10); for (let j = Math.max(0, i - n); j < Math.min(c.S.length - 1, i + n); j++) sweep(slab, c.S[j], c.S[j + 1], [[k * 1.62, 1.0], [k * 5.8, 1.0], [k * 5.8, .4], [k * 1.62, .4]]); };
  const seen = []; for (const s of stops){ const q = s.c.S[s.i], twin = stops.find(o => o.c !== s.c && o.code === s.code && Math.hypot(o.x - s.x, o.z - s.z) < 40), side = twin ? Math.sign((twin.x - q.x) * q.nx + (twin.z - q.z) * q.nz) || 1 : 0; s.side = -side || 1; s.twin = twin; if (!q.show) continue; s.half = Math.min(s.half, 45); for (const k of twin ? [-side] : [1, -1]) deck(s.c, s.i, s.half, k);
    const gap = twin ? (twin.x - q.x) * q.nx + (twin.z - q.z) * q.nz : 0, o = { c: s.c, i: s.i, half: s.half, name: s.name, code: s.code, color: s.c.color, screens: s.c.t === 'subway' };
    if (!seen.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 60)) halls.build({ ...o, mid: Math.abs(gap) < 18 ? gap / 2 : 0, w: (Math.abs(gap) < 18 ? Math.abs(gap) / 2 : 0) + 6 }); else if (Math.abs(gap) >= 18) halls.build({ ...o, mid: 0, w: 6 }); seen.push(q); }
  for (const p of st){      // stations without a code
    let best = null; for (const c of C) for (const q of c.S){ const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.show && d < 45 && (!best || d < best.d)) best = { d, q, c }; }
    if (!best || seen.some(s => Math.hypot(s.x - best.q.x, s.z - best.q.z) < 130)) continue; const { q, c } = best, half = c.t === 'monorail' ? 27 : 45, i = c.S.indexOf(q); seen.push(q); for (const k of [-1, 1]) deck(c, i, half, k); halls.build({ c, i, half, mid: 0, w: 6, name: plain(p), code: '', color: c.color, screens: false }); }
  mesh(slab, weathered(new THREE.MeshStandardMaterial({ color: 0xaeaaa0, roughness: .85, side: THREE.DoubleSide })), 'platforms', true); const hall = halls.meshes(); for (const m of hall.list){ m.userData.noDrape = true; group.add(m); }

  // ---- trains: every carriage follows the curve by itself
  const trains = [], mat = vehicleMaterial(), cache = {}, KIND = { monorail: [ANIME ? 4 : 2, 11.5, 13], light_rail: [4, 16.8, 18], subway: [4, 22, 21], rail: [6, 22, 21] };      // carriages, metres each, m/s
  const add = c => { const [n, L, top] = KIND[c.t], mono = ANIME && c.t === 'monorail', tone = mono && trains.filter(t => t.c.t === 'monorail').length % 2 ? 'red' : 'blue', g = k => cache[c.t + c.color + k + (mono ? tone : '')] ??= mono ? monorailCar({ L, end: k, tone }) : trainCar({ kind: c.t, L, end: k, color: c.color ?? 0x5a6a78 }), cars = []; for (let i = 0; i < n; i++){ const m = new THREE.Mesh(g(i === 0 ? -1 : i === n - 1 ? 1 : 0), mat); m.castShadow = true; m.userData.noDrape = true; m.name = 'TrainCar'; group.add(m); cars.push(m); } const S = c.stops, lo = S.length > 1 ? S[0].d : n * L / 2 + 5, hi = S.length > 1 ? S[S.length - 1].d : c.len - n * L / 2 - 15, t = { c, cars, L, gap: L + .7, top, lo, hi, mid: lo + Math.random() * (hi - lo), v: 8, dir: 1, wait: 0, at: null }; trains.push(t); return t; };
  for (const c of C.filter(c => c.len > 700 && (c.stops.length || c.S.filter(p => p.show).length > 50)).sort((a, b) => b.stops.length * 1e5 + b.len - a.stops.length * 1e5 - a.len).slice(0, 14)) add(c);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), pos = (c, d, o) => { const f = Math.max(0, Math.min(c.S.length - 1.001, d / 10)), i = f | 0, k = f - i, p = c.S[i], q = c.S[i + 1]; o.set(p.x + (q.x - p.x) * k, p.y + (q.y - p.y) * k, p.z + (q.z - p.z) * k); return p.show && q.show; };
  const next = t => { let b = null; for (const s of t.c.stops){ const e = (s.d - t.mid) * t.dir; if (e > .02 && s !== t.at && (!b || e < b.e)) b = { s, e }; } return b; };
  const update = dt => { for (const t of trains){ if (dt > 0){
      if (t.wait > 0){ t.wait -= dt; t.v = 0; if (t.wait <= 0){ if (t.at && !next(t)) t.dir = -t.dir; t.go = t.at; } }
      else { const n = next(t), left = n ? n.e : t.dir > 0 ? t.hi - t.mid : t.mid - t.lo, cap = Math.min(t.top, Math.sqrt(2 * 1.1 * Math.max(0, left)) + .12); t.v += Math.max(-3, Math.min(1.1, cap - t.v)) * Math.min(1, dt * (cap < t.v ? 6 : 1)); t.v = Math.min(t.v, cap); t.mid += t.dir * t.v * dt; if (left < .4){ t.at = n?.s ?? null; t.wait = n ? 14 : 4; t.v = 0; if (!n) t.dir = -t.dir; } else if (t.at && Math.abs(t.mid - t.at.d) > 30) t.at = null; } }
    const n = t.cars.length; t.cars.forEach((m, i) => { const s = t.mid + (i - (n - 1) / 2) * t.gap, a = pos(t.c, s - t.L * .36, A), b = pos(t.c, s + t.L * .36, B); m.under = !(a && b); m.visible = !t.ridden && (!m.under || !!group.userData.below); m.position.copy(A).add(B).multiplyScalar(.5); m.lookAt(B.sub(A).add(m.position)); }); } };      // a carriage looks down its own +z
  // a train for somebody who waits at this stop: it comes in from out of sight
  const call = s => { let t = trains.find(t => t.c === s.c); t ??= add(s.c); if (t.at === s && t.wait > 5) return t; const far = Math.abs(s.d - t.mid); if (far < 330 && (s.d - t.mid) * t.dir > 40) return t; const L = s.c.stops; t.dir = s === L[L.length - 1] ? -1 : 1; t.mid = s.d - t.dir * 260; t.v = 14; t.wait = 0; t.at = null; return t; };
  return { group, update, chains: C, stations: seen.length, stops, trains, call, next, pos, setNight: on => { mat.userData.lamps.value = on ? 1 : 0; hall.night(on ? 1 : 0); } };
}

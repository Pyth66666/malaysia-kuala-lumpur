// How the cat and the soldier move: run, jump, climb walls and poles, balance on rails. Pure numbers, no three.js and no page, so
// tools/test_cat.mjs can run it in Node. Metres, seconds, y up; (x, y, z) is the point between the paws.
export const CAT = { R: .22, H: .5, STEP: .3, WALK: 3.4, RUN: 9.5, JUMP: 9, G: 23, CLIMB: 4.2 };
const { R, H, STEP } = CAT, CELL = 16, RIM = .9, key = (a, b) => a * 100003 + b, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// Everything solid is an upright prism: a footprint ring with a bottom y0 and a top y1. rim: a parapet round a flat roof.
// slope: a pitched roof { cx, cz, ux, uz, hd, rise }.
export class World {
  constructor(ground){ this.ground = ground; this.cells = new Map(); this.poles = new Map(); this.rails = new Map(); this.decks = new Map(); this.sides = new Map(); }
  put(map, a, b, c, d, o){ for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++){ const k = key(i, j), L = map.get(k); L ? L.push(o) : map.set(k, [o]); } return o; }
  at(map, x, z){ return map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []; }
  prism(p){ let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of p.ring){ a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); } p.box = [a, b, c, d]; return this.put(this.cells, a - 1, b - 1, c + 1, d + 1, p); }
  // a turned box: w along (cos ry, -sin ry), d across it
  block(x, z, w, d, ry, y0, y1, more){ const c = Math.cos(ry), s = Math.sin(ry), P = (u, v) => [x + u * c + v * s, z - u * s + v * c]; return this.prism({ ring: [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], y0, y1, ...more }); }
  pole(p){ return this.put(this.poles, p.x - 1, p.z - 1, p.x + 1, p.z + 1, p); }
  rail(r){ const [a, b] = [r.a, r.b]; r.len = Math.hypot(b[0] - a[0], b[2] - a[2]); r.dx = (b[0] - a[0]) / r.len; r.dz = (b[2] - a[2]) / r.len; return this.put(this.rails, Math.min(a[0], b[0]) - 1, Math.min(a[2], b[2]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[2], b[2]) + 1, r); }
  // a stretch of raised road: four corners [x, y, z] (left start, right start, right end, left end), thick: slab depth, full: earth right down to the ground
  deck(d){ const X = d.c.map(p => p[0]), Z = d.c.map(p => p[2]); d.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; return this.put(this.decks, d.box[0], d.box[1], d.box[2], d.box[3], d); }
  // height of a deck over (x, z), or null beside it
  over(d, x, z){ const b = d.box; if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) return null; const [p, q, r, s] = d.c; for (const [A, B, C] of [[p, s, r], [p, r, q]]){ const ux = B[0] - A[0], uz = B[2] - A[2], vx = C[0] - A[0], vz = C[2] - A[2], D = ux * vz - vx * uz; if (Math.abs(D) < 1e-6) continue; const m = ((x - A[0]) * vz - vx * (z - A[2])) / D, n = (ux * (z - A[2]) - (x - A[0]) * uz) / D; if (m >= -.02 && n >= -.02 && m + n <= 1.02) return A[1] + (B[1] - A[1]) * m + (C[1] - A[1]) * n; } return null; }
  // the wall along its edge: a, b = [x, z, bottom, top], t: half its thickness
  side(s){ s.dx = s.b[0] - s.a[0]; s.dz = s.b[1] - s.a[1]; s.m = s.dx * s.dx + s.dz * s.dz || 1e-6; return this.put(this.sides, Math.min(s.a[0], s.b[0]) - 1, Math.min(s.a[1], s.b[1]) - 1, Math.max(s.a[0], s.b[0]) + 1, Math.max(s.a[1], s.b[1]) + 1, s); }
  by(s, x, z){ const u = clamp(((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / s.m, 0, 1), qx = s.a[0] + s.dx * u, qz = s.a[1] + s.dz * u; let nx = x - qx, nz = z - qz; const d = Math.hypot(nx, nz), l = Math.sqrt(s.m); if (d > .02){ nx /= d; nz /= d; } else { nx = -s.dz / l; nz = s.dx / l; } return { d: d - s.t, nx, nz, qx: qx + nx * s.t, qz: qz + nz * s.t, y0: s.a[2] + (s.b[2] - s.a[2]) * u, y1: s.a[3] + (s.b[3] - s.a[3]) * u, inn: false }; }
  // nearest point of a ring: distance, outward normal, inside or not
  edge(p, x, z){
    const L = p.ring, n = L.length; let best = 1e9, qx = 0, qz = 0, inn = false;
    for (let i = 0, j = n - 1; i < n; j = i++){ const [ax, az] = L[j], [bx, bz] = L[i], dx = bx - ax, dz = bz - az, m = dx * dx + dz * dz; if ((az > z) !== (bz > z) && x < dx * (z - az) / dz + ax) inn = !inn; if (!m) continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / m, 0, 1), ex = ax + dx * t, ez = az + dz * t, d = Math.hypot(ex - x, ez - z); if (d < best){ best = d; qx = ex; qz = ez; p._tx = dx; p._tz = dz; } }
    let nx = x - qx, nz = z - qz; const l = Math.hypot(nx, nz); if (l > 1e-4){ nx /= l; nz /= l; if (inn){ nx = -nx; nz = -nz; } } else { const m = Math.hypot(p._tx, p._tz) || 1; nx = p._tz / m; nz = -p._tx / m; if (!this.outside(p, qx + nx * .02, qz + nz * .02)){ nx = -nx; nz = -nz; } }
    return { d: best, inn, nx, nz, qx, qz };
  }
  outside(p, x, z){ const L = p.ring; let c = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) if ((L[i][1] > z) !== (L[j][1] > z) && x < (L[j][0] - L[i][0]) * (z - L[i][1]) / (L[j][1] - L[i][1]) + L[i][0]) c = !c; return !c; }
  top(p, x, z, d = 9){ let y = p.y1; if (p.slope){ const s = p.slope, c = Math.abs(-(x - s.cx) * s.uz + (z - s.cz) * s.ux); y += s.rise * clamp(1 - c / s.hd, 0, 1); } return p.rim && d < .3 ? y + RIM : y; }
  // what one stands on at (x, z) with the paws at y
  floor(x, z, y){ let f = this.ground(x, z); for (const p of this.at(this.cells, x, z)){ const b = p.box; if (x < b[0] || z < b[1] || x > b[2] || z > b[3] || p.y0 > y + STEP) continue; const top = p.y1 + (p.rim ? RIM : 0) + (p.slope?.rise ?? 0); if (top <= f || this.outside(p, x, z)) continue; const t = p.rim ? this.top(p, x, z, this.edge(p, x, z).d) : this.top(p, x, z); if (t > f && t <= y + STEP) f = t; }
    for (const d of this.at(this.decks, x, z)){ const t = this.over(d, x, z); if (t !== null && t > f && (t <= y + STEP || d.full && t < y + 3.6)) f = t; }
    for (const s of this.at(this.sides, x, z)){ const e = this.by(s, x, z); if (e.d < .04 && e.y1 > f && e.y1 <= y + STEP) f = e.y1; } return f; }
  ceil(x, z, y){ let c = 1e9; for (const p of this.at(this.cells, x, z)) if (p.y0 > y + H * .5 && p.y0 < c && !this.outside(p, x, z)) c = p.y0; for (const d of this.at(this.decks, x, z)){ if (d.full) continue; const t = this.over(d, x, z); if (t !== null && t - d.thick > y + H * .5 && t - d.thick < c) c = t - d.thick; } return c; }
  // is this point inside something solid (for the camera)
  solid(x, y, z){ if (y < this.ground(x, z) + .12) return true; for (const p of this.at(this.cells, x, z)) if (y > p.y0 && y < p.y1 + (p.slope?.rise ?? 0) && !this.outside(p, x, z) && y < this.top(p, x, z)) return true; for (const d of this.at(this.decks, x, z)){ const t = this.over(d, x, z); if (t !== null && y < t + .1 && (d.full || y > t - d.thick - .1)) return true; } return false; }
  // push a body out of walls; gives back the last wall touched
  push(c, tall = H){
    let hit = null;
    for (let k = 0; k < 3; k++){ let moved = false;
      for (const p of this.at(this.cells, c.x, c.z)){ const b = p.box; if (c.x < b[0] - R || c.z < b[1] - R || c.x > b[2] + R || c.z > b[3] + R || p.y0 >= c.y + tall || p.y1 + (p.rim ? RIM : 0) + (p.slope?.rise ?? 0) <= c.y + STEP) continue;
        const e = this.edge(p, c.x, c.z);
        if (e.inn && c.y >= p.y1 - .35){ if (p.rim && e.d < R + .3 && c.y < p.y1 + RIM - STEP){ const m = R + .3 - e.d; c.x -= e.nx * m; c.z -= e.nz * m; hit = { nx: -e.nx, nz: -e.nz, p, rim: true }; moved = true; } continue; }      // on its roof: only the parapet stops you
        if (!e.inn && e.d >= R || this.top(p, e.qx, e.qz, 0) <= c.y + STEP) continue; const m = e.inn ? e.d + R : R - e.d; c.x += e.nx * m; c.z += e.nz * m; hit = { nx: e.nx, nz: e.nz, p }; moved = true; }
      for (const p of this.at(this.poles, c.x, c.z)){ if (c.y + tall < p.y0 || c.y > p.y1 - .1) continue; const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || .01, m = p.r + R * .7 - d; if (m > 0){ c.x += dx / d * m; c.z += dz / d * m; } }
      for (const s of this.at(this.sides, c.x, c.z)){ const e = this.by(s, c.x, c.z); if (e.d >= R || e.y0 >= c.y + tall || e.y1 <= c.y + STEP) continue; c.x += e.nx * (R - e.d); c.z += e.nz * (R - e.d); hit = { nx: e.nx, nz: e.nz, p: s }; moved = true; }
      if (!moved) break; }
    return hit;
  }
  // the wall to hold on to near (x, z) at height y
  wall(x, z, y, reach){ let best = null; for (const p of this.at(this.cells, x, z)){ if (y < p.y0 || y > p.y1 + (p.rim ? RIM : 0) + (p.slope?.rise ?? 0)) continue; const e = this.edge(p, x, z); if (e.inn && e.d > .3 || !e.inn && e.d > reach || y > this.top(p, e.qx, e.qz, 0)) continue; if (!best || e.d < best.d) best = { ...e, p }; } for (const s of this.at(this.sides, x, z)){ const e = this.by(s, x, z); if (e.d < reach && y > e.y0 && y < e.y1 && (!best || e.d < best.d)) best = { ...e, p: s }; } return best; }
}

export const makeCat = (x, y, z, heading = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, mode: 'run', heading, nx: 0, nz: 1, air: 0, buf: 0, cool: 0, side: 0, land: 0, jumps: 0 });
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// in: { x, z } wish in the world (length up to 1), up/side: the same wish seen from the camera, jump: held, tap: just pressed, run
export function step(c, w, i, dt){
  const n = Math.max(1, Math.ceil(dt / .0125)); if (i.tap) c.buf = .14; for (let k = 0; k < n; k++) sub(c, w, i, dt / n); return c;
}
// on the ground the way it runs turns in an arc, faster when slow; a sharp turn brakes first
function stride(c, i, wish, fast, dt){
  let v = Math.hypot(c.vx, c.vz); if (wish < .05){ v *= Math.exp(-dt * 11); const l = Math.hypot(c.vx, c.vz) || 1; c.vx *= v / l; c.vz *= v / l; if (v < .02) c.vx = c.vz = 0; return; }
  const from = v > .3 ? Math.atan2(c.vx, c.vz) : c.heading, d = Math.atan2(Math.sin(Math.atan2(i.x, i.z) - from), Math.cos(Math.atan2(i.x, i.z) - from)), q = Math.abs(d), rate = 17 - 9 * Math.min(1, v / CAT.RUN), a = from + clamp(d, -rate * dt, rate * dt), want = wish * fast * (q > 2 && v > 3 ? .3 : 1 - .25 * Math.min(1, q)); v += (want - v) * Math.min(1, dt * (want > v ? 7.5 : 11)); c.vx = Math.sin(a) * v; c.vz = Math.cos(a) * v;
}
// ---- the sure jump: the nearest edge, roof or crate ahead that one leap can reach, found before the jump so it can be shown
const arc = (c, t) => { const top = Math.max(c.y, t.y) + .5, vy = Math.sqrt(2 * CAT.G * (top - c.y)), T = vy / CAT.G + Math.sqrt(2 * (top - t.y) / CAT.G); return { vy, T }; };
export function aim(c, w, dx, dz){
  if (c.mode !== 'run' && c.mode !== 'rail' && !c.top) return null; let gap = false;
  for (let d = .7; d < 6.6; d += .3){ const x = c.x + dx * d, z = c.z + dz * d, f = w.floor(x, z, c.y + 2.6 - STEP), up = f - c.y; if (up < -1.2){ gap = true; continue; } if (!(up > .45 && up <= 2.6 || gap && up > -1.2 && up < .46)) continue;
    const e = d + .4, X = c.x + dx * e, Z = c.z + dz * e, y = w.floor(X, Z, c.y + 2.6 - STEP); if (Math.abs(y - f) > .4 || w.ceil(X, Z, y) < y + H) continue; const t = { x: X, y, z: Z, d: e }, { vy, T } = arc(c, t); let free = true; for (let k = 1; k < 9 && free; k++){ const s = T * k / 9; if (w.solid(c.x + dx * e * k / 9, c.y + vy * s - CAT.G * s * s / 2 + .3, c.z + dz * e * k / 9)) free = false; } if (free) return t; if (up > .45) return null; }
  return null;
}
export function spring(c, t){ const { vy, T } = arc(c, t); leap(c, (t.x - c.x) / T, (t.z - c.z) / T, vy); c.guide = { ...t, t: T }; c.top = false; }
function flight(c, w, dt){ const g = c.guide; g.t -= dt; c.vy -= CAT.G * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.air += dt; c.buf = 0; c.heading = turn(c.heading, Math.atan2(c.vx, c.vz), Math.min(1, dt * 12)); if (g.t > 0) return; c.x = g.x; c.z = g.z; c.y = g.y; c.guide = null; const f = w.floor(c.x, c.z, c.y); if (f < c.y - .5) return; c.y = f; c.land = clamp(-c.vy / 16, 0, 1); c.vy = 0; c.mode = 'run'; c.air = 0; w.push(c); }
function leap(c, vx, vz, vy = CAT.JUMP, cool = .28){ c.vx = vx; c.vz = vz; c.vy = vy; c.mode = 'air'; c.buf = 0; c.air = 1; c.cool = cool; c.jumps++; c.on = null; c.guide = null; }
function sub(c, w, i, dt){
  c.buf -= dt; c.cool -= dt; c.land = Math.max(0, c.land - dt * 4); const wish = Math.min(1, Math.hypot(i.x, i.z)), fast = (i.run ? CAT.RUN : CAT.WALK) * (c.boost ?? 1);
  if (c.mode === 'wall') return onWall(c, w, i, dt, wish); if (c.mode === 'pole') return onPole(c, w, i, dt, wish); if (c.mode === 'rail') return onRail(c, w, i, dt, wish);
  if (c.guide && c.mode === 'air') return flight(c, w, dt);
  const ground = c.mode === 'run'; if (ground) stride(c, i, wish, fast, dt); else { const acc = Math.min(1, dt * (wish ? 3.2 : .4)); c.vx += (i.x * fast - c.vx) * acc; c.vz += (i.z * fast - c.vz) * acc; } const sp = Math.hypot(c.vx, c.vz); if (sp > .4) c.heading = turn(c.heading, Math.atan2(c.vx, c.vz), Math.min(1, dt * (ground ? 11 : 5)));
  if (c.buf > 0 && (ground || c.air < .1)){ c.vy = CAT.JUMP; c.mode = 'air'; c.buf = 0; c.air = 1; c.jumps++; }
  const ox = c.x, oz = c.z, oy = c.y; c.x += c.vx * dt; c.z += c.vz * dt; const hit = w.push(c);
  if (hit){ const into = c.vx * hit.nx + c.vz * hit.nz; if (into < 0){ c.vx -= hit.nx * into; c.vz -= hit.nz * into; } }
  if (c.mode === 'run'){
    if (c.cool <= 0 && sp > .5) for (const r of w.at(w.rails, c.x, c.z)){ const q = near(r, c.x, c.z); if (q.d < .3 && Math.abs(q.y - c.y) < .34 && Math.abs(c.vx * r.dx + c.vz * r.dz) > sp * .7 && (q.s > .02 && q.s < r.len - .02)) return hold(c, r, q.s); }
    const f = w.floor(c.x, c.z, c.y); if (f > c.y - .36){ c.y = f; c.vy = 0; c.air = 0; } else { c.mode = 'air'; c.air = 0; c.vy = 0; } return;
  }
  c.air += dt; c.vy -= CAT.G * (c.vy > 3 && !i.jump ? 2 : 1) * dt; if (c.vy < -45) c.vy = -45; c.y += c.vy * dt;
  if (c.vy > 0){ const top = w.ceil(c.x, c.z, oy); if (c.y + H > top){ c.y = top - H; c.vy = 0; } }
  if (c.cool <= 0){
    if (hit && !hit.rim && -(i.x * hit.nx + i.z * hit.nz) > .3 * (wish || 1)){ const g = w.wall(c.x, c.z, c.y + .25, R + .3); if (g){ c.mode = 'wall'; c.nx = g.nx; c.nz = g.nz; c.vx = c.vz = c.vy = 0; return; } }
    for (const p of w.at(w.poles, c.x, c.z)){ const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < p.r + .5 && c.y > p.y0 - .2 && c.y < p.y1 - .2 && (i.x * dx + i.z * dz > .2 * d * wish && wish || d < p.r + .3)){ c.mode = 'pole'; c.on = p; c.a = Math.atan2(-dz, -dx); c.vx = c.vz = c.vy = 0; return; } }
    if (c.vy <= 0) for (const r of w.at(w.rails, c.x, c.z)){ const q = near(r, c.x, c.z); if (q.d < .42 && oy >= q.y - .12 && c.y <= q.y + .08) return hold(c, r, q.s); }
  }
  const f = w.floor(c.x, c.z, Math.max(c.y, oy - STEP)); if (c.vy <= 0 && c.y <= f){ c.land = clamp(-c.vy / 16, 0, 1); c.y = f; c.vy = 0; c.mode = 'run'; c.air = 0; }
}
const near = (r, x, z) => { const s = clamp((x - r.a[0]) * r.dx + (z - r.a[2]) * r.dz, 0, r.len), y = r.a[1] + (r.b[1] - r.a[1]) * s / r.len; return { s, y, d: Math.hypot(r.a[0] + r.dx * s - x, r.a[2] + r.dz * s - z) }; };
function hold(c, r, s){ c.v = c.vx * r.dx + c.vz * r.dz; c.mode = 'rail'; c.on = r; c.s = s; c.side = 0; c.land = clamp(-c.vy / 16, 0, 1); c.vy = c.vx = c.vz = 0; c.air = 0; place(c, r); }
const place = (c, r) => { c.x = r.a[0] + r.dx * c.s; c.z = r.a[2] + r.dz * c.s; c.y = r.a[1] + (r.b[1] - r.a[1]) * c.s / r.len; };

function onRail(c, w, i, dt, wish){
  const r = c.on, along = i.x * r.dx + i.z * r.dz, over = -i.x * r.dz + i.z * r.dx; c.v += (along * (i.run ? 6.5 : 2.8) - c.v) * Math.min(1, dt * 8); c.s += c.v * dt; if (Math.abs(c.v) > .2) c.heading = turn(c.heading, Math.atan2(r.dx * Math.sign(c.v), r.dz * Math.sign(c.v)), Math.min(1, dt * 12));
  if (c.buf > 0) return leap(c, i.x * (i.run ? 8 : 4.5), i.z * (i.run ? 8 : 4.5));
  c.side = Math.abs(over) > .75 && Math.abs(along) < .5 ? c.side + dt : 0; if (c.side > .4){ const k = Math.sign(over); c.x += -r.dz * k * .45; c.z += r.dx * k * .45; return leap(c, -r.dz * k * 2, r.dx * k * 2, 1.5); }
  if (c.s <= 0 || c.s >= r.len){ const end = c.s <= 0 ? -1 : 1; c.s = clamp(c.s, 0, r.len); place(c, r); if (r.pole && end < 0){ c.mode = 'pole'; c.on = r.pole; c.y = r.pole.y1; c.top = true; c.a = c.heading; return; } if (r.dead){ c.v = 0; return; }
    c.x += r.dx * end * .12; c.z += r.dz * end * .12; c.vx = r.dx * c.v; c.vz = r.dz * c.v; c.cool = .3; c.on = null; const f = w.floor(c.x, c.z, c.y); c.mode = f > c.y - .4 ? 'run' : 'air'; if (c.mode === 'run') c.y = f; return; }
  place(c, r);
}
function onPole(c, w, i, dt, wish){
  const p = c.on;
  if (c.buf > 0){ const k = wish > .2 ? 1 / wish : 0, ax = k ? i.x * k : Math.cos(c.a), az = k ? i.z * k : Math.sin(c.a), v = i.run ? 8 : 5; c.x = p.x + ax * (p.r + R); c.z = p.z + az * (p.r + R); c.top = false; c.heading = Math.atan2(ax, az); return leap(c, ax * v, az * v, CAT.JUMP, .35); }
  if (c.top){      // sitting on the very top
    c.x = p.x; c.z = p.z; c.y = p.y1; if (wish > .3) c.heading = turn(c.heading, Math.atan2(i.x, i.z), Math.min(1, dt * 9)); if (p.rail && wish > .3 && i.x * p.rail.dx + i.z * p.rail.dz > .6 * wish){ c.top = false; c.vx = c.vz = c.vy = 0; hold(c, p.rail, .1); } else if (i.up < -.6 && !(p.rail && i.x * p.rail.dx + i.z * p.rail.dz > 0)){ c.side += dt; if (c.side > .25){ c.top = false; c.side = 0; c.y = p.y1 - .2; } } else c.side = 0; return; }
  c.y += i.up * CAT.CLIMB * (i.run ? 1.6 : 1) * dt; c.a += i.side * 2.6 * dt; c.climb = i.up; if (c.y >= p.y1 - .08){ c.top = true; c.y = p.y1; c.side = 0; return; }
  c.x = p.x + Math.cos(c.a) * (p.r + R * .55); c.z = p.z + Math.sin(c.a) * (p.r + R * .55); c.nx = Math.cos(c.a); c.nz = Math.sin(c.a); c.heading = Math.atan2(-c.nx, -c.nz); const f = w.floor(c.x, c.z, c.y); if (c.y <= f && i.up <= 0){ c.y = f; c.mode = 'run'; c.on = null; c.cool = .3; }
}
function onWall(c, w, i, dt, wish){
  if (c.buf > 0){ const away = wish > .2 && i.x * c.nx + i.z * c.nz > -.2; return leap(c, c.nx * 5 + (away ? i.x * 5 : 0), c.nz * 5 + (away ? i.z * 5 : 0), CAT.JUMP); }
  const up = -(i.x * c.nx + i.z * c.nz), tx = -c.nz, tz = c.nx, side = i.x * tx + i.z * tz, along = Math.abs(side) < Math.abs(up) * .6 ? 0 : side, v = CAT.CLIMB * (i.run ? 1.7 : 1); c.climb = Math.abs(up) > .15 ? up : along; let dy = (Math.abs(up) > .15 ? up : 0) * v * dt; c.slant = Math.atan2(along, up || 1e-3) * (wish > .2 ? 1 : 0);
  if (dy > 0 && c.y + dy + H > w.ceil(c.x, c.z, c.y)) dy = 0; c.y += dy; c.x += tx * along * v * dt; c.z += tz * along * v * dt; c.heading = Math.atan2(-c.nx, -c.nz);
  const g = w.wall(c.x, c.z, c.y + .25, R + .55);
  if (!g){ const x = c.x - c.nx * (R + .16), z = c.z - c.nz * (R + .16), f = w.floor(x, z, c.y + .55); if (f > c.y - .5 && w.ceil(x, z, f) > f + H){ c.x = x; c.z = z; c.y = f; c.mode = 'run'; c.vx = -c.nx * 2; c.vz = -c.nz * 2; c.cool = .15; c.land = .25; return; } c.mode = 'air'; c.vy = 0; c.cool = .1; return; }
  if (along && g.nx * c.nx + g.nz * c.nz < .8){ c.x -= tx * along * v * dt; c.z -= tz * along * v * dt; return; }      // stop at a corner: going round it would turn up into sideways
  c.nx = g.nx; c.nz = g.nz; c.x = g.qx + g.nx * R; c.z = g.qz + g.nz * R; const f = w.floor(c.x, c.z, c.y); if (c.y <= f){ c.y = f; if (up < 0){ c.mode = 'run'; c.cool = .2; } }
}

// ---- a man on foot: heavier than the cat, does not climb, steps over kerbs and low walls
export const MAN = { WALK: 3, RUN: 7.5, JUMP: 5.6, G: 18, H: 1.75 };
export const makeMan = (x, y, z, heading = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, mode: 'run', heading, air: 0, buf: 0, land: 0, jumps: 0 });
export function stepMan(c, w, i, dt){ const n = Math.max(1, Math.ceil(dt / .0125)); if (i.tap) c.buf = .14; for (let k = 0; k < n; k++) man(c, w, i, dt / n); return c; }
function man(c, w, i, dt){
  c.buf -= dt; c.land = Math.max(0, c.land - dt * 4); const v = i.run ? MAN.RUN : MAN.WALK, ground = c.mode === 'run', k = Math.min(1, dt * (ground ? 9 : 1.5)); c.vx += (i.x * v - c.vx) * k; c.vz += (i.z * v - c.vz) * k; if (c.buf > 0 && ground){ c.vy = MAN.JUMP; c.mode = 'air'; c.buf = 0; c.air = 0; c.jumps++; }
  const oy = c.y; c.x += c.vx * dt; c.z += c.vz * dt; const hit = w.push(c, MAN.H); if (hit){ const into = c.vx * hit.nx + c.vz * hit.nz; if (into < 0){ c.vx -= hit.nx * into; c.vz -= hit.nz * into; } }
  if (c.mode === 'run'){ const f = w.floor(c.x, c.z, c.y + .2); if (f > c.y - .5){ c.y = f; c.vy = 0; } else { c.mode = 'air'; c.air = 0; c.vy = 0; } return; }
  c.air += dt; c.vy = Math.max(-45, c.vy - MAN.G * dt); c.y += c.vy * dt; if (c.vy > 0){ const top = w.ceil(c.x, c.z, oy + 1.2); if (c.y + MAN.H > top){ c.y = top - MAN.H; c.vy = 0; } } const f = w.floor(c.x, c.z, Math.max(c.y, oy - STEP)); if (c.vy <= 0 && c.y <= f){ c.land = clamp(-c.vy / 14, 0, 1); c.y = f; c.vy = 0; c.mode = 'run'; }
}

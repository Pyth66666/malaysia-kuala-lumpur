// The dead who walk: how they find a way, what they see and hear, how they bite and fall. Nothing here draws (game/crowd.js does), so it
// can be tested without a screen. They are blind to little and slow in thought: a sound calls them, a wall does not stop them.
const { sin, cos, PI, abs, max, min, hypot, atan2, random, floor, exp } = Math, wrap = a => atan2(sin(a), cos(a));
const HALF = 62, SIDE = HALF * 2 + 1, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

// how far every square metre round a place is from it on foot, worked out a little in every frame
export class Flow {
  constructor(w){ this.w = w; this.known = new Map(); this.now = null; this.job = null; this.want = null; }
  // height of the ground in this cell, or NaN where one cannot stand
  cell(i, j){ const k = i * 65536 + j; let v = this.known.get(k); if (v !== undefined) return v; if (this.w.clutter?.has(k)) v = NaN; else { const w = this.w, x = i + .5, z = j + .5, g = w.ground(x, z), f = w.floor(x, z, g + .4); v = w.solid(x, f + .55, z) || w.solid(x, f + 1.3, z) ? NaN : f; } if (this.known.size > 90000) this.known.clear(); this.known.set(k, v); return v; }
  // forget a place where something was built or fell
  forget(x, z, r){ for (let i = floor(x - r); i <= x + r; i++) for (let j = floor(z - r); j <= z + r; j++) this.known.delete(i * 65536 + j); }
  *spread(x, z){ const ci = floor(x), cj = floor(z), d = new Int16Array(SIDE * SIDE).fill(-1), q = new Int32Array(SIDE * SIDE); let a = 0, b = 0; const put = (i, j, v) => { const k = (j - cj + HALF) * SIDE + i - ci + HALF; if (d[k] < 0){ d[k] = v; q[b++] = k; } };
    for (let r = 0; r < 9 && !b; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (max(abs(i), abs(j)) === r && !b && !isNaN(this.cell(ci + i, cj + j))) put(ci + i, cj + j, 0);
    let n = 0; while (a < b){ const k = q[a++], i = k % SIDE - HALF + ci, j = floor(k / SIDE) - HALF + cj, h = this.cell(i, j); for (const [u, v] of N4){ const I = i + u, J = j + v; if (abs(I - ci) > HALF || abs(J - cj) > HALF || d[(J - cj + HALF) * SIDE + I - ci + HALF] >= 0) continue; const e = this.cell(I, J); if (!isNaN(e) && abs(e - h) < .55) put(I, J, d[k] + 1); } if (++n % 60 === 0) yield; } this.now = { ci, cj, d, q, n: b, x, z }; }
  update(x, z, ms = 1.5){ if (!this.job && (!this.now || hypot(x - this.now.x, z - this.now.z) > 1.4)) this.job = this.spread(x, z); if (!this.job) return; const t = performance.now(); do { if (this.job.next().done){ this.job = null; return; } } while (performance.now() - t < ms); }
  at(x, z){ const F = this.now; if (!F) return -1; const i = floor(x) - F.ci, j = floor(z) - F.cj; return abs(i) > HALF || abs(j) > HALF ? -1 : F.d[(j + HALF) * SIDE + i + HALF]; }
  // the next step from here, as a point two or three cells ahead
  next(x, z){ const F = this.now; if (!F) return null; let i = floor(x), j = floor(z), d = this.at(x, z); if (d < 0){ let b = null; for (const [u, v] of N8){ const e = this.at(x + u, z + v); if (e >= 0 && (!b || e < b[2])) b = [i + u + .5, j + v + .5, e]; } return b; } for (let s = 0; s < 3 && d > 0; s++){ let b = null; for (const [u, v] of N8){ const e = this.at(i + u + .5, j + v + .5); if (e < 0 || e >= d || u && v && (this.at(i + u + .5, j + .5) < 0 || this.at(i + .5, j + v + .5) < 0)) continue; if (!b || e < b[2]) b = [i + u, j + v, e]; } if (!b) break; [i, j, d] = b; } return [i + .5, j + .5, d]; }
  // somewhere between lo and hi steps away; ok(x, z) may refuse
  pick(lo, hi, ok){ const F = this.now; if (!F || !F.n) return null; for (let t = 0; t < 60; t++){ const k = F.q[random() * F.n | 0], d = F.d[k]; if (d < lo || d > hi) continue; const x = k % SIDE - HALF + F.ci + .5, z = floor(k / SIDE) - HALF + F.cj + .5; if (!ok || ok(x, z)) return [x, z]; } return null; }
}

// slow ones, runners, and big ones
export const KIND = { walk: { hp: 3, v: 2.3, bite: 10, size: 1 }, run: { hp: 2, v: 5.3, bite: 8, size: .97 }, big: { hp: 34, v: 2.7, bite: 26, size: 1.42 } };
export class Horde {
  // o: { w, crowd, max, play(name, p, more), bite(n, z), onKill(z, head) }
  constructor(o){ Object.assign(this, o); this.list = []; this.me = new Flow(o.w); this.other = new Flow(o.w); this.post = null; this.lure = null; this.t = 0; this.kills = 0; this.cry = 0; this.moan = 1; this.queue = []; this.calm = false; this.slow = 1; this.sight = 1; this.keep = 1; this.n = 0; }
  get alive(){ let n = 0; for (const z of this.list) if (z.state !== 'dead') n++; return n; }
  get chasing(){ let n = 0; for (const z of this.list) if (z.state === 'chase') n++; return n; }
  // post: goes for the place that is being defended
  add(kind, x, z, o = {}){ const K = KIND[kind], y = this.w.floor(x, z, this.w.ground(x, z) + .4), q = { who: random() * 8 | 0, seed: random(), x, z, fix: y, yaw: random() * 6.28, speed: 0, sick: 1, size: K.size * (.96 + random() * .08), kind, hp: K.hp, v: K.v * (.86 + random() * .3), state: 'idle', mem: 0, bite: 0, stun: 0, see: random() * .4, turn: random() * 6.28, rest: random() * 4, fall: 0, ...o }; if (q.lying) q.fall = 1; this.list.push(q); this.crowd.stand.push(q); return q; }
  drop(f){ const gone = new Set(this.list.filter(f)); this.list = this.list.filter(z => !gone.has(z)); this.crowd.stand = this.crowd.stand.filter(z => !gone.has(z)); }
  clear(f = () => true){ this.queue.length = 0; this.drop(f); }
  // n of them come from out of sight, one after another
  wave(kinds, lo, hi, o = {}){ kinds.forEach((k, i) => this.queue.push({ k, lo, hi, o, t: i * (o.gap ?? .45) })); }
  hidden(x, z){ const c = this.cam, b = this.body; if (!c || !b) return true; const d = hypot(x - b.x, z - b.z); if (d < 14) return false; const f = c.dir; if ((x - c.x) * f.x + (z - c.z) * f.z < 0 && d > 18) return true; return d > 75 || !this.clear2(c.x, c.y, c.z, x, this.w.ground(x, z) + 1.5, z); }
  clear2(ax, ay, az, bx, by, bz){ const l = hypot(bx - ax, by - ay, bz - az), n = Math.ceil(l / 1.2); for (let i = 1; i < n; i++){ const u = i / n; if (this.w.solid(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u)) return false; } return true; }
  // a sound: all who hear it come. lure: they go there and stay, whatever they were doing
  hear(x, z, r, lure = 0){ let n = 0; if (lure) this.lure = { x, z, t: lure }; for (const q of this.list){ if (q.state === 'dead' || hypot(q.x - x, q.z - z) > r) continue; n++; if (lure){ q.state = 'lure'; continue; } this.wake(q, (7 + random() * 4) * this.keep); } return n; }
  wake(q, mem = 8){ if (q.state === 'dead') return; q.mem = max(q.mem, mem); if (q.state === 'chase' || q.state === 'lure' && this.lure) return; q.state = 'chase'; q.lying = false; if (this.cry <= 0){ this.cry = q.kind === 'walk' ? 1.6 : .8; this.play?.('z2', q, { vol: q.kind === 'walk' ? .7 : 1.1, rate: q.kind === 'big' ? .62 : .9 + random() * .3 }); } }
  // the first ones on a line: [{ z, d, head }], nearest first
  ray(ox, oy, oz, dx, dy, dz, far, from = 0){ const out = []; for (const z of this.list){ if (z.state === 'dead' || z.fall > .6) continue; const S = z.size, X = z.x - ox, Z = z.z - oz, h = hypot(dx, dz) || 1e-6, t = (X * dx + Z * dz) / (h * h); if (t < from || t > far) continue; const hx = ox + dx * t, hz = oz + dz * t, y = oy + dy * t - z.fix, a = .19 + .22 * (z.reach ?? 0), n = .72 * S * sin(a), off = hypot(hx - z.x, hz - z.z); if (hypot(hx - z.x - sin(z.yaw) * n, hz - z.z - cos(z.yaw) * n) < .2 * S + .05 && abs(y - (.95 + .72 * cos(a)) * S) < .2 * S) out.push({ z, d: t, head: true }); else if (off < .36 * S && y > .05 && y < 1.55 * S) out.push({ z, d: t, head: false }); } return out.sort((a, b) => a.d - b.d); }
  hurt(z, n, dx = 0, dz = 0, head = false, push = .22){ if (z.state === 'dead') return false; z.hp -= n; z.struck = 1; z.stun = z.kind === 'big' ? .06 : .28; if (z.kind !== 'big'){ z.x += dx * push; z.z += dz * push; } if (z.hp > 0){ this.wake(z, 10); return false; } z.state = 'dead'; z.dead = 0; z.face = random() < .3; z.speed = 0; this.kills++; this.onKill?.(z, head); return true; }
  blast(x, z, r, n){ let k = 0; for (const q of this.list){ const d = hypot(q.x - x, q.z - z); if (q.state === 'dead' || d > r) continue; if (this.hurt(q, n * (1 - d / r * .6), (q.x - x) / (d || 1), (q.z - z) / (d || 1), false, 1.2)) k++; } return k; }
  nearest(x, z, r, f){ let b = null; for (const q of this.list){ if (q.state === 'dead' || q.fall > .6 || f && !f(q)) continue; const d = hypot(q.x - x, q.z - z); if (d < r){ r = d; b = q; } } return b; }
  // b: the player { x, y, z }; quiet: 0 a crouching cat .. 1 a running man; cam: { x, y, z, dir }
  update(dt, b, quiet, cam){
    this.t += dt; this.body = b; this.cam = cam; this.cry -= dt; if (!dt) return; const w = this.w, P = this.post; this.me.update(b.x, b.z); if (this.lure){ this.other.update(this.lure.x, this.lure.z, 1); if ((this.lure.t -= dt) <= 0) this.lure = null; } else if (P) this.other.update(P.x, P.z, 1);
    for (let i = this.queue.length - 1; i >= 0; i--){ const q = this.queue[i]; if ((q.t -= dt) > 0 || this.alive >= this.max) continue; const F = q.o.post && this.other.now ? this.other : this.me, at = F.pick(q.lo, q.hi, (x, z) => this.hidden(x, z)) ?? (q.t < -6 ? F.pick(q.lo, q.hi + 12, (x, z) => hypot(x - b.x, z - b.z) > 24) : null); if (!at) continue; this.queue.splice(i, 1); const z = this.add(q.k, at[0], at[1], { post: !!q.o.post }); if (q.o.angry !== false){ z.mem = 60; z.state = 'chase'; } }
    if ((this.moan -= dt) < 0){ this.moan = 1.4 + random() * 2.6; const q = this.nearest(b.x, b.z, 45, z => random() < .6); if (q) this.play?.('z1', q, { vol: .75, rate: q.kind === 'big' ? .6 : .8 + random() * .4 }); }
    let old = null; for (const z of this.list){
      z.struck = max(0, (z.struck ?? 0) - dt * 5); if (z.state === 'dead'){ z.dead += dt; z.fall = min(1, z.fall + dt * 2.4); if (z.dead > 7) z.fix -= dt * .25; if (z.dead > 9.5) old = z; continue; }
      const dx = b.x - z.x, dz = b.z - z.z, d = hypot(dx, dz), dy = b.y - z.fix, K = KIND[z.kind]; if (z.state === 'idle' && z.lying){ if (d < 3.4 && !this.calm) this.wake(z, 9); continue; } if (z.fall > 0){ z.fall = max(0, z.fall - dt * .9); continue; }
      // eyes: well in front, badly to the side, never through a wall
      if ((z.see -= dt) < 0 && !this.calm){ z.see = .3 + random() * .2; const front = cos(wrap(atan2(dx, dz) - z.yaw)), far = (front > .35 ? 17 : 4.5) * (.45 + .55 * quiet) * this.sight; if (d < far && dy < 5 && this.clear2(z.x, z.fix + 1.5, z.z, b.x, b.y + .4, b.z)) this.wake(z, 6); else if (z.state === 'chase' && !z.post && d > 60) z.mem = min(z.mem, 1); }
      let gx = null, gz = null, v = 0; if (z.state === 'lure'){ if (!this.lure){ z.state = 'chase'; z.mem = 3; } else { const L = hypot(this.lure.x - z.x, this.lure.z - z.z); if (L > 1.6){ const q = this.other.next(z.x, z.z); [gx, gz] = L < 5 || !q ? [this.lure.x, this.lure.z] : q; v = z.v; } } }
      if (z.state === 'chase'){ z.mem -= dt; const post = z.post && P && d > 9, T = post ? P : b, D = post ? hypot(P.x - z.x, P.z - z.z) : d; if (z.mem <= 0 && !z.post && this.calm !== true){ z.state = 'idle'; z.rest = 1; } const q = D < 3.2 ? null : (post ? this.other : this.me).next(z.x, z.z); [gx, gz] = q ?? [T.x, T.z]; v = z.v * this.slow; if (D < (post ? 1.5 : .95 * z.size)) v = 0;
        z.reach = min(1, max(0, (z.reach ?? 0) + (D < 2.4 ? dt * 5 : -dt * 3))); const reach = 1.25 * z.size + .1; if (z.bite > 0){ z.bite -= dt; if (z.bite <= .75 && !z.done){ z.done = true; if (post){ if (D < reach + .9) this.bitePost?.(K.bite); } else if (D < reach + .35 && abs(dy) < 1.6) this.bite?.(K.bite, z); } } else if (D < reach + (post ? .8 : 0) && (post || abs(dy) < 1.5)){ z.bite = 1.15; z.done = false; } }
      else if (z.state === 'idle'){ z.reach = max(0, (z.reach ?? 0) - dt * 2); if ((z.rest -= dt) < 0){ z.go = !z.go; z.rest = z.go ? 2 + random() * 4 : 1.5 + random() * 5; z.turn = z.home ? atan2(z.home[0] - z.x, z.home[1] - z.z) + (random() - .5) * 2.4 : random() * 6.28; } if (z.go){ gx = z.x + sin(z.turn) * 4; gz = z.z + cos(z.turn) * 4; v = .65; } }
      if (z.stun > 0){ z.stun -= dt; v *= .12; } z.speed = v; if (gx === null || v < .01) { if (z.state === 'chase' && d > .2) z.yaw += wrap(atan2(dx, dz) - z.yaw) * min(1, dt * 5); continue; }
      if ((z.dodge ?? 0) > 0) z.dodge -= dt; const px = z.x, pz = z.z, to = atan2(gx - z.x, gz - z.z) + (z.dodge > 0 ? z.side : 0); z.yaw += wrap(to - z.yaw) * (1 - exp(-dt * (z.state === 'idle' ? 1.6 : 5.5))); const go = v * max(.25, cos(wrap(to - z.yaw))) * dt, sway = sin(this.t * 2.1 + z.seed * 40) * .16; z.x += sin(z.yaw + sway) * go; z.z += cos(z.yaw + sway) * go;
      for (const o of this.list){ if (o === z || o.state === 'dead') continue; const ex = z.x - o.x, ez = z.z - o.z, e = ex * ex + ez * ez, r = .62 * max(z.size, o.size); if (e < r * r && e > 1e-6){ const l = Math.sqrt(e), m = (r - l) * .5; z.x += ex / l * m; z.z += ez / l * m; } }
      const c = this.c ??= { x: 0, y: 0, z: 0 }; c.x = z.x; c.y = z.fix; c.z = z.z; const hit = w.push(c, 1.7); if (hit && z.state === 'idle') z.turn += PI * .6; z.x = c.x; z.z = c.z;
      // walking against something small without getting on: step round it, the other side next time
      if (hit && z.state !== 'idle' && hypot(z.x - px, z.z - pz) < go * .35){ if ((z.held = (z.held ?? 0) + dt) > .5){ z.held = 0; z.dodge = .7; z.side = (z.side ?? (z.seed < .5 ? 1 : -1)) > 0 ? -1.4 : 1.4; } } else z.held = max(0, (z.held ?? 0) - dt); const f = w.floor(z.x, z.z, z.fix + .3); z.fix = f > z.fix ? f : max(f, z.fix - dt * 6); }
    if (old) this.drop(z => z.state === 'dead' && z.dead > 9.5); }
}

// The body of the visitor on foot: walls stop it and it slides along them, it climbs steps and ramps, walks on bridges and roofs, falls off edges,
// swims in rivers and lakes and pulls itself out at the bank. What is solid comes from game/solid.js. Also finds a fair place to stand for a teleport.
import { Solid, STEP } from './solid.js';
const { floor, min, max, hypot, sin, cos, sign, PI } = Math, R = .36, JUMP = 7.5, KNEE = .62;
const THING = { burger: .85, satay: .85, balang: .85, goreng: .85, meja: .42, motor: .4, buah: .75, baju: .6, kain: .75, peti: .42, pekebun: .6, pisang: .2, tiang: .09, tangki: .6, pasu: .4, aboard: .3, bangkupanjang: .55, gas: .25 };      // street life: how thick each thing is; canopies and stools are not in the way

export function makeWalker({ kl, cam, eye, gravity, groundAt, buildings, water, rings, structure, roads, zones, toast, deck }){
  const S = new Solid({ groundAt, buildings, water: water?.at }); if (water){ S.walls(water.walls); S.flats(water.floors); }
  if (structure) for (let i = 0; i < structure.length; i += 18){      // the concrete of raised roads comes in flat four-cornered pieces: upright ones are walls
    const a = [structure[i], structure[i + 2]], b = [structure[i + 3], structure[i + 5]], c = [structure[i + 6], structure[i + 8]], ys = [structure[i + 1], structure[i + 4], structure[i + 7], structure[i + 16]], y0 = min(...ys), y1 = max(...ys), L1 = hypot(a[0] - b[0], a[1] - b[1]), L2 = hypot(b[0] - c[0], b[1] - c[1]);
    if (L1 < .01 || L2 < .01){ const [p, q] = L1 > L2 ? [a, b] : [b, c]; S.wall(...p, ...q, y0, y1); } else if (y1 - groundAt(...a) > 1.5) S.flats(structure.subarray(i, i + 18)); }
  if (roads) for (let i = 0; i < roads.length; i += 9) if (max(roads[i + 1], roads[i + 4], roads[i + 7]) > .32){ const v = [0, 3, 6].map(k => [roads[i + k], roads[i + k + 1] + groundAt(roads[i + k], roads[i + k + 2]), roads[i + k + 2]]); S.flat(...v[0], ...v[1], ...v[2]); }
  // round things: trunks, posts, what stands on the pavements, vehicles
  let trees = null, T = null; S.round.push((x, z, out) => { const F = kl.foliage; if (F?.trees && F.trees !== trees){ trees = F.trees; T = new Map(); for (let i = 0; i < trees.length; i += 5){ if (trees[i + 3] === 4) continue; const k = floor(trees[i] / 8) * 65536 + floor(trees[i + 2] / 8), l = T.get(k); l ? l.push(i) : T.set(k, [i]); } }
    if (T) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const i of T.get((floor(x / 8) + a) * 65536 + floor(z / 8) + b) ?? []) out.push([trees[i], trees[i + 2], (trees[i + 3] === 1 ? .15 : .26) * max(.6, min(1.3, trees[i + 4])), trees[i + 1] - 1, trees[i + 1] + 5]); });
  const posts = new Map(), post = (x, z, y, r) => { const k = floor(x / 16) * 65536 + floor(z / 16), l = posts.get(k); l ? l.push([x, z, r, y - 1, y + 6]) : posts.set(k, [[x, z, r, y - 1, y + 6]]); }; let poles = false;
  const lamp = kl.lamps?.poleInst; if (lamp){ const a = lamp.instanceMatrix.array; for (let i = 0; i < lamp.instanceMatrix.count; i++) post(a[i * 16 + 12], a[i * 16 + 14], a[i * 16 + 13], .12); }
  S.round.push((x, z, out) => { const P = window.__life?.poles?.list; if (P && !poles){ poles = true; for (const p of P) post(p.x, p.z, p.y, .16); } for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) out.push(...posts.get((floor(x / 16) + a) * 65536 + floor(z / 16) + b) ?? []); });
  S.round.push((x, z, out) => { const L = window.__life?.life?.cells; if (!L) return; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of L.get((floor(x / 40) + a) * 65536 + floor(z / 40) + b) ?? []){ if (Math.abs(q.x - x) > 4 || Math.abs(q.z - z) > 4) continue; if (q.kind === 'kereta') for (const d of [-1.35, 0, 1.35]) out.push([q.x + sin(q.a) * d, q.z + cos(q.a) * d, .85, q.y, q.y + 1.5]); else if (THING[q.kind]) out.push([q.x, q.z, THING[q.kind], q.y, q.y + 1.1]); } });
  S.round.push((x, z, out) => { for (const c of kl.traffic?.list ?? []){ if (c.ridden || c.hide || Math.abs(c.x - x) > 9 || Math.abs(c.z - z) > 9) continue; const M = c.M, n = max(1, Math.round(M.len / M.wid)), s = (M.len - M.wid) / 2; for (let i = 0; i < n; i++){ const d = n < 2 ? 0 : -s + 2 * s * i / (n - 1); out.push([c.x + c.fx * d, c.z + c.fz * d, M.wid / 2, c.y, c.y + M.high]); } } });

  const me = { S, vy: 0, ground: true, swim: false, climb: null, lag: 0, last: 0, told: false, t: 0 }, p = { x: 0, z: 0 }, feetNow = () => { if (Math.abs(cam.position.y - me.last) > .002) me.lag = 0; return cam.position.y - eye - me.lag; };
  me.jump = () => { if (me.swim) return out(); if (me.ground && !me.climb){ me.vy = JUMP; me.ground = false; } };
  // from the water onto the bank: the nearest dry spot, those ahead first
  let face = 0; function out(){ let best = null; const x = cam.position.x, z = cam.position.z, w = S.water(x, z); if (!w) return; for (let i = 0; i < 16; i++) for (const d of [1, 1.7, 2.5, 3.3]){ const a = face + (i & 1 ? -1 : 1) * (i + 1 >> 1) * PI / 8, X = x - sin(a) * d, Z = z - cos(a) * d; if (S.water(X, Z)) continue; const y = S.floor(X, Z, w.y + 4.4); if (y > w.y + 6) continue; const q = { x: X, z: Z }; S.push(q, y, R); if (S.water(q.x, q.z)) continue; const c = d + Math.abs(i + 1 >> 1) * .35; if (!best || c < best.c) best = { c, x: q.x, z: q.z, y }; }
    if (best) me.climb = { t: 0, a: { x, y: cam.position.y, z }, b: { x: best.x, y: best.y + eye, z: best.z } }; else toast('Swim closer to the bank to climb out'); }
  me.place = (x, z, y) => { cam.position.set(x, (y ?? S.floor(x, z, groundAt(x, z) + .6)) + eye, z); me.vy = 0; me.ground = true; me.swim = false; me.climb = null; me.lag = 0; me.last = cam.position.y; };
  me.drop = () => { me.vy = 0; me.ground = false; me.climb = null; me.lag = 0; };
  // dx, dz: where the legs want to go this frame
  me.step = (dt, dx, dz, yaw, fast) => {
    face = yaw; me.t += dt; const P = cam.position;
    if (me.climb){ const c = me.climb; c.t += dt / .85; const t = min(1, c.t), up = min(1, t * 1.7), on = max(0, (t - .35) / .65), e = v => v * v * (3 - 2 * v); P.set(c.a.x + (c.b.x - c.a.x) * e(on), c.a.y + (c.b.y + .35 * sin(PI * t) - c.a.y) * e(up), c.a.z + (c.b.z - c.a.z) * e(on)); if (t >= 1){ me.place(c.b.x, c.b.z, c.b.y - eye); } me.last = P.y; return; }
    let feet = feetNow(); const len = hypot(dx, dz), k = me.swim ? (fast ? .36 : .5) : 1, n = max(1, Math.ceil(len * k / .2)); p.x = P.x; p.z = P.z;
    const body = me.swim ? feet + .5 : feet;
    for (let i = 0; i < n && len > 0; i++){ const x = p.x, z = p.z; p.x += dx * k / n; p.z += dz * k / n; const hits = S.push(p, body, R); if (deck?.(x, z, p.x, p.z, P.y) || hits > 3 && S.push({ ...p }, body, R * .7) > 3 && !(S.push({ x, z }, body, R * .7) > 3)){ p.x = x; p.z = z; break; } if (!me.swim && me.ground){ const f = S.floor(p.x, p.z, feet); if (f > feet) { me.lag -= f - feet; feet = f; } } }
    if (!len){ const q = { x: p.x, z: p.z }; if (S.push(q, body, R) && hypot(q.x - p.x, q.z - p.z) < .6){ p.x = q.x; p.z = q.z; } }      // a car or a door pushes one aside
    P.x = p.x; P.z = p.z; const over = deck && kl.onDeck?.(P.x, P.z, P.y), w = over ? null : S.water(P.x, P.z), f = over ? over.y : S.floor(P.x, P.z, feet);
    if (w && f < w.y - .4 && feet < w.y - 1.05){
      if (!me.swim){ me.swim = true; me.vy *= .2; if (!me.told){ me.told = true; toast('Swimming. Press jump at the bank to climb out', 4200); } } me.ground = false; me.vy = 0; me.lag = 0;
      const want = w.y + .3 + .05 * sin(me.t * 2.1); P.y += (want - P.y) * min(1, dt * 4.5); me.last = P.y; return; }
    if (me.swim){ me.swim = false; me.ground = f > feet - KNEE; }
    if (me.ground && feet - f < KNEE && feet - f > -STEP - .01){ me.lag += feet - f; feet = f; me.vy = 0; }
    else { me.ground = false; me.vy = max(-60, me.vy - gravity * dt); let y = feet + me.vy * dt; if (me.vy > 0 && S.roof(P.x, P.z, feet + eye) < y + eye + .12){ me.vy = 0; y = feet; } const g = S.floor(P.x, P.z, max(feet, y)); if (y <= g && me.vy <= 0){ y = g; me.vy = 0; me.ground = true; } feet = y; }
    me.lag *= Math.exp(-dt * 13); if (Math.abs(me.lag) > .9) me.lag = .9 * sign(me.lag); P.y = feet + eye + me.lag; me.last = P.y;
  };

  // ---- a fair place to stand: on firm ground in the open, nothing overhead, off the carriageway, with the thing one came for in sight
  const inPoly = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  me.fair = (x, z, unbuilt = true) => { const g = groundAt(x, z); if (S.water(x, z)) return 'water'; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (S.building(x + a, z + b)) return 'building'; const y = S.floor(x, z, g + 1.2), q = { x, z }; if (S.push(q, y, .6) && hypot(q.x - x, q.z - z) > .05) return 'wall'; if (S.roof(x, z, y + 1.6) < y + 70) return 'roof'; if (unbuilt) for (const o of zones) if (o.poly ? inPoly(o.poly, x, z) : hypot(x - o.circle[0], z - o.circle[1]) < o.circle[2]) return 'landmark'; if (kl.onRoad?.(x, z)) return 'road'; return ''; };
  me.sees = (x, z, tx, tz) => { const y = S.floor(x, z, groundAt(x, z) + 1.2) + eye, d = hypot(tx - x, tz - z); return d < 6 || [.12, .35, .7].some(k => S.clear(x, y, z, tx, groundAt(tx, tz) + 3 + d * k, tz) >= 1); };
  me.spawn = (x, z, to, trust = false) => { const first = me.fair(x, z, !trust); if (!first && (!to || trust || me.sees(x, z, ...to))) return [x, z]; let good = null, some = null; const wide = trust && first === 'road' ? 26 : 160; if (wide < 99) some = [x, z];
    for (let r = 4; r <= wide; r += r < 30 ? 4 : 9) for (let a = 0; a < 20; a++){ const X = x + cos(a * PI / 10 + r) * r, Z = z + sin(a * PI / 10 + r) * r, why = me.fair(X, Z); if (why){ if (why === 'road' && !some) some = [X, Z]; continue; } if (!to || me.sees(X, Z, ...to)) return [X, Z]; good ??= [X, Z]; }
    return (wide < 99 ? some : good ?? some) ?? [x, z]; };
  return me;
}

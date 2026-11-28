// Driving world: surface (terrain + elevated decks from kl_roads.json), building walls, autopilot. Pure logic, no DOM.
import * as THREE from 'three';
const DECKABLE = new Set(['motorway','trunk','primary','secondary','tertiary','residential','unclassified','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link','service']);
const CELL = 24;

export class DriveWorld {
  // groundAt(x,z), buildingHeightAt(x,z): from the explorer (or stubs in tests)
  constructor(roads, groundAt, buildingHeightAt = () => 0){
    this.groundAt = groundAt; this.bh = buildingHeightAt; this.grid = new Map(); this.refY = 0;
    for (const w of roads.ways ?? roads){
      if (!DECKABLE.has(w.h) || !w.y || w.t) continue;
      if (!w.y.some(v => v > 0.8)) continue;
      for (let i = 0; i + 1 < w.y.length; i++){
        const a = [w.p[i * 2], w.p[i * 2 + 1], w.y[i]], b = [w.p[i * 2 + 2], w.p[i * 2 + 3], w.y[i + 1]], seg = { a, b, hw: (w.w || 8) / 2 + 0.8 };
        const x0 = Math.floor((Math.min(a[0], b[0]) - seg.hw) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + seg.hw) / CELL);
        const z0 = Math.floor((Math.min(a[1], b[1]) - seg.hw) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + seg.hw) / CELL);
        for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++){ const k = cx + ',' + cz; (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(seg); }
      }
    }
    // every drivable road (flat ones and tunnels too): buildings never block a car that is on a mapped road,
    // because the footprint grid can overlap roads that run under or beside stations and podiums
    this.rgrid = new Map();
    for (const w of roads.ways ?? roads){
      if (!DECKABLE.has(w.h)) continue; const hw = (w.w || 6) / 2 + 1.5;
      for (let i = 0; i + 3 < w.p.length; i += 2){
        const seg = { ax: w.p[i], az: w.p[i + 1], bx: w.p[i + 2], bz: w.p[i + 3], hw };
        for (let cx = Math.floor((Math.min(seg.ax, seg.bx) - hw) / CELL); cx <= Math.floor((Math.max(seg.ax, seg.bx) + hw) / CELL); cx++)
          for (let cz = Math.floor((Math.min(seg.az, seg.bz) - hw) / CELL); cz <= Math.floor((Math.max(seg.az, seg.bz) + hw) / CELL); cz++){ const k = cx + ',' + cz; (this.rgrid.get(k) ?? this.rgrid.set(k, []).get(k)).push(seg); }
      }
    }
    this.n = new THREE.Vector3();
  }
  onRoad(x, z){
    for (const s of this.rgrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? []){
      const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L));
      if ((s.ax + dx * t - x) ** 2 + (s.az + dz * t - z) ** 2 <= s.hw * s.hw) return true;
    }
    return false;
  }
  // height above local ground of the surface under (x,z) that is closest to the car's current height above ground
  deckOffset(x, z, ref){
    let best = 0, bd = Math.abs(ref);
    for (const s of this.grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) ?? []){
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L));
      const px = s.a[0] + dx * t, pz = s.a[1] + dz * t; if ((px - x) ** 2 + (pz - z) ** 2 > s.hw * s.hw) continue;
      const y0 = s.a[2] + (s.b[2] - s.a[2]) * t, k = Math.min(1, Math.max(0, (y0 - 0.6) / 1.2)), y = y0 * k * k * (3 - 2 * k), d = Math.abs(y - ref);   // low fragments count as ground if (d < bd){ bd = d; best = y; }
    }
    return bd > 4 ? 0 : best;                // a surface more than 4 m away from the car is not one it can be driving on
  }
  height(x, z, ref = this.refY){ return this.groundAt(x, z) + this.deckOffset(x, z, ref); }
  // Vehicle.surface callback. refY = car height above ground, kept up to date by the caller via setCar().
  surface = (x, z) => {
    const ref = this.refY, h = this.height(x, z, ref), e = 0.8;
    const hx = this.height(x + e, z, ref) - this.height(x - e, z, ref), hz = this.height(x, z + e, ref) - this.height(x, z - e, ref);
    this.n.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
    return { y: h, n: this.n, idx: 0 };
  };
  setCar(pos){ this.refY = pos.y - this.groundAt(pos.x, pos.z); }
  // Vehicle.step walls callback: buildings are solid at street level (not when up on a deck).
  walls = (x, z) => {
    const T = this.traffic;                      // city cars: oriented boxes 2.0 x 4.4 m, solid
    if (T) for (const c of T){
      if (c.wx === undefined) continue; const dx = x - c.wx, dz = z - c.wz; if (dx * dx + dz * dz > 9 || Math.abs(this.refY - c.hy) > 3) continue;
      const cr = Math.cos(c.wr), sr = Math.sin(c.wr), lx = dx * cr - dz * sr, lz = dx * sr + dz * cr, px = 1.05 - Math.abs(lx), pz = 2.25 - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      const [ax, az, d] = px < pz ? [Math.sign(lx) || 1, 0, px] : [0, Math.sign(lz) || 1, pz];
      this.hitTraffic = c; return { nx: ax * cr + az * sr, nz: -ax * sr + az * cr, depth: d + 0.05 };
    }
    if (this.refY > 2.5 || this.bh(x, z) <= 2.2 || this.onRoad(x, z)) return null;
    const g = 3, nx = (this.bh(x - g, z) > 2.2 ? 0 : -1) + (this.bh(x + g, z) > 2.2 ? 0 : 1), nz = (this.bh(x, z - g) > 2.2 ? 0 : -1) + (this.bh(x, z + g) > 2.2 ? 0 : 1);
    const m = Math.hypot(nx, nz); if (m < 0.01) return null;
    return { nx: nx / m, nz: nz / m, depth: 0.6 };
  };
}

// pure-pursuit autopilot over a polyline of [x,z]. Returns inputs; `st` keeps the progress index.
export function autopilot(veh, pts, st, targetSpeed = 13){
  const p = veh.pos, f = veh.forward(new THREE.Vector3()); f.y = 0; f.normalize();
  let best = st.i ?? 0, bd = 1e18; for (let i = Math.max(0, best - 5); i < Math.min(pts.length, best + 80); i++){ const d = (pts[i][0] - p.x) ** 2 + (pts[i][1] - p.z) ** 2; if (d < bd){ bd = d; best = i; } }
  st.i = best; const look = 7 + Math.abs(veh.speed) * 0.5; let j = best, acc = 0;
  while (j + 1 < pts.length && acc < look){ acc += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); j++; }
  const dx = pts[j][0] - p.x, dz = pts[j][1] - p.z, m = Math.hypot(dx, dz) || 1, rx = f.z, rz = -f.x;
  const err = Math.atan2((dx * rx + dz * rz) / m, (dx * f.x + dz * f.z) / m);
  // slow for corners: look further ahead for the sharpest turn
  let turn = 0; for (let k = best, a = 0; k + 2 < pts.length && a < 60; k += 3){ const ax = pts[k + 1][0] - pts[k][0], az = pts[k + 1][1] - pts[k][1], bx = pts[k + 2][0] - pts[k + 1][0], bz = pts[k + 2][1] - pts[k + 1][1]; turn = Math.max(turn, Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz))); a += Math.hypot(ax, az); }
  const want = Math.max(4, Math.min(targetSpeed, targetSpeed * (1 - turn * 1.6)) * (1 - Math.min(0.6, Math.abs(err) * 0.7)));
  const sp = veh.speed, left = acc + (pts.length - 1 - j) * 3;
  const goal = left < 25 ? Math.max(0, left * 0.25) : want;
  return { steer: Math.max(-1, Math.min(1, err * 2.0)), throttle: sp < goal ? Math.min(1, (goal - sp) * 0.5) : 0, brake: sp > goal + 1 ? Math.min(1, (sp - goal) * 0.4) : 0, handbrake: 0, done: best >= pts.length - 3 };
}

// resample a polyline of [x,z,...] to even spacing, with light corner rounding so the car can follow it
export function resample(pts, step = 2){
  const out = []; let carry = 0;
  for (let i = 0; i + 1 < pts.length; i++){
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    for (let d = carry; d < L; d += step) out.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]);
    carry = ((carry - L) % step + step) % step;
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  for (let pass = 0; pass < 6; pass++) for (let i = 1; i < out.length - 1; i++){ out[i] = [(out[i - 1][0] + out[i][0] * 2 + out[i + 1][0]) / 4, (out[i - 1][1] + out[i][1] * 2 + out[i + 1][1]) / 4]; }
  return out;
}

// Headless drive test: real vehicle physics + real road data + A* route + autopilot. Run: node tools/test_drive.mjs
import fs from 'node:fs';
import * as THREE from 'three';
import { Vehicle } from '../race/vehicle.js';
import { RoadGraph } from '../game/route.js';
import { DriveWorld, autopilot, resample } from '../jobs/driver/world.js';
const roads = JSON.parse(fs.readFileSync(new URL('../data/kl_roads.json', import.meta.url)));
const G = new RoadGraph(roads, 'drive'), W = new DriveWorld(roads, () => 0);
let ok = true; const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n, i); if (!c) ok = false; };
console.log('deck cells:', W.grid.size);
const trips = [['KL Sentral -> KLCC', [-2829, 2517], [-160, 210]], ['Masjid Jamek -> Bukit Bintang', [-1642, 862], [350, 1200]], ['KLCC -> Merdeka 118', [-160, 210], [-1224, 1661]]];
for (const [name, a, b] of trips){
  const r = G.route(a[0], a[1], b[0], b[1]); if (!r){ check(name, false, 'no route'); continue; }
  const pts = resample(r.pts), v = new Vehicle(W.surface), s0 = r.pts[0];
  const h0 = Math.atan2(pts[Math.min(5, pts.length - 1)][0] - pts[0][0], pts[Math.min(5, pts.length - 1)][1] - pts[0][1]);
  v.place(s0[0], s0[2], s0[1], h0); const st = {}; let t = 0, maxV = 0, maxY = -1e9, minUp = 1, off = 0, maxOff = 0, nan = false, hard = 0, pv = 0;
  const DT = 1 / 120; let done = false;
  for (let i = 0; i < 120 * 60 * 14; i++){
    W.setCar(v.pos); const c = autopilot(v, pts, st); Object.assign(v.input, c); v.step(DT, W.walls); t += DT;
    if (!Number.isFinite(v.pos.x + v.pos.y + v.pos.z)){ nan = true; break; }
    maxV = Math.max(maxV, v.speed); maxY = Math.max(maxY, v.pos.y); minUp = Math.min(minUp, v.upright());
    if (i % 12 === 0){ const acc = (v.speed - pv) / (12 * DT); if (acc < -9) hard++; pv = v.speed; }
    let bd = 1e9; for (let k = Math.max(0, st.i - 3); k < Math.min(pts.length, st.i + 8); k++) bd = Math.min(bd, Math.hypot(pts[k][0] - v.pos.x, pts[k][1] - v.pos.z)); maxOff = Math.max(maxOff, bd);
    if (c.done && Math.abs(v.speed) < 2){ done = true; break; }
  }
  const last = pts[pts.length - 1], dist = Math.hypot(last[0] - v.pos.x, last[1] - v.pos.z);
  console.log(`  ${name}: route ${(r.dist / 1000).toFixed(2)} km, drove ${(t / 60).toFixed(1)} min, top ${(maxV * 3.6).toFixed(0)} km/h, max height ${maxY.toFixed(1)} m, max off-line ${maxOff.toFixed(1)} m, hard brakes ${hard}, min upright ${minUp.toFixed(2)}`);
  check(`${name}: arrives`, done && dist < 30 && !nan, `${dist.toFixed(0)} m from target`);
  check(`${name}: stays upright and on the road`, minUp > 0.9 && maxOff < 12);
}
console.log(ok ? '\nALL PASS' : '\nSOME FAILED'); process.exit(ok ? 0 : 1);

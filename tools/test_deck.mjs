// Drives a real elevated road (flyover) end to end with the car physics; the car must stay on the deck, not fall to the ground below.
import fs from 'node:fs';
import { Vehicle } from '../race/vehicle.js';
import { DriveWorld, autopilot, resample } from '../jobs/driver/world.js';
const roads = JSON.parse(fs.readFileSync(new URL('../data/kl_roads.json', import.meta.url)));
const W = new DriveWorld(roads, () => 0);
const cand = roads.ways.filter(w => ['motorway','trunk','primary','secondary'].includes(w.h) && !w.t && w.y && Math.max(...w.y) > 6 && w.p.length > 20).sort((a, b) => Math.max(...b.y) * b.p.length - Math.max(...a.y) * a.p.length);
let ok = true; const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n, i); if (!c) ok = false; };
for (const w of cand.slice(0, 3)){
  const pts = resample(w.p.reduce((a, v, i) => (i % 2 ? a : [...a, [v, w.p[i + 1]]]), [])), v = new Vehicle(W.surface), y0 = w.y[0];
  const h = Math.atan2(pts[5][0] - pts[0][0], pts[5][1] - pts[0][1]); v.place(pts[0][0], y0, pts[0][1], h); const st = {}; let minOver = 1e9, maxH = 0, minUp = 1, drops = 0;
  for (let i = 0; i < 120 * 200; i++){
    W.setCar(v.pos); const c = autopilot(v, pts, st, 16); Object.assign(v.input, c); v.step(1 / 120, W.walls);
    const deck = W.height(v.pos.x, v.pos.z, v.pos.y), over = v.pos.y - deck; minOver = Math.min(minOver, over); maxH = Math.max(maxH, v.pos.y); minUp = Math.min(minUp, v.upright()); if (over < -0.5) drops++;
    if (c.done && Math.abs(v.speed) < 2) break;
  }
  const L = pts.length * 2;
  console.log(`  ${w.n || w.h}: ${L} m, deck up to ${Math.max(...w.y).toFixed(1)} m, car max ${maxH.toFixed(1)} m, min clearance ${minOver.toFixed(2)}, upright ${minUp.toFixed(2)}`);
  check(`${w.n || w.h}: stays on the deck`, maxH > 5 && drops === 0 && minUp > 0.9);
}
process.exit(ok ? 0 : 1);

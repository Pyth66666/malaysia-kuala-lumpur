// Headless physics test for race/vehicle.js on a flat road with walls at x=+-8. Run: node tools/test_vehicle.mjs
import * as THREE from 'three';
import { Vehicle, CAR } from '../race/vehicle.js';
const flat = () => ({ y: 0, n: new THREE.Vector3(0, 1, 0), idx: 0 });
const DT = 1 / 120;
const log = (...a) => console.log(...a);
function mk(){ const v = new Vehicle(flat); v.place(0, 0, 0, 0); return v; }
let ok = true; const check = (name, cond, info) => { log((cond ? 'PASS ' : 'FAIL ') + name, info ?? ''); if (!cond) ok = false; };

// 1. rest
let v = mk(); for (let i = 0; i < 120 * 6; i++) v.step(DT);
const y1 = v.pos.y; for (let i = 0; i < 120; i++) v.step(DT);
check('rests stably', v.pos.y > 0.3 && v.pos.y < 0.45 && Math.abs(v.pos.y - y1) < 0.002 && v.vel.length() < 0.05 && v.upright() > 0.999,
  `y=${v.pos.y.toFixed(3)} (cg ${CAR.cg}) |v|=${v.vel.length().toFixed(4)} up=${v.upright().toFixed(4)}`);

// 2. accelerate to top speed
v = mk(); v.input.throttle = 1; let t = 0, t100 = 0, top = 0, gears = new Set();
for (let i = 0; i < 120 * 90; i++){ v.step(DT); t += DT; top = Math.max(top, v.speed);
  if (!t100 && v.speed * 3.6 >= 100) t100 = t; gears.add(v.gear);
  if (i % (120 * 6) === 0) log(`  t=${t.toFixed(0)}s v=${(v.speed * 3.6).toFixed(0)}km/h gear=${v.gear} rpm=${v.rpm.toFixed(0)} z=${v.pos.z.toFixed(0)}`); }
check('0-100 km/h', t100 > 2.5 && t100 < 7, `${t100.toFixed(2)} s`);
check('top speed ~250', top * 3.6 > 200 && top * 3.6 < 340, `${(top * 3.6).toFixed(0)} km/h gears=${[...gears]}`);
check('stays straight', Math.abs(v.pos.x) < 1, `x=${v.pos.x.toFixed(2)}`);

// 3. brake from 150
v = mk(); v.vel.set(0, 0, 150 / 3.6); v.input.brake = 1; t = 0; v.step(DT);
for (let i = 0; i < 120 * 15 && v.speed > 0.3; i++){ v.step(DT); t += DT; }
check('brakes 150->0', t > 3 && t < 7 && v.upright() > 0.99, `${t.toFixed(2)} s, ${v.pos.z.toFixed(0)} m`);

// 4. steer at 60 km/h
v = mk(); v.vel.set(0, 0, 60 / 3.6); v.input.steer = 0.5; v.input.throttle = 0.2; let h0 = 0;
for (let i = 0; i < 120 * 4; i++) v.step(DT);
const yaw = Math.atan2(v.forward().x, v.forward().z);
check('steers right (+x)', v.pos.x > 5 && yaw > 0.3 && v.upright() > 0.9, `x=${v.pos.x.toFixed(1)} yaw=${yaw.toFixed(2)} up=${v.upright().toFixed(3)}`);

// 5. wall: drive into wall at x=3.5 side from 120 km/h angled
v = mk(); v.vel.set(0, 0, 120 / 3.6); v.input.steer = 0.3; v.input.throttle = 1;
const walls = (x) => x > 6 ? { nx: -1, nz: 0, depth: x - 6 } : x < -6 ? { nx: 1, nz: 0, depth: -6 - x } : null;
let maxX = 0, tunnel = false;
for (let i = 0; i < 120 * 10; i++){ v.step(DT, (x, z) => walls(x)); maxX = Math.max(maxX, v.pos.x + 1); if (v.pos.x > 8) tunnel = true; }
check('wall holds', !tunnel && maxX < 7.5, `max x=${maxX.toFixed(2)} upright=${v.upright().toFixed(3)} speed=${(v.speed * 3.6).toFixed(0)}`);

// 6. handbrake drift stability
v = mk(); v.vel.set(0, 0, 80 / 3.6); v.input.steer = 0.6; v.input.handbrake = 1; v.input.throttle = 0.6;
for (let i = 0; i < 120 * 3; i++) v.step(DT);
check('handbrake no NaN/flip', Number.isFinite(v.pos.x) && v.upright() > 0.7, `up=${v.upright().toFixed(3)} v=${(v.vel.length() * 3.6).toFixed(0)}`);

// 7. reverse
v = mk(); v.input.brake = 1; for (let i = 0; i < 120 * 4; i++) v.step(DT);
check('reverses', v.speed < -1, `gear=${v.gear} v=${(v.speed * 3.6).toFixed(1)}km/h`);

// 8. ramp (elevated deck edge: step down 1 m) car should drop and recover
const stepSurf = (x, z) => ({ y: z > 20 ? -1 : 0, n: new THREE.Vector3(0, 1, 0), idx: 0 });
v = new Vehicle(stepSurf); v.place(0, 0, 0, 0); v.vel.set(0, 0, 25); v.input.throttle = 0.3;
for (let i = 0; i < 120 * 6; i++) v.step(DT);
check('drops off a kerb & lands', Number.isFinite(v.pos.y) && Math.abs(v.pos.y - (-1 + CAR.cg)) < 0.1 && v.upright() > 0.95, `y=${v.pos.y.toFixed(2)} up=${v.upright().toFixed(3)}`);
log(ok ? '\nALL PASS' : '\nSOME FAILED'); process.exit(ok ? 0 : 1);

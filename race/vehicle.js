// Rigid-body car on four raycast suspensions. Units: SI (m, kg, s, N). Local axes: +x right,
// +y up, +z forward. Stepped at a fixed 120 Hz by the game.
//
//  * gravity 9.81 m/s², chassis is a 6-DOF rigid body (position, velocity, orientation, spin)
//  * each corner: a spring-damper strut cast down the chassis' own -y onto the road surface
//  * tyres: Pacejka-style lateral curve on slip angle, longitudinal drive/brake force, both held
//    inside the friction circle μ·Fz, so weight transfer (braking, cornering) changes grip
//  * rear-wheel drive through a 6-speed automatic with a real torque curve; aero drag + downforce
//  * handbrake locks the rears and drops their side grip -> controllable drift
import * as THREE from 'three';

export const CAR = {
  mass: 1320,                       // kg
  dims: [1.94, 1.18, 4.52],         // body w, h, l (m)
  cg: 0.42,                         // centre of mass height above the road at rest
  wheelbase: 2.68, track: 1.64, wheelR: 0.345,
  frontBias: 0.47,                  // share of the wheelbase ahead of the CG
  rest: 0.42, travel: 0.18,         // strut length at rest (anchor -> wheel centre), bump travel
  k: 52000, cBump: 4200, cRebound: 5600,
  muLat: 1.55, muLong: 1.45, B: 9.5,
  torque: [[900, 260], [2000, 380], [3500, 480], [5000, 540], [6500, 510], [7600, 440], [8000, 380]],
  gears: [3.25, 2.25, 1.68, 1.32, 1.07, 0.88], reverse: 3.1, final: 3.62, eff: 0.88,
  idle: 950, redline: 7900, shiftUp: 7500, shiftDown: 3200,
  brake: 14500,                     // total brake force (N) at full pedal
  cdA: 0.62, downforce: 0.95,       // drag 0.5·ρ·Cd·A (ρ=1.2 → coefficient), downforce coefficient
  steerMax: 0.62, steerHighSpeed: 0.11,
};

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _m = new THREE.Matrix3(), _m4 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

function torqueAt(rpm){
  const T = CAR.torque;
  if (rpm <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (rpm <= T[i][0]){ const [a, ta] = T[i - 1], [b, tb] = T[i]; return ta + (tb - ta) * (rpm - a) / (b - a); }
  return T[T.length - 1][1] * 0.6;
}

export class Vehicle {
  constructor(surface){
    this.surface = surface;           // (x, z, hint) -> {y, n: Vector3, idx}
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.q = new THREE.Quaternion(); this.w = new THREE.Vector3();
    const [W, H, L] = CAR.dims, m = CAR.mass;
    this.Ib = new THREE.Vector3(m / 12 * (H * H + L * L) * 0.9, m / 12 * (W * W + L * L) * 0.9, m / 12 * (W * W + H * H) * 0.9);
    const zf = CAR.wheelbase * (1 - CAR.frontBias), zr = -CAR.wheelbase * CAR.frontBias;
    const yA = -CAR.cg + CAR.wheelR + CAR.rest;           // strut anchor height above the CG
    this.wheels = [[-1, zf, true], [1, zf, true], [-1, zr, false], [1, zr, false]].map(([s, z, front]) => ({
      local: new THREE.Vector3(s * CAR.track / 2, yA, z), front, drive: !front,
      contact: false, comp: 0, len: CAR.rest, Fz: 0, slip: 0, spin: 0, steer: 0, prevLen: CAR.rest, skid: 0,
    }));
    this.gear = 1; this.rpm = CAR.idle; this.steer = 0; this.hint = 0; this.shiftTimer = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.speed = 0; this.airborne = false; this.wallHit = 0;
  }

  place(x, y, z, heading){
    this.pos.set(x, y + CAR.cg + 0.05, z); this.vel.set(0, 0, 0); this.w.set(0, 0, 0);
    this.q.setFromAxisAngle(UP, heading); this.gear = 1; this.rpm = CAR.idle;
    for (const w of this.wheels){ w.len = w.prevLen = CAR.rest; w.spin = 0; }
  }
  forward(out = new THREE.Vector3()){ return out.set(0, 0, 1).applyQuaternion(this.q); }

  step(dt, walls){
    const m = CAR.mass, I = this.input;
    const fwd = this.forward(new THREE.Vector3()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.q);
    const vLong = this.vel.dot(fwd); this.speed = vLong;

    // steering: rate-limited, narrower at speed
    const vAbs = Math.abs(vLong);
    const maxSteer = CAR.steerMax + (CAR.steerHighSpeed - CAR.steerMax) * Math.min(1, vAbs / 55);
    const target = I.steer * maxSteer;
    this.steer += Math.sign(target - this.steer) * Math.min(Math.abs(target - this.steer), dt * 2.6);

    // gearbox (automatic) + reverse
    const wheelRpm = vLong / CAR.wheelR * 60 / (2 * Math.PI);
    if (this.gear > 0){
      this.shiftTimer -= dt;
      const rpmIn = Math.abs(wheelRpm) * CAR.gears[this.gear - 1] * CAR.final;
      if (this.shiftTimer <= 0 && rpmIn > CAR.shiftUp && this.gear < CAR.gears.length){ this.gear++; this.shiftTimer = 0.28; }
      else if (this.shiftTimer <= 0 && rpmIn < CAR.shiftDown && this.gear > 1){ this.gear--; this.shiftTimer = 0.2; }
      if (vLong < 0.8 && I.brake > 0.5 && I.throttle < 0.1) this.gear = -1;
    } else if (I.throttle > 0.5 && vLong > -0.8){ this.gear = 1; }
    const ratio = this.gear > 0 ? CAR.gears[this.gear - 1] : CAR.reverse;
    const rpmTarget = Math.max(CAR.idle, Math.abs(wheelRpm) * ratio * CAR.final);
    this.rpm += (Math.min(CAR.redline + 100, this.airborne || this.wheels[2].skid > 0.6 ? Math.max(rpmTarget, CAR.idle + I.throttle * 6000) : rpmTarget) - this.rpm) * Math.min(1, dt * 18);
    const pedalForward = this.gear > 0 ? I.throttle : I.brake;      // in reverse the brake pedal drives
    const limiter = this.rpm >= CAR.redline ? 0 : 1;
    const driveTotal = this.shiftTimer > 0.12 ? 0 : torqueAt(this.rpm) * ratio * CAR.final * CAR.eff / CAR.wheelR * pedalForward * limiter * (this.gear > 0 ? 1 : -1);
    const braking = this.gear > 0 ? I.brake : I.throttle;

    const F = new THREE.Vector3(0, -9.81 * m, 0), T = new THREE.Vector3();
    let contacts = 0;
    for (const w of this.wheels){
      const A = _v.copy(w.local).applyQuaternion(this.q).add(this.pos);
      const s = this.surface(A.x, A.z, this.hint);
      this.hint = s.idx ?? this.hint;
      const down = _t.copy(up).negate();
      // distance along the strut to the surface (plane through the hit point with normal n)
      const denom = down.dot(s.n);
      const dist = denom < -0.2 ? ((s.y - A.y) * s.n.y) / denom : 99;   // (point-plane) / cos
      const len = dist - CAR.wheelR;
      if (len < CAR.rest && len > -CAR.travel - 0.4){
        w.contact = true; contacts++;
        const comp = CAR.rest - Math.max(len, CAR.rest - CAR.travel);
        const compVel = (w.prevLen - len) / dt; w.prevLen = len; w.len = Math.max(len, CAR.rest - CAR.travel - 0.05);
        let Fz = CAR.k * comp + (compVel > 0 ? CAR.cBump : CAR.cRebound) * compVel;
        if (len < CAR.rest - CAR.travel) Fz += (CAR.rest - CAR.travel - len) * CAR.k * 6;        // bump stop
        Fz = Math.max(0, Fz) + CAR.downforce * vLong * vLong / 4;
        w.Fz = Fz;
        // contact frame on the road
        const n = s.n;
        const P = _r.copy(A).addScaledVector(down, dist);             // contact point
        const arm = P.clone().sub(this.pos);
        const vP = this.vel.clone().add(_f.copy(this.w).cross(arm));
        const steer = w.front ? this.steer : 0; w.steer = steer;
        const wf = fwd.clone().applyAxisAngle(up, steer); wf.addScaledVector(n, -wf.dot(n)).normalize();
        const ws = new THREE.Vector3().crossVectors(n, wf).normalize();          // right
        const vl = vP.dot(wf), vs = vP.dot(ws);
        // lateral: slip angle -> force (saturating), low-speed damping so a parked car does not creep
        const alpha = Math.atan2(vs, Math.max(Math.abs(vl), 2.5));
        let muLat = CAR.muLat, muLong = CAR.muLong;
        if (!w.front && I.handbrake > 0.5){ muLat *= 0.42; }
        let Fs = -Fz * muLat * Math.sin(1.55 * Math.atan(CAR.B * alpha));
        // longitudinal: drive (rears), brakes, handbrake lock, rolling resistance
        let Fl = 0;
        if (w.drive) Fl += driveTotal / 2;
        const brakeShare = w.front ? 0.62 : 0.38;
        let bF = braking * CAR.brake * brakeShare / 2;
        if (!w.front && I.handbrake > 0.5) bF += 0.5 * CAR.brake / 2;
        if (Math.abs(vl) > 0.3) Fl -= Math.sign(vl) * bF;
        else Fl -= Math.min(bF, Math.abs(vl) * m / 4 / dt) * Math.sign(vl);
        // rolling resistance: constant (Crr*Fz) that also acts as static friction, so a parked car on a slope
        // or with a settled pitch does not creep; limited so it can never reverse the wheel in one step
        Fl -= Math.sign(vl) * Math.min(0.015 * Fz, Math.abs(vl) * m / 4 / dt) + vl * 0.8;
        // friction circle: grip is shared between braking/driving and cornering
        const max = Fz * Math.max(muLat, muLong);
        const tot = Math.hypot(Fl * muLat / muLong, Fs);
        w.skid = tot > max ? Math.min(1, (tot - max) / max + 0.3) : Math.max(0, Math.abs(alpha) - 0.12) * 2;
        if (tot > max){ const k = max / tot; Fl *= k; Fs *= k; }
        w.slip = alpha;
        w.spin += vl / CAR.wheelR * dt + (w.drive && w.skid > 0.5 ? I.throttle * 0.6 : 0);
        const Fw = new THREE.Vector3().addScaledVector(up, Fz).addScaledVector(wf, Fl).addScaledVector(ws, Fs);
        F.add(Fw); T.add(arm.cross(Fw));
      } else {
        w.contact = false; w.Fz = 0; w.skid = 0; w.prevLen = CAR.rest; w.len = CAR.rest;
        w.spin += (w.drive ? I.throttle * 1.2 : 0) * dt * 20;
      }
    }
    this.airborne = contacts === 0;
    // aero drag
    const sp = this.vel.length();
    if (sp > 0.01) F.addScaledVector(this.vel, -CAR.cdA * sp);

    // integrate (semi-implicit Euler)
    this.vel.addScaledVector(F, dt / m);
    // world inertia: R · Ib · Rᵀ, solve τ = I·α
    _m4.makeRotationFromQuaternion(this.q); _m.setFromMatrix4(_m4);
    const Rt = _m.clone().transpose();
    const tl = T.clone().applyMatrix3(Rt);
    const wl = this.w.clone().applyMatrix3(Rt);
    // gyroscopic term ω × Iω
    const Iw = new THREE.Vector3(wl.x * this.Ib.x, wl.y * this.Ib.y, wl.z * this.Ib.z);
    tl.sub(new THREE.Vector3().crossVectors(wl, Iw));
    wl.x += tl.x / this.Ib.x * dt; wl.y += tl.y / this.Ib.y * dt; wl.z += tl.z / this.Ib.z * dt;
    this.w.copy(wl.applyMatrix3(_m));
    this.w.multiplyScalar(this.airborne ? 0.999 : 0.995);
    this.pos.addScaledVector(this.vel, dt);
    const wl2 = this.w.length();
    if (wl2 > 1e-6){ _q.setFromAxisAngle(_t.copy(this.w).divideScalar(wl2), wl2 * dt); this.q.premultiply(_q).normalize(); }

    // body vs road (rolled over or bottomed out): keep the chassis above the surface
    const sC = this.surface(this.pos.x, this.pos.z, this.hint);
    const minY = sC.y + 0.25;
    if (this.pos.y < minY){ this.pos.y = minY; if (this.vel.y < 0) this.vel.y *= -0.2; this.vel.multiplyScalar(0.995); }

    // walls (track barriers): push out of the barrier, kill the normal speed, scrub the rest
    this.wallHit = 0;
    if (walls){
      const [W, , L] = CAR.dims;
      for (const [cx, cz] of [[-W / 2, L / 2], [W / 2, L / 2], [-W / 2, -L / 2], [W / 2, -L / 2], [-W / 2, 0], [W / 2, 0]]){
        const c = new THREE.Vector3(cx, 0, cz).applyQuaternion(this.q).add(this.pos);
        const hit = walls(c.x, c.z, this.hint);
        if (!hit) continue;
        this.pos.x += hit.nx * hit.depth; this.pos.z += hit.nz * hit.depth;
        const vn = this.vel.x * hit.nx + this.vel.z * hit.nz;
        if (vn < 0){
          this.vel.x -= (1.25) * vn * hit.nx; this.vel.z -= (1.25) * vn * hit.nz;      // restitution 0.25
          this.vel.multiplyScalar(0.985);
          // yaw kick from an off-centre hit
          const arm = new THREE.Vector3(c.x - this.pos.x, 0, c.z - this.pos.z);
          this.w.y += (arm.x * hit.nz - arm.z * hit.nx) * vn * 0.012 * -1;
          this.wallHit = Math.max(this.wallHit, -vn);
        }
      }
    }
  }
  // is the car on its roof / side?
  upright(){ return new THREE.Vector3(0, 1, 0).applyQuaternion(this.q).y; }
}

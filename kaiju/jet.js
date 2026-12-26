// Flying the fighter: it turns to where the view points, by itself keeps off the ground and the towers, and can shoot. No stalls, no
// throttle to learn: Shift is faster, S slower.
import * as THREE from 'three';
import { jetModel } from './war.js';
const { sin, cos, PI, min, max, exp, hypot, atan2, abs } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v)), wrap = a => atan2(sin(a), cos(a));

export class Jet {
  constructor(scene, tall, ground){ this.tall = tall; this.ground = ground; this.m = jetModel(); this.m.visible = false; scene.add(this.m); this.p = V(); this.yaw = 0; this.pitch = 0; this.bank = 0; this.v = 0; this.on = false; this.warn = 0; }
  set(x, y, z, yaw, v = 120){ this.p.set(x, y, z); this.yaw = yaw; this.pitch = .15; this.bank = 0; this.v = v; this.m.visible = true; this.on = true; this.pose(); }
  get dir(){ return V(sin(this.yaw) * cos(this.pitch), sin(this.pitch), cos(this.yaw) * cos(this.pitch)); }
  // yaw, pitch: where the pilot looks (heading: 0 is +z)
  update(dt, yaw, pitch, fast, slow, box){
    this.v += ((fast ? 205 : slow ? 85 : 135) - this.v) * min(1, dt * 1.4); const dy = wrap(yaw - this.yaw), turn = clamp(dy * 2.2, -1, 1) * (fast ? .8 : 1.05); this.turn = (this.turn ?? 0) + (turn - (this.turn ?? 0)) * (1 - exp(-dt * 4)); this.yaw += this.turn * dt; let want = clamp(pitch, -1, 1.05), low = 0;
    // looks ahead for ground and towers and lifts the nose in time
    for (const d of [30, 90, 170, 260]){ const x = this.p.x + sin(this.yaw) * d, z = this.p.z + cos(this.yaw) * d, top = this.ground(x, z) + this.tall(x, z) + 16, need = atan2(top - this.p.y, d); if (need > want){ want = min(1.15, need + .05); low = max(low, need > this.pitch ? 1 : .3); } } this.warn = low; if (this.p.y > 900) want = min(want, -.1);
    this.pitch += clamp(want - this.pitch, -1, 1) * (1 - exp(-dt * (low > .5 ? 7 : 3.4))); this.bank += (clamp(-this.turn * 1.25, -1.25, 1.25) - this.bank) * (1 - exp(-dt * 5)); this.p.addScaledVector(this.dir, this.v * dt); const floor = this.ground(this.p.x, this.p.z) + this.tall(this.p.x, this.p.z) + 7; if (this.p.y < floor) this.p.y += (floor - this.p.y) * min(1, dt * 9); if (box){ this.p.x = clamp(this.p.x, box.minX, box.maxX); this.p.z = clamp(this.p.z, box.minZ, box.maxZ); } this.pose();
  }
  pose(){ const d = this.dir, up = V(0, 1, 0).applyAxisAngle(d, this.bank); this.m.position.copy(this.p); this.m.up.copy(up); this.m.lookAt(this.p.clone().add(d)); this.m.updateMatrixWorld(true); }
  wing(k){ return V(k * 2.4, -.5, 5).applyMatrix4(this.m.matrixWorld); }
}
// glowing shells from the nose
export class Tracers {
  constructor(scene, n = 48){ this.n = n; this.i = 0; this.L = Array.from({ length: n }, () => ({ t: 9, p: V(), v: V() })); this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, .16, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, .7), fog: false, transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending }), n); this.mesh.frustumCulled = false; this.mesh.userData.noDrape = true; this.mesh.visible = false; scene.add(this.mesh); }
  add(p, to, v = 900, size = 1){ const s = this.L[this.i = (this.i + 1) % this.n]; s.p.copy(p); s.v.copy(to).sub(p); s.life = s.v.length() / v; s.v.normalize().multiplyScalar(v); s.t = 0; s.k = size; }
  update(dt){ const M = new THREE.Matrix4(), O = V(); let any = false; this.L.forEach((s, i) => { s.t += dt; if (s.t < s.life){ s.p.addScaledVector(s.v, dt); M.lookAt(s.v, O, V(0, 1, 0)).scale(V(s.k, s.k, s.k)).setPosition(s.p); any = true; } else M.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, M); }); this.mesh.visible = any; if (any) this.mesh.instanceMatrix.needsUpdate = true; }
}
// pieces of buildings the kaiju throws
export class Rocks {
  constructor(scene, fx, n = 5){ this.fx = fx; const g = new THREE.IcosahedronGeometry(6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++){ const k = .75 + .4 * abs(sin(p.getX(i) * 3.1 + p.getY(i) * 5.7 + p.getZ(i) * 4.3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ color: 0x8d857a, roughness: .95, flatShading: true }); this.L = Array.from({ length: n }, () => { const o = new THREE.Mesh(g, m); o.visible = false; scene.add(o); return { m: o, live: false, p: V(), v: V(), t: 0 }; }); }
  throw(from, at, vel, speed = 190){ const r = this.L.find(r => !r.live); if (!r) return; const T = from.distanceTo(at) / speed, to = at.clone().addScaledVector(vel, T * .92); r.live = true; r.t = 0; r.p.copy(from); r.v.copy(to).sub(from).divideScalar(T); r.v.y += 4.9 * T; r.m.visible = true; return r; }
  update(dt, ground, hit){ for (const r of this.L){ if (!r.live) continue; r.t += dt; r.v.y -= 9.8 * dt; r.p.addScaledVector(r.v, dt); r.m.position.copy(r.p); r.m.rotation.set(r.t * 2.1, r.t * 1.3, 0); if (Math.random() < dt * 30) this.fx.add(0, r.p.x, r.p.y, r.p.z, 0, 0, 0, 1.4, 3, 9); if (hit(r) || r.p.y < ground(r.p.x, r.p.z) || r.t > 9){ if (r.t < 9) this.fx.dust(r.p.x, r.p.y, r.p.z, 14, 10, 2); r.live = false; r.m.visible = false; } } }
}
export function parachute(){
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 8; const q = c.getContext('2d'); for (let i = 0; i < 16; i++){ q.fillStyle = i % 2 ? '#e8e2d2' : '#5d6b3a'; q.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const dome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 32, 10, 0, PI * 2, 0, PI * .42).scale(1, .72, 1), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8 })); dome.position.y = 5.2; dome.castShadow = true; g.add(dome); const P = [], r = 3.6 * sin(PI * .42), y = 5.2 + 3.6 * .72 * cos(PI * .42); for (let i = 0; i < 16; i++){ const a = i / 16 * PI * 2; P.push(0, 1.55, 0, sin(a) * r, y, cos(a) * r); } g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)), new THREE.LineBasicMaterial({ color: 0xd8d4c8 }))); return g;
}

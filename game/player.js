// Third-person avatar: low-poly figure with walk/run cycle, controller using the explorer's building collision grid,
// and a smoothed chase camera. Geometry is authored at "height above local ground" and placed with groundAt().
import * as THREE from 'three';

export function buildAvatar(look = { shirt: '#e0603a', pants: '#2b3a55' }){
  const g = new THREE.Group(), mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const skin = mat('#c98f62'), shirt = mat(look.shirt), pants = mat(look.pants), hair = mat('#1b1512'), shoe = mat('#222831');
  const part = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const torso = part(new THREE.BoxGeometry(0.46, 0.58, 0.26), shirt, 0, 1.2, 0);
  const head = part(new THREE.SphereGeometry(0.15, 12, 10), skin, 0, 1.68, 0);
  part(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 1.71, -0.01);
  const limb = (geo, m, x, pivotY, drop) => { const p = new THREE.Group(); p.position.set(x, pivotY, 0); g.add(p); const mesh = part(geo, m, 0, -drop, 0, p); return p; };
  const armL = limb(new THREE.BoxGeometry(0.12, 0.55, 0.12), shirt, -0.3, 1.46, 0.26), armR = limb(new THREE.BoxGeometry(0.12, 0.55, 0.12), shirt, 0.3, 1.46, 0.26);
  const legL = limb(new THREE.BoxGeometry(0.17, 0.82, 0.17), pants, -0.12, 0.9, 0.4), legR = limb(new THREE.BoxGeometry(0.17, 0.82, 0.17), pants, 0.12, 0.9, 0.4);
  for (const l of [legL, legR]) part(new THREE.BoxGeometry(0.18, 0.1, 0.26), shoe, 0, -0.82, 0.04, l);
  g.userData.rig = { armL, armR, legL, legR, torso, head };
  g.userData.setLook = look => { shirt.color.set(look.shirt); pants.color.set(look.pants); };
  g.userData.noDrape = true;
  return g;
}

export class Player {
  constructor(kl, input, look){
    this.kl = kl; this.input = input; this.THREE = THREE;
    this.avatar = buildAvatar(look); kl.scene.add(this.avatar);
    this.pos = new THREE.Vector3(); this.heading = 0; this.vy = 0; this.speed = 0; this.phase = 0; this.onGround = true;
    this.camYaw = 0; this.camPitch = 0.28; this.camDist = 4.6; this.camPos = new THREE.Vector3(); this.visible = true; this.frozen = false;
    this.R = 0.4;
  }
  place(x, z, heading = 0){
    this.pos.set(x, this.kl.groundAt(x, z), z); this.heading = heading; this.camYaw = heading + Math.PI; this.vy = 0; this.speed = 0; this.snapCam = true;
    this.avatar.position.copy(this.pos); this.avatar.rotation.y = heading;
  }
  setVisible(v){ this.visible = v; this.avatar.visible = v; }
  blocked(x, z){ const f = this.kl.buildingHeightAt; for (const [ox, oz] of [[this.R, 0], [-this.R, 0], [0, this.R], [0, -this.R]]) if (f(x + ox, z + oz) > 2.2) return true; return false; }
  update(dt){
    const I = this.input.axis, run = this.input.btn.run, maxV = run ? 8.0 : 4.0;
    // look: right stick / Q-E style handled by drag (see attachLook); stick here
    this.camYaw -= I.lookX * 2.4 * dt; this.camPitch = THREE.MathUtils.clamp(this.camPitch + I.lookY * 1.6 * dt, -0.2, 1.2);
    // move relative to camera: forward = away from camera
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);        // camera sits at +(sin,cos)*dist, so forward is the opposite way
    const rx = -fz, rz = fx;
    let dx = fx * I.moveY + rx * I.moveX, dz = fz * I.moveY + rz * I.moveX; const m = Math.hypot(dx, dz);
    if (this.frozen || m < 0.05){ dx = dz = 0; } else { const k = Math.min(1, m) / m; dx *= k; dz *= k; }
    const mag = Math.hypot(dx, dz);
    this.speed += (mag * maxV - this.speed) * Math.min(1, dt * 10);
    if (mag > 0.05){
      const target = Math.atan2(dx, dz);                                       // model front is +z
      let d = target - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, dt * 12);
      const vx = dx / mag * this.speed * dt, vz = dz / mag * this.speed * dt;
      if (!this.blocked(this.pos.x + vx, this.pos.z)) this.pos.x += vx;
      if (!this.blocked(this.pos.x, this.pos.z + vz)) this.pos.z += vz;
    }
    // ground (terrain; stand on low roofs is not needed in game mode - buildings are solid)
    const G = this.kl.groundAt(this.pos.x, this.pos.z), B = this.kl.bounds;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, B.minX + 2, B.maxX - 2); this.pos.z = THREE.MathUtils.clamp(this.pos.z, B.minZ + 2, B.maxZ - 2);
    this.vy -= 22 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= G){ this.pos.y = G; this.vy = 0; this.onGround = true; } else this.onGround = false;
    // animate
    this.phase += this.speed * dt * 2.1; const sw = Math.sin(this.phase) * Math.min(1, this.speed / 3) * (run ? 0.95 : 0.65), r = this.avatar.userData.rig;
    r.legL.rotation.x = sw; r.legR.rotation.x = -sw; r.armL.rotation.x = -sw * 0.9; r.armR.rotation.x = sw * 0.9;
    r.torso.position.y = 1.2 + Math.abs(Math.cos(this.phase)) * 0.025 * Math.min(1, this.speed / 3);
    this.avatar.position.copy(this.pos); this.avatar.rotation.y = this.heading;
  }
  // third-person camera: orbit behind the avatar, pulled in if a building is in the way
  updateCamera(dt, cam, camera){
    const t = new THREE.Vector3(this.pos.x, this.pos.y + 1.5, this.pos.z), d = this.camDist;
    let want = new THREE.Vector3(t.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * d, t.y + Math.sin(this.camPitch) * d, t.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * d);
    for (let k = 1; k >= 0.15; k -= 0.15){                                                  // shorten the boom while inside a building
      const px = t.x + (want.x - t.x) * k, pz = t.z + (want.z - t.z) * k;
      if (this.kl.buildingHeightAt(px, pz) < t.y - this.pos.y + 0.5 + (this.kl.groundAt(px, pz) - this.pos.y) || k <= 0.15){ want.set(px, t.y + (want.y - t.y) * k, pz); break; }
    }
    want.y = Math.max(want.y, this.kl.groundAt(want.x, want.z) + 0.4);
    if (this.snapCam){ this.camPos.copy(want); this.snapCam = false; } else this.camPos.lerp(want, 1 - Math.exp(-dt * 10));
    cam.position.copy(this.camPos); cam.rotation.set(0, 0, 0);
    const dir = t.clone().sub(this.camPos), yaw = Math.atan2(-dir.x, -dir.z), pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
  }
}
// drag on the 3D canvas to orbit the camera (mouse or one finger)
export function attachOrbit(canvas, player){
  const ptrs = new Map();
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, e.clientX + ',' + e.clientY); });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || !player.active) return; const [px, py] = p.split(',').map(Number);
    player.camYaw -= (e.clientX - px) * 0.006; player.camPitch = THREE.MathUtils.clamp(player.camPitch + (e.clientY - py) * 0.004, -0.2, 1.2);
    ptrs.set(e.pointerId, e.clientX + ',' + e.clientY);
  });
  const up = e => ptrs.delete(e.pointerId); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { player.camDist = THREE.MathUtils.clamp(player.camDist + e.deltaY * 0.004, 2.5, 9); }, { passive: true });
}

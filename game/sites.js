// Job-site buildings (pass B): landmark-quality dressing for the places where jobs happen, placed from real OSM footprints.
//  * Hospital Tung Shin ER (blocks 558283258/60/65): emergency canopy, ambulance bay with a parked ambulance, red cross sign, lit doors.
//  * Jalan Alor food street: stalls, plastic chairs and tables, red lanterns on strings, steam puffs (night-bright).
//  * KL Sentral taxi bay: shelter roof, queue rails, taxi sign.
// Every piece is merged into a few meshes (vertex-coloured) so each site costs ~4 draw calls. Heights are authored above local ground.
import * as THREE from 'three';

const col = h => new THREE.Color(h);
class Mesher {
  constructor(){ this.p = []; this.c = []; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(); this.v = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0); }
  box(x, y, z, w, h, d, c, ry = 0){ return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, c, ry); }
  cyl(x, y, z, r, h, c, seg = 8){ return this.add(new THREE.CylinderGeometry(r, r, h, seg), x, y, z, c, 0); }
  add(geo, x, y, z, c, ry){ const g = geo.index ? geo.toNonIndexed() : geo, p = g.getAttribute('position'); this.m.compose(this.v.set(x, y, z), this.q.setFromAxisAngle(this.Y, ry), this.s.set(1, 1, 1)); const k = col(c), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++){ v.fromBufferAttribute(p, i).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b); } return this; }
  mesh(mat){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noDrape = true; m.castShadow = true; return m; }
}
const labelTex = (txt, bg, fg, w = 512, h = 128, font = 'bold 54px system-ui') => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const vMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

export class Sites {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'JobSites'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.glow = []; this.steam = null; this.t = 0; this.stats = {}; }
  gnd(x, z){ return this.kl.groundAt(x, z); }
  build(){
    this.hospital(); this.alor(); this.sentral();
    this.stats = { meshes: this.group.children.length }; console.log('[sites]', JSON.stringify(this.stats)); return this;
  }
  // unit vector from a to b (xz)
  static dir(a, b){ const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; }

  hospital(){
    const door = this.g.interact.doors.find(d => d.job.meta.id === 'doctor')?.door; if (!door) return; const M = new Mesher(), G = new Mesher(), y = this.gnd(door.x, door.z), nx = door.nx, nz = door.nz, tx = -nz, tz = nx, ry = Math.atan2(nx, nz);
    const at = (a, b, up) => [door.x + nx * a + tx * b, y + up, door.z + nz * a + tz * b];
    // canopy: flat roof on 4 posts over the entrance, red stripe, ambulance bay marking on the ground
    let p = at(3.2, 0, 3.6); M.box(p[0], p[1], p[2], 9, 0.35, 6.4, 0xe8ebee, ry); p = at(3.2, 0, 3.95); M.box(p[0], p[1], p[2], 9.1, 0.18, 6.5, 0xd32f2f, ry);
    for (const [a, b] of [[0.4, -3.8], [0.4, 3.8], [6.0, -3.8], [6.0, 3.8]]){ p = at(a, b, 1.8); M.cyl(p[0], p[1], p[2], 0.14, 3.6, 0xcfd4d8); }
    // glass entrance + lit lintel
    p = at(-0.1, 0, 1.6); G.box(p[0], p[1], p[2], 5.2, 3.2, 0.15, 0x9fc6e0, ry); p = at(-0.05, 0, 3.4); this.sign(door, p, 'EMERGENCY', '#c62828', '#ffffff', 4.8, 1.0, ry);
    // red cross on a pole beside the door
    p = at(1.2, 5.2, 4.6); M.box(p[0], p[1], p[2], 0.2, 5.2, 0.2, 0xcfd4d8); p = at(1.2, 5.2, 7.4); M.box(p[0], p[1], p[2], 0.35, 1.7, 0.35, 0xffffff, ry); M.box(p[0], p[1], p[2], 1.7, 0.35, 0.35, 0xffffff, ry); M.box(p[0], p[1], p[2], 0.55, 1.5, 0.55, 0xd32f2f, ry); M.box(p[0], p[1], p[2], 1.5, 0.55, 0.55, 0xd32f2f, ry);
    // ambulance parked in the bay beside the canopy: body, red band, cab, lights, wheels
    const A = (a, b, up) => at(a + 3.5, b - 9.5, up); p = A(0, 0, 1.45); M.box(p[0], p[1], p[2], 2.3, 2.1, 5.6, 0xf4f4f2, ry); p = A(0, 0, 1.2); M.box(p[0], p[1], p[2], 2.34, 0.35, 5.64, 0xd32f2f, ry);
    p = A(2.0, 0, 1.0); M.box(p[0], p[1], p[2], 2.3, 1.5, 1.8, 0xf4f4f2, ry); p = A(2.0, 0, 1.6); G.box(p[0], p[1], p[2], 2.2, 0.7, 1.6, 0x2a3a48, ry); p = A(0, 0, 2.62); M.box(p[0], p[1], p[2], 1.5, 0.2, 0.3, 0x2f6fe0, ry); this.glow.push({ x: p[0], y: p[1], z: p[2], c: 0xff2a2a });
    for (const [a, b] of [[-1.9, -1.15], [-1.9, 1.15], [1.9, -1.15], [1.9, 1.15]]){ p = A(a, b, 0.4); M.cyl(p[0], p[1], p[2], 0.4, 0.3, 0x1b1c1e, 10); }
    // hazard-striped kerb along the bay, bollards
    for (let i = -3; i <= 3; i++){ p = at(8.4, i * 2.3, 0.45); M.cyl(p[0], p[1], p[2], 0.11, 0.9, i % 2 ? 0xf2c200 : 0x222222, 6); }
    // wheelchair ramp + handrail
    p = at(0.9, -3.6, 0.12); M.box(p[0], p[1], p[2], 2.0, 0.22, 3.4, 0xb9bcbf, ry); p = at(0.9, -2.0, 0.85); M.box(p[0], p[1], p[2], 0.07, 0.07, 3.4, 0x9aa0a6, ry);
    this.add(M, G, 'Hospital');
    // night glow: entrance lights
    for (const b of [-2.2, 2.2]){ const q = at(1.4, b, 3.2); this.glow.push({ x: q[0], y: q[1], z: q[2], c: 0xfff0c8, big: true }); }
  }

  sign(door, p, txt, bg, fg, w, h, ry){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: labelTex(txt, bg, fg), side: THREE.DoubleSide })); m.position.set(p[0], p[1], p[2]); m.rotation.y = ry; m.userData.noDrape = true; this.group.add(m); return m;
  }
  add(M, G, name){
    const m = M.mesh(vMat()); m.name = name; this.group.add(m);
    if (G && G.p.length){ const g = G.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.8 })); g.name = name + '_glass'; g.castShadow = false; this.group.add(g); }
  }

  alor(){
    const p = this.g.roadsForMap.find(w => w.n === 'Jalan Alor' && w.p.length >= 6); if (!p) return; const pts = []; for (let i = 0; i < p.p.length; i += 2) pts.push([p.p[i], p.p[i + 1]]);
    // resample along the street every 4.6 m, alternating sides
    const M = new Mesher(), E = new THREE.Group(); const lanterns = []; let acc = 0, side = 1, n = 0; const hw = (p.w || 7) / 2;
    for (let i = 0; i + 1 < pts.length; i++){
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Sites.dir(a, b), ry = Math.atan2(d[0], d[1]);
      for (let s = (acc % 4.6 === 0 ? 0 : 4.6 - acc % 4.6); s < L; s += 4.6){
        const cx = a[0] + d[0] * s, cz = a[1] + d[1] * s; side = -side; const ox = -d[1] * side, oz = d[0] * side, x = cx + ox * (hw + 1.1), z = cz + oz * (hw + 1.1), y = this.gnd(x, z); n++;
        // stall: counter + awning + two posts + gas bottle + a red/white canopy
        M.box(x, y + 0.5, z, 2.6, 1.0, 1.1, 0x9a9588, ry); M.box(x, y + 1.05, z, 2.7, 0.08, 1.2, 0xc8c2b4, ry);
        const canopy = [0xd32f2f, 0x2e7d32, 0xf2c200, 0x1565c0][n % 4]; M.box(x + ox * 0.5, y + 2.45, z + oz * 0.5, 3.0, 0.12, 1.5, canopy, ry); for (const q of [-1.3, 1.3]) M.cyl(x - ox * 0.2 + d[0] * q, y + 1.2, z - oz * 0.2 + d[1] * q, 0.05, 2.4, 0x8a8f94, 5);
        M.cyl(x + d[0] * 1.5, y + 0.35, z + d[1] * 1.5, 0.18, 0.7, 0x6a8f3a, 8); M.box(x, y + 1.25, z, 0.5, 0.32, 0.45, 0xd8d8d4, ry);
        // plastic tables + red/blue chairs on the street side
        for (let k = 0; k < 2; k++){ const tx = x - ox * 2.3 + d[0] * (k * 2.2 - 1.1), tz = z - oz * 2.3 + d[1] * (k * 2.2 - 1.1); M.cyl(tx, y + 0.72, tz, 0.5, 0.05, 0xeeeeee, 10); M.cyl(tx, y + 0.36, tz, 0.06, 0.72, 0x888888, 5);
          for (const [qa, qb] of [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]){ const cx2 = tx + d[0] * qa + ox * qb, cz2 = tz + d[1] * qa + oz * qb, cc = (k + n) % 2 ? 0xd32f2f : 0x2f6fe0; M.box(cx2, y + 0.44, cz2, 0.4, 0.05, 0.4, cc, ry); M.box(cx2 - d[0] * qa * 0.25 / 0.7, y + 0.7, cz2 - d[1] * qa * 0.25 / 0.7, 0.4, 0.4, 0.05, cc, ry); M.cyl(cx2, y + 0.22, cz2, 0.04, 0.44, 0x666666, 4); } }
        if (n % 2 === 0) lanterns.push([x + ox * 0.5, y + 2.7, z + oz * 0.5]);
      }
      acc += L;
    }
    // red lanterns on strings across the street every ~9 m
    const LN = new Mesher(), pairs = []; acc = 0;
    for (let i = 0; i + 1 < pts.length; i++){ const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = Sites.dir(a, b); for (let s = 3; s < L; s += 9){ const cx = a[0] + d[0] * s, cz = a[1] + d[1] * s, ox = -d[1], oz = d[0], y = this.gnd(cx, cz) + 5.2; for (let k = -2; k <= 2; k++){ const lx = cx + ox * k * (hw * 0.38), lz = cz + oz * k * (hw * 0.38); LN.add(new THREE.SphereGeometry(0.15, 8, 6), lx, y - 0.25 - Math.abs(k) * 0.05, lz, 0xe53935, 0); this.glow.push({ x: lx, y: y - 0.25, z: lz, c: 0xff5a3a }); } M.cyl(cx + ox * hw * 0.8, y - 2.4, cz + oz * hw * 0.8, 0.04, 5.2, 0x555555, 4); } }
    this.add(M, null, 'AlorStalls'); const lm = LN.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })); lm.name = 'AlorLanterns'; lm.castShadow = false; this.group.add(lm);
    // steam: a few translucent puffs that rise and fade above stalls (shader-free: scaled sprites updated per frame)
    this.steam = []; const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    lanterns.slice(0, 18).forEach((l, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false })); s.position.set(l[0], l[1] - 1.2, l[2]); s.userData = { base: l[1] - 1.2, ph: i * 1.7 }; this.group.add(s); this.steam.push(s); });
    this.stats.alorStalls = n; this.stats.alorLanterns = this.glow.filter(g => g.c === 0xff5a3a).length;
    // the street's name sign at both ends
    const e = pts[0], d0 = Sites.dir(pts[0], pts[Math.min(1, pts.length - 1)]); const sg = this.sign(null, [e[0], this.gnd(e[0], e[1]) + 5.6, e[1]], 'JALAN ALOR · 阿罗街', '#b71c1c', '#ffe9a0', 5, 1.1, Math.atan2(d0[0], d0[1])); sg.position.y = this.gnd(e[0], e[1]) + 6.4;
  }

  sentral(){
    const door = this.g.interact.doors.find(d => d.job.meta.id === 'driver')?.door; if (!door) return; const M = new Mesher(), y = this.gnd(door.x, door.z), nx = door.nx, nz = door.nz, tx = -nz, tz = nx, ry = Math.atan2(nx, nz), at = (a, b, up) => [door.x + nx * a + tx * b, y + up, door.z + nz * a + tz * b];
    let p = at(3, 0, 3.2); M.box(p[0], p[1], p[2], 10, 0.25, 4, 0x1f8a70, ry); for (const b of [-4.6, 4.6]) for (const a of [1.4, 4.6]){ p = at(a, b, 1.6); M.cyl(p[0], p[1], p[2], 0.1, 3.2, 0x4a5058, 6); }
    for (let i = -4; i <= 4; i++){ p = at(7.2, i * 1.1, 0.5); M.cyl(p[0], p[1], p[2], 0.04, 1.0, 0xb0b5ba, 5); } p = at(7.2, 0, 1.02); M.box(p[0], p[1], p[2], 9.0, 0.05, 0.05, 0xb0b5ba, ry);
    p = at(2.2, 0, 4.0); this.sign(door, p, 'TAKSI · KERETA', '#1f8a70', '#ffffff', 5.6, 0.9, ry); this.add(M, null, 'SentralBay');
  }
  update(dt, night){
    this.t += dt;
    if (this.steam) for (const s of this.steam){ const k = ((this.t * 0.35 + s.userData.ph) % 3) / 3; s.position.y = s.userData.base + k * 2.6; s.scale.setScalar(0.9 + k * 2.4); s.material.opacity = Math.sin(k * Math.PI) * 0.35 * (night ? 1.2 : 0.8); }
  }
}

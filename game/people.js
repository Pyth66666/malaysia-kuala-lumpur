// Pedestrians: who is where (game/crowd.js draws them; the plain figures here stand in until its files have loaded). They walk along real footways (the walk graph), with a walk cycle done in the
// vertex shader (legs/arms swing from a per-instance phase), so thousands cost 2 draw calls. Density is higher near Bukit Bintang,
// Jalan Alor (more at night), KL Sentral and the dressed entrances. People are re-spawned around the camera as it moves.
import * as THREE from 'three';
import { RoadGraph } from './route.js';
import { CITY } from './cities.js';
import { Crowd } from './crowd.js';
import { phaseAt } from './street.js';
import { LITE } from '../render/util.js';

const HOT = CITY.crowds;
const COUNT = { low: 90, medium: 220, high: 420 };
const COLS = [0xd94f4f, 0x3a7bd5, 0xf2c14e, 0x4fb286, 0xb36bd1, 0xe98a3c, 0xeeeeee, 0x2f3a4a, 0x8a5a3a, 0x5fa8a0];
const SKIN = [0xf1c8a0, 0xd9a273, 0xb67b50, 0x8a5a3a, 0xe8b88e];

function figureGeometry(){
  // one merged mesh: attribute `part` 0=body 1=legL 2=legR 3=armL 4=armR (swing pivots) and `col` (0=shirt,1=pants,2=skin,3=hair)
  const P = [], Cs = [], Pt = []; const add = (geo, x, y, z, part, c) => { const g = geo.toNonIndexed(), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++){ P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); Pt.push(part); Cs.push(c); } };
  add(new THREE.BoxGeometry(0.42, 0.56, 0.24), 0, 1.18, 0, 0, 0); add(new THREE.BoxGeometry(0.15, 0.82, 0.16), -0.11, 0.41, 0, 1, 1); add(new THREE.BoxGeometry(0.15, 0.82, 0.16), 0.11, 0.41, 0, 2, 1);
  add(new THREE.BoxGeometry(0.1, 0.52, 0.11), -0.27, 1.2, 0, 3, 0); add(new THREE.BoxGeometry(0.1, 0.52, 0.11), 0.27, 1.2, 0, 4, 0); add(new THREE.SphereGeometry(0.14, 6, 5), 0, 1.65, 0, 0, 2); add(new THREE.SphereGeometry(0.15, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), 0, 1.69, 0, 0, 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(Pt, 1)); g.setAttribute('cid', new THREE.Float32BufferAttribute(Cs, 1)); g.computeVertexNormals(); return g;
}

// nobody walks on a motorway: cut footpaths where they run onto one at the same level
function offMotorway(ways){ const C = 40, G = new Map(), out = [], hit = (x, z, y) => (G.get(Math.floor(x / C) * 65536 + Math.floor(z / C)) ?? []).some(([ax, az, dx, dz, h, H]) => { if (Math.abs(H - y) > 3) return false; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * t - x, az + dz * t - z) < h + .6; });
  for (const w of ways) if (/^motorway/.test(w.h) && !w.t) for (let p = w.p, i = 0; i + 3 < p.length; i += 2){ const h = (w.w || 7) / 2, R = h + 1, o = [p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1], h, w.y ? (w.y[i / 2] + w.y[i / 2 + 1]) / 2 : 0]; for (let a = Math.floor((Math.min(p[i], p[i + 2]) - R) / C); a <= Math.floor((Math.max(p[i], p[i + 2]) + R) / C); a++) for (let b = Math.floor((Math.min(p[i + 1], p[i + 3]) - R) / C); b <= Math.floor((Math.max(p[i + 1], p[i + 3]) + R) / C); b++){ const k = a * 65536 + b, l = G.get(k); l ? l.push(o) : G.set(k, [o]); } }
  for (const w of ways){ if (/^motorway/.test(w.h)) continue; const p = w.p; let from = 0, cut = false; const give = to => { if (to - from >= 2) out.push(cut || to < p.length ? { ...w, p: p.slice(from, to + 2), y: w.y?.slice(from / 2, to / 2 + 1) } : w); };
    for (let i = 0; i + 3 < p.length; i += 2){ const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]), n = Math.max(1, Math.ceil(L / 5)), ya = w.y?.[i / 2] ?? 0, yb = w.y?.[i / 2 + 1] ?? 0; let bad = false; for (let k = 0; k <= n && !bad; k++) bad = hit(p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n, ya + (yb - ya) * k / n); if (bad){ if (i > from) give(i); from = i + 2; cut = true; } } if (from + 2 < p.length) give(p.length - 2); }
  return out; }
// The net from render/streets.js in the shape of a walk graph: pavements and footpaths, over the street only at crossings.
export class WalkNet {
  constructor(S){ this.S = S; this.nodes = Array.from(S.wx, (x, i) => ({ x, z: S.wz[i], y: 0 })); this.adj = new Proxy([], { get: (t, i) => t[i] ??= Array.from({ length: S.first[+i + 1] - S.first[i] }, (_, k) => ({ to: S.to[S.first[i] + k], via: S.via[S.first[i] + k] })) }); }
  nearest(x, z, r = 60){ return this.S.nearest(x, z, r); }
}
export class People {
  constructor(game){ this.g = game; this.kl = game.kl; this.walk = null; this.list = []; this.center = [1e9, 1e9]; this.mesh = null; this.stats = {}; this.t = 0; this.crossing = []; }
  build(){
    const S = !this.kl.playing && this.g.streets; this.net = !!S; this.walk = S ? new WalkNet(S) : new RoadGraph({ ways: offMotorway(this.g.roadsForMap) }, 'walk');
    const geo = figureGeometry(); const N = COUNT.high; geo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(N), 1)); geo.setAttribute('shirt', new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('skin', new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('pants', new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('moving', new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }); const T = this; mat.userData.uTime = { value: 0 };
    mat.onBeforeCompile = sh => { sh.uniforms.uTime = mat.userData.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute float cid; attribute float seed; attribute float moving; attribute vec3 shirt; attribute vec3 skin; attribute vec3 pants; uniform float uTime; varying vec3 vCol;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float ph = uTime * 7.0 * (0.8 + seed * 0.4) + seed * 40.0, sw = sin(ph) * 0.65 * moving;
if (part > 0.5 && part < 1.5){ transformed.y -= 0.82; float a = sw; transformed = vec3(transformed.x, transformed.y * cos(a) - transformed.z * sin(a), transformed.y * sin(a) + transformed.z * cos(a)); transformed.y += 0.82; }
if (part > 1.5 && part < 2.5){ transformed.y -= 0.82; float a = -sw; transformed = vec3(transformed.x, transformed.y * cos(a) - transformed.z * sin(a), transformed.y * sin(a) + transformed.z * cos(a)); transformed.y += 0.82; }
if (part > 2.5 && part < 3.5){ transformed.y -= 1.46; float a = -sw * 0.8; transformed = vec3(transformed.x, transformed.y * cos(a) - transformed.z * sin(a), transformed.y * sin(a) + transformed.z * cos(a)); transformed.y += 1.46; }
if (part > 3.5){ transformed.y -= 1.46; float a = sw * 0.8; transformed = vec3(transformed.x, transformed.y * cos(a) - transformed.z * sin(a), transformed.y * sin(a) + transformed.z * cos(a)); transformed.y += 1.46; }
vCol = cid < 0.5 ? shirt : (cid < 1.5 ? pants : (cid < 2.5 ? skin : vec3(0.1, 0.08, 0.07)));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCol;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCol;'); };
    this.mesh = new THREE.InstancedMesh(geo, mat, N); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.userData.noDrape = true; this.mesh.castShadow = false; this.kl.scene.add(this.mesh); this.geo = geo;
    // the real-looking people take over once their files are here (phones fetch four of the eight)
    this.crowd = new Crowd(this.kl.scene); const L = this.kl.three, at = this.kl.camera.position; this.lens = { position: at, getWorldDirection: v => L.getWorldDirection(v) }; this.crowd.load(LITE ? 4 : 8).then(c => { if (c.kinds.length) this.mesh.visible = false; });
    this.stats = { built: true }; return this;
  }
  density(x, z, night){ let d = 0.25; for (const h of HOT){ const k = Math.hypot(x - h.x, z - h.z); if (k < h.r) d = Math.max(d, h.w * (1 - k / h.r * 0.6) * (night && h.night ? h.night : 1)); } for (const f of Object.values(this.g.doors)){ const k = Math.hypot(x - f.x, z - f.z); if (k < 120) d = Math.max(d, 2.0); } return d; }
  spawn(px, pz){
    const night = !!this.kl.getState().night, q = this.g.quality, N = COUNT[q] ?? 220, W = this.walk, R = Math.random, list = []; let tries = 0;
    while (list.length < N && tries++ < N * 12){
      const a = R() * 6.283, d = 12 + Math.sqrt(R()) * 170, x = px + Math.cos(a) * d, z = pz + Math.sin(a) * d; if (R() > this.density(x, z, night) / 3.2) continue;
      const n = W.nearest(x, z, 60); if (n < 0) continue; const nd = W.nodes[n]; if (this.net && !(W.S.first[n + 1] > W.S.first[n])) continue; if (Math.hypot(nd.x - x, nd.z - z) > 40) continue;
      list.push({ node: n, prev: -1, x: nd.x, z: nd.z, y: nd.y || 0, tx: nd.x, tz: nd.z, speed: 1.0 + R() * 0.8, seed: R(), wait: R() < 0.15 ? R() * 6 : 0, side: .15 + R() * .5, over: 0, late: 0, col: COLS[R() * COLS.length | 0], pants: [0x2b3a55, 0x3a3a3a, 0x6a5a48, 0x24303f, 0x7a2f2f][R() * 5 | 0], skin: SKIN[R() * SKIN.length | 0], yaw: R() * 6.28 });
    }
    this.list = list; const g = this.geo, c = new THREE.Color();
    list.forEach((p, i) => { g.getAttribute('seed').setX(i, p.seed); c.setHex(p.col); g.getAttribute('shirt').setXYZ(i, c.r, c.g, c.b); c.setHex(p.pants); g.getAttribute('pants').setXYZ(i, c.r, c.g, c.b); c.setHex(p.skin); g.getAttribute('skin').setXYZ(i, c.r, c.g, c.b); });
    for (const a of ['seed', 'shirt', 'pants', 'skin']) g.getAttribute(a).needsUpdate = true; this.mesh.count = list.length; this.center = [px, pz];
    this.stats = { people: list.length, night, quality: q }; console.log('[people]', JSON.stringify(this.stats));
  }
  // may this person step onto crossing c now? At lights: while the traffic there has red for long enough. Elsewhere: when no car is close, or after a short wait (the cars then stop).
  mayCross(c, p){
    const S = this.g.street; if (!S) return false; const now = performance.now() / 1000;
    if (c.k === 2 && c.lights === undefined){ const ux = (c.bx - c.ax) / c.len, uz = (c.bz - c.az) / c.len, mx = (c.ax + c.bx) / 2, mz = (c.az + c.bz) / 2; c.lights = S.heads.filter(h => Math.hypot(h.jx - mx, h.jz - mz) < 34 && Math.abs(h.fx * ux + h.fz * uz) < .6).sort((a, b) => Math.hypot(a.jx - mx, a.jz - mz) - Math.hypot(b.jx - mx, b.jz - mz)).slice(0, 2); }
    if (c.lights?.length) return c.lights.every(h => phaseAt(h.axis, now + .3, h.off) === 'r' && phaseAt(h.axis, now + Math.min(13, c.len / 1.75), h.off) === 'r');
    if (p.late > (c.k ? 3 : 6)) return true; const mx = (c.ax + c.bx) / 2, mz = (c.az + c.bz) / 2;
    return !this.kl.traffic.list.some(q => { const dx = mx - q.x, dz = mz - q.z, d = Math.hypot(dx, dz); return q.v > 1 && d < 8 + q.v * 3 && dx * q.fx + dz * q.fz > -3; });
  }
  update(dt, px, pz){
    this.crossing.length = 0;
    if (!this.mesh) return; this.t += dt; this.mesh.material.userData.uTime.value = this.t;
    if (Math.hypot(px - this.center[0], pz - this.center[1]) > 90 || this.list.length === 0) this.spawn(px, pz);
    const W = this.walk, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), mv = this.geo.getAttribute('moving'), gnd = this.kl.groundAt;
    const F = this.kl.fear;      // {x, z, r}: what everybody runs away from (kaiju/play.js)
    for (let i = 0; i < this.list.length; i++){
      const p = this.list[i], run = F && Math.hypot(p.x - F.x, p.z - F.z) < F.r; if (run) p.wait = 0;
      if (p.wait > 0){ p.wait -= dt; mv.setX(i, 0); }
      else {
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
        if (d < 0.4){ const adj = W.adj[p.node].filter(e => e.to !== p.prev); const e = run ? W.adj[p.node].reduce((a, b) => { const s = q => { const n = W.nodes[q.to]; return Math.hypot(n.x - F.x, n.z - F.z) + (q.to === p.prev ? -30 : 0); }; return !a || s(b) > s(a) ? b : a; }, null) : adj.length ? adj[Math.random() * adj.length | 0] : W.adj[p.node][0]; if (!e){ p.wait = 3; } else if (e.via && e.via !== p.over && !run && !this.mayCross(W.S.cross[e.via - 1], p)){ p.late += .35; p.wait = .35; const c = W.S.cross[e.via - 1], n = W.nodes[e.to]; p.yaw = Math.atan2(n.x - p.x, n.z - p.z); void c; } else { p.late = 0; p.over = e.via ?? 0; p.prev = p.node; p.node = e.to; const n = W.nodes[e.to]; p.tx = n.x; p.tz = n.z; p.y = n.y || 0; if (this.net){ const b = W.nodes[p.prev], L = Math.hypot(n.x - b.x, n.z - b.z) || 1, o = p.over ? p.side * 2.2 : p.side; p.tx += (n.z - b.z) / L * o; p.tz -= (n.x - b.x) / L * o; } if (!p.over && Math.random() < (this.net ? .006 : .04)) p.wait = 2 + Math.random() * 6; } }
        else { const k = Math.min(d, (p.over ? Math.max(p.speed, 1.55) : p.speed) * (run ? 2.4 : 1) * dt) / d; if (p.over) this.crossing.push(Object.assign(p.step ??= {}, { x: p.x, z: p.z, h: gnd(p.x, p.z), vx: dx / d * 1.6, vz: dz / d * 1.6 })); p.x += dx * k; p.z += dz * k; const want = Math.atan2(dx, dz); let a = want - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); p.yaw += a * Math.min(1, dt * 8); }
        mv.setX(i, 1);
      }
      if (this.net && !p.over) p.y = this.g.streets.on(p.x, p.z) ? .27 : .06; else if (this.net) p.y = .12;
      Q.setFromAxisAngle(Y, p.yaw); M.compose(P.set(p.x, gnd(p.x, p.z) + p.y, p.z), Q, S); this.mesh.setMatrixAt(i, M);
    }
    this.mesh.instanceMatrix.needsUpdate = true; mv.needsUpdate = true;
    if (!this.crowd.game){ const h = this.lens.position.y - gnd(px, pz); this.crowd.update(dt, h < 160 ? this.list : [], this.lens, gnd); }      // the kaiju game moves its own crowd
  }
}

// Ground layer (roads + land): detailed procedural textures with world-space colour variation (no visible tiling),
// pavements + kerbs along every ground road (cut away at junctions), edge lines + lane dashes, street trees.
// All geometry is merged: 3 road meshes + 1 instanced tree mesh. Authored from kl_roads.json; heights = groundAt + way height.
import * as THREE from 'three';

const rngSeed = s => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const cv = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(rep, rep); return t; };
const bumpOf = c => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
function wrapDraw(n, x, y, r, f){ for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) if (x + dx > -r && x + dx < n + r && y + dy > -r && y + dy < n + r) f(x + dx, y + dy); }

export function asphaltCanvas(N = 512){
  const c = cv(N), g = c.getContext('2d'), R = rngSeed(11); g.fillStyle = '#3b3d41'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 46; i++){ const x = R() * N, y = R() * N, r = 30 + R() * 90, dark = R() < 0.5; wrapDraw(N, x, y, r, (px, py) => { const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, dark ? 'rgba(20,21,24,.22)' : 'rgba(95,97,102,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); }); }
  for (let i = 0; i < 11000; i++){ const v = 38 + R() * 80 | 0, s = R() < 0.1 ? 3 : R() < 0.5 ? 2 : 1; g.fillStyle = `rgba(${v},${v},${v + 4},${0.25 + R() * 0.45})`; const x = R() * N, y = R() * N; wrapDraw(N, x, y, 4, (px, py) => g.fillRect(px, py, s, s)); }
  g.lineCap = 'round'; for (let i = 0; i < 16; i++){ let x = R() * N, y = R() * N, a = R() * 6.28; g.strokeStyle = `rgba(12,12,14,${0.35 + R() * 0.3})`; g.lineWidth = 0.6 + R() * 1.1; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++){ a += (R() - 0.5) * 1.1; x += Math.cos(a) * (8 + R() * 14); y += Math.sin(a) * (8 + R() * 14); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 6; i++){ const w = 50 + R() * 110, h = 40 + R() * 90, x = R() * (N - w), y = R() * (N - h); g.fillStyle = R() < 0.6 ? 'rgba(18,19,21,.2)' : 'rgba(70,72,76,.14)'; g.fillRect(x, y, w, h); }
  return c;
}
export function pavingCanvas(N = 256){          // 4 m of 0.5 m paving slabs
  const c = cv(N), g = c.getContext('2d'), R = rngSeed(23), T = N / 8; g.fillStyle = '#74706a'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++){ const v = 168 + R() * 34 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(i * T + 1.5, j * T + 1.5, T - 3, T - 3); }
  for (let i = 0; i < 3500; i++){ const v = 120 + R() * 90 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 10},${0.18 + R() * 0.3})`; g.fillRect(R() * N, R() * N, 1, 1); }
  for (let i = 0; i < 5; i++){ const x = R() * N, y = R() * N, r = 12 + R() * 26; wrapDraw(N, x, y, r, (px, py) => { const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(60,52,40,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); }); }
  return c;
}
export function concreteCanvas(N = 512){          // 8 m of cast concrete: 4 m slabs with joints
  const c = cv(N), g = c.getContext('2d'), R = rngSeed(37); g.fillStyle = '#b4b0a6'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 40; i++){ const x = R() * N, y = R() * N, r = 25 + R() * 80, d = R() < 0.55; wrapDraw(N, x, y, r, (px, py) => { const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, d ? 'rgba(90,84,74,.16)' : 'rgba(215,212,200,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); }); }
  for (let i = 0; i < 9000; i++){ const v = 130 + R() * 90 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 9},${0.15 + R() * 0.3})`; g.fillRect(R() * N, R() * N, 1 + (R() < 0.15), 1); }
  g.fillStyle = 'rgba(70,66,58,.35)'; for (const p of [0, N / 4, N / 2, N * 0.75]){ g.fillRect(p - 0.75, 0, 1.5, N); g.fillRect(0, p - 0.75, N, 1.5); }
  g.lineWidth = 0.6; for (let i = 0; i < 3; i++){ let x = R() * N, y = R() * N, a = R() * 6.28; g.strokeStyle = 'rgba(60,56,50,.22)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++){ a += (R() - 0.5); x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); } g.stroke(); }
  return c;
}
export function grassCanvas(N = 256){             // 6 m of lawn with mottling, blades, clover and dry patches
  const c = cv(N), g = c.getContext('2d'), R = rngSeed(53); g.fillStyle = '#4b8c3a'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 38; i++){ const x = R() * N, y = R() * N, r = 20 + R() * 60, k = R(); wrapDraw(N, x, y, r, (px, py) => { const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, k < 0.4 ? 'rgba(30,80,24,.3)' : k < 0.8 ? 'rgba(110,160,60,.25)' : 'rgba(160,150,70,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); }); }
  for (let i = 0; i < 5200; i++){ const s = 40 + R() * 70, x = R() * N, y = R() * N; g.strokeStyle = `rgba(${s * 0.55 | 0},${s + 60 | 0},${s * 0.4 | 0},${0.35 + R() * 0.4})`; g.lineWidth = 1; wrapDraw(N, x, y, 8, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 5, py - 3 - R() * 5); g.stroke(); }); }
  for (let i = 0; i < 90; i++){ g.fillStyle = R() < 0.5 ? 'rgba(235,235,225,.75)' : 'rgba(250,224,90,.7)'; g.fillRect(R() * N, R() * N, 1.5, 1.5); }
  return c;
}

// world-space low-frequency tint so big flat areas never look like a repeating tile
export function tintMaterial(m, amp = 0.3, base = 0.85, tint = [1, 1, 1]){
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;
float kh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1.0, 0.0)), f.x), mix(kh(i + vec2(0.0, 1.0)), kh(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float tn = kn(vWP.xz / 41.0) * 0.55 + kn(vWP.xz / 11.0) * 0.3 + kn(vWP.xz / 2.7) * 0.15;
diffuseColor.rgb *= (${base.toFixed(3)} + ${amp.toFixed(3)} * tn) * vec3(${tint.map(v => v.toFixed(3)).join(',')});`);
  };
  m.customProgramCacheKey = () => 'tint' + amp + base + tint.join();
  return m;
}

const SW = { motorway: 0, trunk: 3, primary: 3.2, secondary: 3, tertiary: 2.6, residential: 2.1, unclassified: 2.0, living_street: 2.2, trunk_link: 0, primary_link: 0, secondary_link: 0, tertiary_link: 0, motorway_link: 0 };
const KEY = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);

export class GroundLayer {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'GroundLayer'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.stats = {}; }
  dispose(){ for (const m of [...this.group.children]){ this.group.remove(m); m.geometry?.dispose(); m.material?.dispose?.(); } }
  build(){
    const t0 = performance.now(), kl = this.kl, gnd = kl.groundAt, low = (this.g.state.s.settings.quality === 'low');
    // ---------- materials for the existing meshes
    const M = kl.meshes ?? {}; const asph = asphaltCanvas(low ? 256 : 512), asphT = tex(asph); asphT.repeat.set(1, 1);
    if (M.roadMesh){
      const m = M.roadMesh.material; m.map = asphT; m.bumpMap = bumpOf(asph); m.bumpScale = 1.6; m.roughness = 0.92; tintMaterial(m, 0.22, 0.9); m.needsUpdate = true;
      const geo = M.roadMesh.geometry, p = geo.getAttribute('position'), uv = geo.getAttribute('uv'), col = geo.getAttribute('color');
      for (let i = 0; i < p.count; i++){ uv.setXY(i, p.getX(i) / 7, p.getZ(i) / 7); if (col){ const v = col.getX(i); const k = v < 0.5 ? 1.0 : 0.88; col.setXYZ(i, k, k, k); } }
      uv.needsUpdate = true; if (col) col.needsUpdate = true;
    }
    if (M.ground){ const c = concreteCanvas(low ? 256 : 512), m = M.ground.material; m.color.set(0xffffff); m.map = tex(c); m.map.repeat.set(1, 1); m.bumpMap = bumpOf(c); m.bumpScale = 0.9; tintMaterial(m, 0.28, 0.84); m.needsUpdate = true;
      const geo = M.ground.geometry, p = geo.getAttribute('position'), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++){ uv[i * 2] = p.getX(i) / 8; uv[i * 2 + 1] = p.getZ(i) / 8; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    if (M.greenMesh){ const c = grassCanvas(low ? 128 : 256), m = M.greenMesh.material; m.map = tex(c); m.map.repeat.set(1, 1); m.bumpMap = bumpOf(c); m.bumpScale = 1.2; tintMaterial(m, 0.5, 0.78, [0.97, 1.03, 0.9]); m.needsUpdate = true;
      const geo = M.greenMesh.geometry, p = geo.getAttribute('position'), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++){ uv[i * 2] = p.getX(i) / 6; uv[i * 2 + 1] = p.getZ(i) / 6; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }

    // ---------- road furniture from the road data
    const ways = this.g.roadsForMap.filter(w => !w.t && SW[w.h] !== undefined && (w.w || 6) >= 5 && (w.p.length >= 4) && Math.max(...(w.y ?? [0])) < 0.6 && w.h !== 'service');
    // junctions: vertices shared by 3+ distinct neighbours, over ALL drivable ways (so service roads cut pavements too)
    const nb = new Map(), jr = new Map();
    for (const w of this.g.roadsForMap){ if (w.t || SW[w.h] === undefined && w.h !== 'service') continue; const p = w.p, n = p.length / 2;
      for (let i = 0; i < n; i++){ const k = KEY(p[2 * i], p[2 * i + 1]); let s = nb.get(k); if (!s){ s = { nei: new Set(), x: p[2 * i], z: p[2 * i + 1], r: 0 }; nb.set(k, s); } if (i > 0) s.nei.add(KEY(p[2 * i - 2], p[2 * i - 1])); if (i < n - 1) s.nei.add(KEY(p[2 * i + 2], p[2 * i + 3])); s.r = Math.max(s.r, (w.w || 6) / 2); } }
    const jgrid = new Map(); let nj = 0;
    for (const s of nb.values()){ if (s.nei.size < 3) continue; nj++; const r = Math.min(15, Math.max(4.5, s.r + 2.2)), k = Math.floor(s.x / 24) + ',' + Math.floor(s.z / 24); (jgrid.get(k) ?? jgrid.set(k, []).get(k)).push([s.x, s.z, r * r]); }
    const inJ = (x, z) => { const gx = Math.floor(x / 24), gz = Math.floor(z / 24); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of jgrid.get((gx + a) + ',' + (gz + b)) ?? []) if ((x - j[0]) ** 2 + (z - j[1]) ** 2 < j[2]) return true; return false; };

    const sw = { p: [], uv: [] }, kb = { p: [] }, ln = { p: [] }, treeAt = [];
    const quad = (o, a, b, c, d) => o.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    let sAcc, segs = 0;
    for (const w of ways){
      const P = w.p, n = P.length / 2, half = (w.w || 6) / 2, Y = w.y ?? null, swd = SW[w.h] || 2, big = w.h === 'primary' || w.h === 'secondary' || w.h === 'trunk' || w.h === 'tertiary';
      const nx = new Float32Array(n), nz = new Float32Array(n), segN = [];
      for (let i = 0; i < n - 1; i++){ const dx = P[2 * i + 2] - P[2 * i], dz = P[2 * i + 3] - P[2 * i + 1], L = Math.hypot(dx, dz) || 1; segN.push([-dz / L, dx / L]); }
      for (let i = 0; i < n; i++){ const a = segN[Math.max(0, i - 1)], b = segN[Math.min(n - 2, i)]; let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const c = Math.max(0.5, x * b[0] + z * b[1]); nx[i] = x / c; nz[i] = z / c; }
      sAcc = 0;
      for (let i = 0; i < n - 1; i++){
        const ax = P[2 * i], az = P[2 * i + 1], bx = P[2 * i + 2], bz = P[2 * i + 3], L = Math.hypot(bx - ax, bz - az); if (L < 0.5){ continue; }
        const ay = (Y ? Y[i] : 0), by = (Y ? Y[i + 1] : 0);
        // keep-intervals of this segment outside junction discs (sample every ~1.5 m)
        const K = Math.max(2, Math.ceil(L / 1.5)), keep = []; let st = -1;
        for (let k = 0; k <= K; k++){ const t = k / K, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ok = !inJ(x, z); if (ok && st < 0) st = t; if ((!ok || k === K) && st >= 0){ const en = ok ? t : (k - 1) / K; if (en - st > 0.5 / L) keep.push([st, en]); st = -1; } }
        const at = (t, side, off) => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t, mx = nx[i] + (nx[i + 1] - nx[i]) * t, mz = nz[i] + (nz[i + 1] - nz[i]) * t, y = gnd(x, z) + ay + (by - ay) * t; return [x + mx * off * side, y, z + mz * off * side]; };
        for (const [t0, t1] of keep){
          for (const side of [1, -1]){
            const e0 = at(t0, side, half), e1 = at(t1, side, half), o0 = at(t0, side, half + swd), o1 = at(t1, side, half + swd);
            const r0 = [e0[0], e0[1] + 0.1, e0[2]], r1 = [e1[0], e1[1] + 0.1, e1[2]], T = 0.26;
            const top = v => [v[0], v[1] + T, v[2]];
            // pavement top (uv: along road / across road in 3 m tiles)
            const u0 = (sAcc + t0 * L) / 3, u1 = (sAcc + t1 * L) / 3, vv = swd / 3; const A = top(e0), B = top(e1), C = top(o1), D = top(o0);
            sw.p.push(...A, ...B, ...C, ...A, ...C, ...D); const flip = side > 0 ? 1 : 0;
            sw.uv.push(u0, 0, u1, 0, u1, vv, u0, 0, u1, vv, u0, vv);
            // kerb face (road edge up to pavement) + a thin kerb-stone top strip
            quad(kb, r0, r1, B, A);
            // outer drop so the slab has an edge
            quad(kb, [o0[0], o0[1] + T, o0[2]], [o1[0], o1[1] + T, o1[2]], [o1[0], o1[1] - 0.15, o1[2]], [o0[0], o0[1] - 0.15, o0[2]]);
            // edge line on the carriageway
            if ((w.w || 6) >= 8){ const l0 = at(t0, side, half - 0.35), l1 = at(t1, side, half - 0.35), m0 = at(t0, side, half - 0.5), m1 = at(t1, side, half - 0.5); const up = 0.135; quad(ln, [l0[0], l0[1] + up, l0[2]], [l1[0], l1[1] + up, l1[2]], [m1[0], m1[1] + up, m1[2]], [m0[0], m0[1] + up, m0[2]]); }
          }
          // lane dividers (3 m dashes every 9 m) on wide roads
          if (!low && (w.w || 6) >= 12 && big){
            for (let d = Math.ceil((sAcc + t0 * L) / 9) * 9; d < sAcc + t1 * L; d += 9){ const ta = (d - sAcc) / L, tb = Math.min(t1, (d + 3 - sAcc) / L); if (ta < t0 || tb <= ta) continue; for (const off of [-(half / 2), half / 2]){ const a0 = at(ta, 1, off - 0.07), a1 = at(tb, 1, off - 0.07), b0 = at(ta, 1, off + 0.07), b1 = at(tb, 1, off + 0.07); quad(ln, [a0[0], a0[1] + 0.135, a0[2]], [a1[0], a1[1] + 0.135, a1[2]], [b1[0], b1[1] + 0.135, b1[2]], [b0[0], b0[1] + 0.135, b0[2]]); } }
          }
          // street trees every ~17 m along the pavement
          if (!low && swd >= 2.4 && (w.w || 6) >= 6){ for (let d = Math.ceil((sAcc + t0 * L) / 17) * 17; d < sAcc + t1 * L; d += 17){ const tt = (d - sAcc) / L, side = ((d / 17 | 0) & 1) ? 1 : -1, q = at(tt, side, half + swd * 0.55); const hsh = Math.abs(Math.sin(d * 12.9898 + i * 78.233)) * 43758.5453 % 1; if (hsh < 0.62) treeAt.push([q[0], q[1] + 0.26, q[2], hsh]); } }
        }
        sAcc += L; segs++;
      }
    }
    const geoOf = (o, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
    const pavC = pavingCanvas(low ? 128 : 256), pav = new THREE.Mesh(geoOf(sw, sw.uv), tintMaterial(new THREE.MeshStandardMaterial({ map: tex(pavC), bumpMap: bumpOf(pavC), bumpScale: 1.0, roughness: 0.93, side: THREE.DoubleSide }), 0.3, 0.82));
    const kerb = new THREE.Mesh(geoOf(kb), new THREE.MeshStandardMaterial({ color: 0x9d9a92, roughness: 0.95, side: THREE.DoubleSide }));
    const lines = new THREE.Mesh(geoOf(ln), new THREE.MeshStandardMaterial({ color: 0xeeeee6, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    for (const m of [pav, kerb, lines]){ m.receiveShadow = true; m.userData.noDrape = true; m.frustumCulled = false; this.group.add(m); }

    // ---------- street trees (instanced, ~60 triangles each)
    let nt = 0;
    if (treeAt.length){
      const bh = kl.buildingHeightAt, ok = treeAt.filter(t => bh(t[0], t[2]) < 2.2 && bh(t[0] + 2.5, t[2]) < 2.2 && bh(t[0] - 2.5, t[2]) < 2.2 && bh(t[0], t[2] + 2.5) < 2.2 && bh(t[0], t[2] - 2.5) < 2.2 && !inJ(t[0], t[2])).slice(0, low ? 1500 : 3000);
      const parts = [], add = (geo, c) => { const n = geo.getAttribute('position').count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++){ col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; } geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); parts.push(geo.toNonIndexed()); };
      add(new THREE.CylinderGeometry(0.14, 0.22, 3.0, 5).translate(0, 1.5, 0), [0.32, 0.22, 0.14]);
      add(new THREE.IcosahedronGeometry(1.9, 0).scale(1, 0.85, 1).translate(0, 4.0, 0), [0.32, 0.55, 0.22]);
      add(new THREE.IcosahedronGeometry(1.35, 0).translate(0.9, 3.3, 0.4), [0.38, 0.62, 0.26]);
      const tot = parts.reduce((a, g) => a + g.getAttribute('position').count, 0), P = new Float32Array(tot * 3), C = new Float32Array(tot * 3); let o = 0;
      for (const g of parts){ P.set(g.getAttribute('position').array, o * 3); C.set(g.getAttribute('color').array, o * 3); o += g.getAttribute('position').count; }
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(P, 3)); tg.setAttribute('color', new THREE.BufferAttribute(C, 3)); tg.computeVertexNormals();
      const im = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), ok.length), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), Yv = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
      ok.forEach((t, i) => { const s = 0.75 + t[3] * 0.9; Q.setFromAxisAngle(Yv, t[3] * 40); Mx.compose(Pv.set(t[0], t[1], t[2]), Q, S.set(s, s * (0.9 + t[3] * 0.3), s)); im.setMatrixAt(i, Mx); const k = 0.82 + (t[3] * 7 % 1) * 0.4; im.setColorAt(i, col.setRGB(k, k + 0.05, k * 0.92)); });
      im.castShadow = true; im.frustumCulled = false; im.userData.noDrape = true; this.group.add(im); nt = ok.length;
    }
    this.stats = { waysWithPavement: ways.length, junctions: nj, pavementTris: sw.p.length / 9, kerbTris: kb.p.length / 9, lineTris: ln.p.length / 9, streetTrees: nt, ms: Math.round(performance.now() - t0) };
    console.log('[ground]', this.stats); return this.stats;
  }
}

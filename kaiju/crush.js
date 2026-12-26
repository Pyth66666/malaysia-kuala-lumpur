// Buildings and raised roads that fall. A map of the city (when each spot gave way, and the ground height there) is read by the vertex
// shader of everything that can fall, so nothing in memory has to change; the cat's world loses the same solids.
import * as THREE from 'three';

const half = THREE.DataUtils.toHalfFloat;
export class Crush {
  constructor(kl, world, { cx = -1000, cz = 700, size = 4096, px = 2048 } = {}){
    this.kl = kl; this.w = world; this.n = px; this.m = size / px; this.x0 = cx - size / 2; this.z0 = cz - size / 2; this.size = size; this.time = { value: 0 }; this.tex = new THREE.DataTexture(new Uint16Array(px * px * 2), px, px, THREE.RGFormat, THREE.HalfFloatType); this.tex.needsUpdate = true; this.fallen = 0; this.mats = new Set();
    this.uniforms = { uCrush: { value: this.tex }, uCrushT: this.time, uCrushAt: { value: new THREE.Vector3(this.x0, this.z0, 1 / size) } }; this.depth = this.patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  }
  inside(x, z, e = 60){ return x > this.x0 + e && z > this.z0 + e && x < this.x0 + this.size - e && z < this.z0 + this.size - e; }
  patch(m){
    if (this.mats.has(m) || m.isShaderMaterial) return m; this.mats.add(m); const old = m.onBeforeCompile, own = m.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey, ck = m.customProgramCacheKey, key = () => own ? ck.call(m) : String(old); m.onBeforeCompile = (sh, r) => { old?.call(m, sh, r); Object.assign(sh.uniforms, this.uniforms); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform sampler2D uCrush; uniform float uCrushT; uniform vec3 uCrushAt;
float crushDrop(vec3 p){ vec2 q = (p.xz - uCrushAt.xy) * uCrushAt.z; if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return 0.0; vec4 c = texelFetch(uCrush, ivec2(q * vec2(textureSize(uCrush, 0))), 0); if (c.r <= 0.0) return 0.0; float t = max(0.0, uCrushT - c.r - .12), h = p.y - c.g; if (h < 1.6) return 0.0; float r = fract(sin(dot(floor(p.xz * 1.7), vec2(12.99, 78.23))) * 43758.5); return max(-4.6 * t * t - t, .25 + r * 2.6 - h); }`)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
{ vec4 cw = modelMatrix * mvPosition; cw.y += crushDrop(cw.xyz); mvPosition = viewMatrix * cw; }
gl_Position = projectionMatrix * mvPosition;`); }; m.customProgramCacheKey = () => key() + '|crush'; m.needsUpdate = true; return m;
  }
  // every mesh under o gives way with the map
  take(o){ o?.traverse?.(m => { if (!m.isMesh) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => this.patch(x)); if (m.castShadow && !m.customDepthMaterial) m.customDepthMaterial = this.depth; }); }
  mark(ring, ground, grow = 1.2){
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of ring){ a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } const M = this.m, N = this.n, i0 = Math.max(0, Math.floor((a - grow - this.x0) / M)), j0 = Math.max(0, Math.floor((b - grow - this.z0) / M)), i1 = Math.min(N - 1, Math.floor((c + grow - this.x0) / M)), j1 = Math.min(N - 1, Math.floor((d + grow - this.z0) / M)); if (i1 < i0 || j1 < j0) return; const W = i1 - i0 + 1, H = j1 - j0 + 1, D = this.tex.image.data, T = half(Math.max(.01, this.time.value)), Y = half(ground), sub = new Uint16Array(W * H * 2);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++){ const x = this.x0 + (i0 + i + .5) * M, z = this.z0 + (j0 + j + .5) * M, k = ((j0 + j) * N + i0 + i) * 2; if (!D[k]){ let inn = false, near = 1e9; for (let q = 0, p = ring.length - 1; q < ring.length; p = q++){ const [px, pz] = ring[p], [qx, qz] = ring[q]; if (pz > z !== qz > z && x < (qx - px) * (z - pz) / (qz - pz) + px) inn = !inn; const ex = qx - px, ez = qz - pz, u = Math.max(0, Math.min(1, ((x - px) * ex + (z - pz) * ez) / (ex * ex + ez * ez || 1))); near = Math.min(near, Math.hypot(px + ex * u - x, pz + ez * u - z)); } if (inn || near < grow + M * .5){ D[k] = T; D[k + 1] = Y; } } sub[(j * W + i) * 2] = D[k]; sub[(j * W + i) * 2 + 1] = D[k + 1]; }
    const s = new THREE.DataTexture(sub, W, H, THREE.RGFormat, THREE.HalfFloatType); s.needsUpdate = true; this.kl.renderer.copyTextureToTexture(new THREE.Vector2(i0, j0), s, this.tex); s.dispose();
  }
  // everything within r of (x, z) gives way: returns what fell [{x, z, y, h, size}]
  stomp(x, z, r){
    const w = this.w, seen = new Set(), out = [], bare = this.kl.groundAt; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of w.at(w.cells, x + i * r, z + j * r)){ if (seen.has(p) || p.down || p.rim === undefined || !p.own) continue; seen.add(p); if (!w.outside(p, x, z) || w.edge(p, x, z).d < r) out.push(this.fell(p)); }
    const D = new Set(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of w.at(w.decks, x + i * r, z + j * r)) if (!d.down && !d.full) D.add(d); for (const d of D){ const mx = (d.box[0] + d.box[2]) / 2, mz = (d.box[1] + d.box[3]) / 2; if (x < d.box[0] - r || z < d.box[1] - r || x > d.box[2] + r || z > d.box[3] + r) continue; d.down = true; this.mark(d.c.map(q => [q[0], q[2]]), bare(mx, mz), 1.2); this.drop(w.decks, d); for (const c of d.c) for (const s of [...w.at(w.sides, c[0], c[2])]) if (w.by(s, c[0], c[2]).d < 1) this.drop(w.sides, s); out.push({ x: mx, z: mz, y: bare(mx, mz), h: 8, size: 14, road: true }); }
    return out;
  }
  drop(map, o){ for (const L of map.values()){ const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); } }
  fell(p){ const b = p.own; p.down = true; const top = b.top, y = b.base; this.mark(b.open, y - .3); this.fallen++; const w = this.w, bx = b.box; p.y0 = y - 12; p.y1 = y + .3; p.slope = null; p.rim = false; const inn = new Set(); for (let u = -.5; u <= .5; u += .125) for (let v = -.5; v <= .5; v += .125) for (const q of w.at(w.cells, bx.cx + bx.ux * u * bx.w - bx.uz * v * bx.d, bx.cz + bx.uz * u * bx.w + bx.ux * v * bx.d)) inn.add(q); for (const q of inn){ if (q === p || q.own || q.keep) continue; const [mx, mz] = q.ring ? q.ring.reduce((a, c) => [a[0] + c[0] / q.ring.length, a[1] + c[1] / q.ring.length], [0, 0]) : [q.x, q.z]; if (!w.outside(p, mx, mz) || w.edge(p, mx, mz).d < .4) q.y1 = Math.min(q.y1, y + .3), q.y0 = Math.min(q.y0, q.y1 - 1); }
    for (const L of w.rails.values()) for (let i = L.length - 1; i >= 0; i--){ const r = L[i]; if (r.pole) continue; for (const e of [r.a, r.b]) if (!w.outside(p, e[0], e[2]) || w.edge(p, e[0], e[2]).d < 1){ L.splice(i, 1); break; } }
    return { x: bx.cx, z: bx.cz, y, h: top - y, size: Math.max(bx.w, bx.d), ring: b.open, b }; }
}

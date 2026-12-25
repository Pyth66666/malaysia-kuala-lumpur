// Shared helpers for the render layer.
import * as THREE from 'three';

export const hash1 = n => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const hash2 = (x, z) => hash1(Math.imul(Math.round(x * 10), 73856093) ^ Math.imul(Math.round(z * 10), 19349663));
export function rng(seed){ let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function canvasTex(c, srgb = true){ const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; }
// hex (sRGB) -> linear [r, g, b], the space vertex colours are read in
const _c = new THREE.Color();
export const lin = hex => { _c.set(hex); return [_c.r, _c.g, _c.b]; };

// Phones and tablets get the light version: smaller textures, simpler shaders, freed memory. ?lite=1 / ?lite=0 forces it.
const _q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lite');
export const LITE = _q === '1' || (_q !== '0' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);

// A growing Float32Array with an array-like push. Plain arrays of numbers take twice the memory at their peak.
export class Grow {
  constructor(n = 4096){ this.a = new Float32Array(n); this.length = 0; }
  // make room for n more numbers and return where they start
  room(n){ const i = this.length, e = i + n; if (e > this.a.length){ const b = new Float32Array(Math.max(e, this.a.length * 2)); b.set(this.a); this.a = b; } this.length = e; return i; }
  push(...v){ const i = this.room(v.length), a = this.a; for (let k = 0; k < v.length; k++) a[i + k] = v[k]; }
  tri(p, q, r){ const i = this.room(9), a = this.a; a[i] = p[0]; a[i+1] = p[1]; a[i+2] = p[2]; a[i+3] = q[0]; a[i+4] = q[1]; a[i+5] = q[2]; a[i+6] = r[0]; a[i+7] = r[1]; a[i+8] = r[2]; }
  quad(p, q, r, s){ this.tri(p, q, r); this.tri(p, r, s); }
  copy(src, from, n){ const i = this.room(n), a = this.a; for (let k = 0; k < n; k++) a[i + k] = src[from + k]; }
  rgb(c, times){ let i = this.room(times * 3); const a = this.a; for (let k = 0; k < times; k++){ a[i++] = c[0]; a[i++] = c[1]; a[i++] = c[2]; } }
  done(){ const r = this.a.slice(0, this.length); this.a = null; return r; }
}

const loader = new THREE.TextureLoader(), cache = new Map();
export function scan(name, srgb = true){
  if (!cache.has(name)){ const t = loader.load(`./assets/textures/${name}${LITE && name.endsWith('_col') ? '_s' : ''}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; cache.set(name, t); }
  return cache.get(name);
}

// GLSL value noise used by several materials
export const NOISE = `
float kh(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float kn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(kh(i), kh(i + vec2(1.0, 0.0)), f.x), mix(kh(i + vec2(0.0, 1.0)), kh(i + vec2(1.0, 1.0)), f.x), f.y); }`;

// Cut triangles along the lines of the terrain grid (x, z and the cell diagonals). The ground is flat inside every grid
// triangle, so each piece then lies exactly on it once groundAt() is added to its corners. grid: {x, z, s} origin and cell
// size; col: optional rgb per vertex (constant per triangle); keep: optional {minX, maxX, minZ, maxZ} outside which pieces go.
// With groundAt, triangles already within `tol` of the ground (and raised decks, which carry their own shape) stay whole.
export function conform(pos, grid, { col = null, keep = null, groundAt = null, tol = 0.07 } = {}){
  const P = new Grow(pos.length * 2), C = col ? new Grow(pos.length * 2) : null, fam = [v => (v[0] - grid.x) / grid.s, v => (v[2] - grid.z) / grid.s, v => (v[0] - grid.x + v[2] - grid.z) / grid.s];
  const cut = (poly, f, k) => {                       // split a convex polygon at f = k into [below, above]
    const lo = [], hi = []; for (let i = 0; i < poly.length; i++){ const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a) - k, fb = f(b) - k; if (fa <= 0) lo.push(a); if (fa >= 0) hi.push(a); if (fa * fb < 0){ const t = fa / (fa - fb), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; lo.push(m); hi.push(m); } }
    return [lo, hi];
  };
  for (let i = 0; i < pos.length; i += 9){
    let list = [[[pos[i], pos[i + 1], pos[i + 2]], [pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]]]];
    if (keep){ const [a, b, c] = list[0]; if (Math.max(a[0], b[0], c[0]) < keep.minX || Math.min(a[0], b[0], c[0]) > keep.maxX || Math.max(a[2], b[2], c[2]) < keep.minZ || Math.min(a[2], b[2], c[2]) > keep.maxZ) continue;
      for (const [q, k, up] of [[0, keep.minX, 1], [0, keep.maxX, 0], [2, keep.minZ, 1], [2, keep.maxZ, 0]]) list = list.map(p => cut(p, v => v[q], k)[up]).filter(p => p.length > 2); }
    if (groundAt){
      const [A, B, D] = [[pos[i], pos[i + 2]], [pos[i + 3], pos[i + 5]], [pos[i + 6], pos[i + 8]]], g = [A, B, D].map(p => groundAt(p[0], p[1])); let ok = Math.max(pos[i + 1], pos[i + 4], pos[i + 7]) > 0.6;
      if (!ok){ ok = true; const n = Math.min(9, Math.ceil(Math.max(Math.hypot(A[0] - B[0], A[1] - B[1]), Math.hypot(B[0] - D[0], B[1] - D[1]), Math.hypot(A[0] - D[0], A[1] - D[1])) / 8)); for (let u = 0; u <= n && ok; u++) for (let v = 0; u + v <= n; v++){ const a = u / n, b = v / n, c = 1 - a - b; if (Math.abs(groundAt(A[0] * a + B[0] * b + D[0] * c, A[1] * a + B[1] * b + D[1] * c) - g[0] * a - g[1] * b - g[2] * c) > tol){ ok = false; break; } } }
      if (ok){ P.copy(pos, i, 9); if (C) for (let k = 0; k < 3; k++) C.copy(col, i, 3); continue; }
    }
    for (const f of fam){
      const next = []; for (let p of list){ let a = Infinity, b = -Infinity; for (const v of p){ const q = f(v); a = Math.min(a, q); b = Math.max(b, q); } for (let k = Math.floor(a + 1e-6) + 1; k < b - 1e-6 && p.length > 2; k++){ const [lo, hi] = cut(p, f, k); if (lo.length > 2) next.push(lo); p = hi; } if (p.length > 2) next.push(p); } list = next;
    }
    for (const p of list) for (let k = 1; k + 1 < p.length; k++){ P.tri(p[0], p[k], p[k + 1]); if (C) for (let q = 0; q < 3; q++) C.copy(col, i, 3); }
  }
  return { pos: P.done(), col: C ? C.done() : null };
}

// Flat ground pieces must be wound upward: double-sided materials flip the light on triangles that face down.
export function faceUp(g){
  const P = g.getAttribute('position').array, all = Object.entries(g.attributes).filter(([k]) => k !== 'normal').map(([, a]) => [a.array, a.itemSize]);
  for (let i = 0, o = 0; o < P.length; i += 3, o += 9){
    if ((P[o + 5] - P[o + 2]) * (P[o + 6] - P[o]) - (P[o + 3] - P[o]) * (P[o + 8] - P[o + 2]) >= 0) continue;
    for (const [A, n] of all) for (let k = 0; k < n; k++){ const t = A[(i + 1) * n + k]; A[(i + 1) * n + k] = A[(i + 2) * n + k]; A[(i + 2) * n + k] = t; }
  }
  return flatNormals(g);
}
// computeVertexNormals() for a plain list of triangles, several times faster
export function flatNormals(g){
  const P = g.getAttribute('position').array, N = new Float32Array(P.length);
  for (let o = 0; o < P.length; o += 9){
    const ax = P[o + 6] - P[o + 3], ay = P[o + 7] - P[o + 4], az = P[o + 8] - P[o + 5], bx = P[o] - P[o + 3], by = P[o + 1] - P[o + 4], bz = P[o + 2] - P[o + 5], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z) || 1;
    N[o] = N[o + 3] = N[o + 6] = x / l; N[o + 1] = N[o + 4] = N[o + 7] = y / l; N[o + 2] = N[o + 5] = N[o + 8] = z / l;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
// Long jobs are written as generators: finish() runs one at once, sliced() a few milliseconds at a time so the page stays usable.
export function finish(job){ for (;;){ const r = job.next(); if (r.done) return r.value; } }
export async function sliced(job, ms = 8){ for (;;){ const t = performance.now(); do { const r = job.next(); if (r.done) return r.value; } while (performance.now() - t < ms); await new Promise(r => setTimeout(r, 12)); } }

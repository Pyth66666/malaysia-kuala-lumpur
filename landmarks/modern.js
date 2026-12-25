// Shared pieces for the glass towers and malls of Merdeka 118 and TRX: folded glass, tiled facades, sheet-metal walls, paving that
// follows the ground, and coordinates taken straight from the map.
import * as THREE from 'three';
import { curtainWall } from './facade.js';
import { LITE } from '../render/util.js';
import { Kit } from './kit.js';
import { finish } from './parts.js';

// flat triangles, turned outwards, with texture coordinates in metres along each face
export function facets(list, { cx = 0, cz = 0, up = false } = {}){
  const pos = [], nor = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
  for (const t of list){
    a.set(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); b.set(t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]); n.crossVectors(a, b); if (n.lengthSq() < 1e-6) continue; n.normalize();
    const mx = (t[0][0] + t[1][0] + t[2][0]) / 3 - cx, mz = (t[0][2] + t[1][2] + t[2][2]) / 3 - cz, out = up ? n.y > 0 : n.x * mx + n.z * mz > 0; if (!out) n.negate();
    const h = Math.hypot(n.x, n.z) || 1, tx = n.z / h, tz = -n.x / h;
    for (const q of out ? t : [t[0], t[2], t[1]]){ pos.push(...q); nor.push(n.x, n.y, n.z); uv.push(up && h < .7 ? q[0] : q[0] * tx + q[2] * tz, up && h < .7 ? q[2] : q[1]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export function glassWall(o, mat = {}){
  const tx = curtainWall(o); for (const k of ['map', 'ormMap', 'normalMap', 'emissiveMap']) tx[k].repeat.set(1 / tx.tileW, 1 / tx.tileH);
  return new THREE.MeshPhysicalMaterial({ map: tx.map, roughnessMap: tx.ormMap, metalnessMap: tx.ormMap, normalMap: tx.normalMap, roughness: 1, metalness: 1, emissiveMap: tx.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0, envMapIntensity: 1.25, normalScale: new THREE.Vector2(.5, .5), ...mat });
}

// one floor and one bay of a tower wall, repeated: floors of `fh` metres, `cols` windows in `tw` metres
export function skin({ frame = '#c9ced2', glass = '#3c5468', cols = 4, hi = .7, wd = .85, tw = 6, fh = 3.6, metal = 0, rough = .7, lit = 2, spandrel = null, edge = null } = {}){
  const S = 128, make = f => { const c = document.createElement('canvas'); c.width = c.height = S; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / tw, 1 / (fh * 2)); return t; };
  const cell = f => { for (let r = 0; r < 2; r++) for (let i = 0; i < cols; i++){ const w = S / cols; f(i * w + w * (1 - wd) / 2, r * 64 + 64 * (1 - hi) * .4, w * wd, 64 * hi, r * cols + i); } };
  const map = make(g => { g.fillStyle = frame; g.fillRect(0, 0, S, S); if (spandrel){ g.fillStyle = spandrel; for (const y of [0, 64]) g.fillRect(0, y + 64 * (1 - (1 - hi) * .6), S, 64 * (1 - hi) * .6); } cell((x, y, w, h, i) => { g.fillStyle = glass; g.fillRect(x, y, w, h); g.fillStyle = `rgba(255,255,255,${.03 + (i * 7 % 5) * .025})`; g.fillRect(x, y, w, h * .5); }); if (edge){ g.fillStyle = edge; g.fillRect(0, 0, S, 5); g.fillRect(0, 64, S, 5); } });
  const em = make(g => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); cell((x, y, w, h, i) => { if (i * 5 % 7 < lit){ g.fillStyle = i % 3 ? '#a98550' : '#8f97a6'; g.fillRect(x, y, w, h); } }); });
  return new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: 0, roughness: metal ? .22 : rough, metalness: metal, side: THREE.DoubleSide });
}
// sheet-metal cladding: big panels with dark joints, lightly brushed
export function panels(col = '#8b9096', { w = 3, h = 1.5, dots = false, slots = null, metal = .45, rough = .5, joint = '#565b61' } = {}){
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){ g.fillStyle = `rgba(${(i * 3 + j * 5) % 4 < 2 ? '255,255,255' : '0,0,0'},${.02 + ((i * 7 + j * 11) % 5) * .012})`; g.fillRect(i * 64, j * 64, 64, 64); }
  if (dots){ g.fillStyle = 'rgba(20,22,26,.6)'; for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) if ((i * 13 + j * 7 + (i ^ j)) % 5 < 3){ g.beginPath(); g.arc(i * 8 + 4, j * 8 + 4, 2.3, 0, 7); g.fill(); } }
  if (slots){ g.fillStyle = joint; g.fillRect(0, 0, 256, 256); g.fillStyle = slots; for (let i = 0; i < 24; i++) for (let j = 0; j < 5; j++) g.fillRect(i * 256 / 24, j * 51.2 + (i * 29 % 51), 5.4, 40); g.fillRect(0, 126, 256, 4); }
  g.fillStyle = joint; if (!slots) for (let i = 0; i < 4; i++){ g.fillRect(i * 64, 0, 1.6, 256); g.fillRect(0, i * 64, 256, 1.6); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / (w * 4), 1 / (h * 4));
  return new THREE.MeshStandardMaterial({ map: t, metalness: metal, roughness: rough, side: THREE.DoubleSide });
}
// a facade standing on an outline (metres in both directions), optionally narrowing towards the top
export function shell(P, y0, y1, Q = P){ const v = [], uv = [], n = []; let u = 0; P.forEach((a, i) => { const j = (i + 1) % P.length, b = P[j], c = Q[j], d = Q[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return; const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; for (const [p, y, s] of [[a, y0, 0], [b, y0, L], [c, y1, L], [a, y0, 0], [c, y1, L], [d, y1, 0]]){ v.push(p[0], y, p[1]); uv.push(u + s, y); n.push(nx, 0, nz); } u += L; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; }
export const local = S => ([X, Z]) => { const c = Math.cos(S.a), s = Math.sin(S.a), x = X - S.x, z = Z - S.z; return [x * c + z * s, z * c - x * s]; };   // map position -> a site's own frame
export const middle = P => P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
export const scaled = (P, f, c = middle(P)) => P.map(([x, z]) => [c[0] + (x - c[0]) * f, c[1] + (z - c[1]) * f]);
// ground cover that follows the terrain: the outline is cut into small triangles, each corner set on the ground
export function drape(S, k, P, col, lift = .14, max = LITE ? 14 : 7){
  const T = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), []).map(t => t.map(i => P[i])), out = [];
  while (T.length){ const t = T.pop(), L = [0, 1, 2].map(i => Math.hypot(t[i][0] - t[(i + 1) % 3][0], t[i][1] - t[(i + 1) % 3][1])), m = L.indexOf(Math.max(...L)); if (L[m] <= max){ out.push(t); continue; } const a = t[m], b = t[(m + 1) % 3], c = t[(m + 2) % 3], h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; T.push([a, h, c], [h, b, c]); }
  const v = []; for (let [a, b, c] of out){ if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [b, c] = [c, b]; for (const q of [a, b, c]) v.push(q[0], S.ground(...q) + lift, q[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); k.add(g, 0, 0, 0, col);
}
export function tileMesh(S, geo, mat, name, shadow = true){ const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; return S.put(m); }
// lawns: a kit in the site's frame, drawn with blades and patches of grass
export const grassKit = S => new Kit().at(S.x, S.z, -S.a, S.y);
export function putGrass(S, g, name){ const m = finish(g.mesh(name, { roughness: .95, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), 'grass'); m.castShadow = false; S.extra.push(m); }
// Malaysia's flag on a pole
export function flag(k, x, y, z, h, ry = 0, s = 2.6){
  k.cyl(x, y, z, .09, h, '#d9dcde', .05, 6); const c = Math.cos(ry), n = -Math.sin(ry), at = u => [x + c * u, z + n * u]; const N = LITE ? 4 : 7, sh = s * .55; for (let i = 0; i < N; i++){ const [a, b] = at(s / 2 + .05); k.box(a, y + h - .2 - sh + sh * i / N, b, s, sh / N, .03, i % 2 ? '#f4f4f2' : '#c8202c', ry); }
  const [a, b] = at(s * .27 + .05); k.box(a, y + h - .2 - sh * .56, b, s * .54, sh * .57, .05, '#1f2f7a', ry); k.add(new THREE.CircleGeometry(sh * .17, 8), ...[a, y + h - .2 - sh * .27, b].map((q, i) => q + (i === 2 ? .04 * Math.cos(ry) : i === 0 ? .04 * Math.sin(ry) : 0)), '#f7d02c', ry); k.add(new THREE.CircleGeometry(sh * .17, 8), a - .04 * Math.sin(ry), y + h - .2 - sh * .27, b - .04 * Math.cos(ry), '#f7d02c', ry + Math.PI);
}
// site.done() with textured facades that light up at night
export function finishSite(S, mats = [], lit = .38){ const G = S.done(), old = G.userData.night; G.userData.night = on => { old?.(on); for (const m of mats) m.emissiveIntensity = on ? lit : 0; }; return G; }

// Trees. Rain trees (Samanea saman) and angsanas line KL's roads: wide, flat-topped crowns on forked trunks. Royal palms
// stand in formal rows. Near trees have a branching trunk and leaf-cluster cards; far ones become crossed billboards.
import * as THREE from 'three';
import { canvas, LITE, rng, lin } from './util.js';
import { ANIME } from './anime.js';

const PAINTED = ['#1f6a4a', '#2f8a4c', '#56ad4e', '#8fcb56'];      // anime edition: four flat greens, from shade to sun
// atlas: [0] leaf cluster, [1] whole crown for billboards, [2] palm frond, [3] solid patch for bark
function atlas(){
  const S = 512, c = canvas(S * 2), g = c.getContext('2d'), R = rng(9);
  const leaf = (x, y, r, a, l) => { g.save(); g.translate(x, y); g.rotate(a); if (ANIME) r *= 1.75; g.fillStyle = ANIME ? PAINTED[Math.max(0, Math.min(3, Math.floor((l - 12) / 8)))] : `hsl(${76 + R() * 30},${22 + R() * 13}%,${l * .92}%)`; g.beginPath(); g.ellipse(0, 0, r, r * (ANIME ? .62 : .46), 0, 0, 7); g.fill(); g.restore(); };
  // cluster: dark leaves first, lit ones on top, ragged outline
  for (let i = 0; i < 1500; i++){ const a = R() * 6.283, q = Math.pow(R(), .62), lob = .72 + .28 * Math.sin(a * 5 + 1) * Math.sin(a * 3), d = q * S * .45 * lob, k = i / 1500; leaf(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d * .82, 7 + R() * 7, R() * 6.28, 15 + k * 24 + R() * 9 - q * 4); }
  // crown billboard: several lobes over a trunk
  g.save(); g.translate(S, 0); g.fillStyle = '#51432f'; g.fillRect(S * .47, S * .55, S * .06, S * .45); g.strokeStyle = '#51432f'; g.lineWidth = 13; for (const q of [-1, 1]){ g.beginPath(); g.moveTo(S * .5, S * .72); g.quadraticCurveTo(S * (.5 + q * .08), S * .55, S * (.5 + q * .24), S * .42); g.stroke(); }
  for (let i = 0; i < 3400; i++){ const k = i / 3400, lb = R() * 7 | 0, cx = S * (.2 + lb * .1), cy = S * (.30 + Math.abs(lb - 3) * .035), a = R() * 6.283, d = Math.sqrt(R()) * S * .15; const x = cx + Math.cos(a) * d * 1.15, y = cy + Math.sin(a) * d; leaf(x, y, 5 + R() * 6, R() * 6.28, 14 + k * 20 + (1 - y / (S * .55)) * 14 + R() * 6); } g.restore();
  // palm frond along +x
  g.save(); g.translate(0, S + S / 2); g.strokeStyle = '#6c7a45'; g.lineWidth = 7; g.beginPath(); g.moveTo(8, 0); g.lineTo(S - 14, 0); g.stroke();
  for (let i = 0; i < 48; i++) for (const q of [-1, 1]){ const x = 30 + i * 9.6 + R() * 2, l = S * .42 * Math.sin(Math.PI * Math.min(1, .16 + i / 53)); g.strokeStyle = `hsl(${88 + R() * 16},${34 + R() * 12}%,${22 + R() * 17}%)`; g.lineWidth = 3.4 + R() * 1.4; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + l * .3, q * l * .55, x + l * .5, q * l); g.stroke(); } g.restore();
  g.fillStyle = '#fff'; g.fillRect(S, S, S, S); g.fillStyle = 'rgba(70,58,44,.16)'; for (let i = 0; i < 900; i++) g.fillRect(S + R() * S, S + R() * S, 3 + R() * 4, 12 + R() * 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const UV = { cluster: [0, .5], crown: [.5, .5], frond: [0, 0], solid: [.5, 0] };

class Mesh3 {
  constructor(){ this.p = []; this.n = []; this.u = []; this.c = []; }
  quad(P, N, cell, col, inset = 0){ const [u, v] = UV[cell], a = inset, b = .5 - inset, T = [[u + a, v + a], [u + b, v + a], [u + b, v + b], [u + a, v + b]]; for (const k of [0, 1, 2, 0, 2, 3]){ this.p.push(...P[k]); this.n.push(...(Array.isArray(N[0]) ? N[k] : N)); this.u.push(...T[k]); this.c.push(...(Array.isArray(col[0]) ? col[k] : col)); } }
  limb(a, b, r0, r1, col, seg = 6){ const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize()), L = D.length(), at = (k, y, r) => { const v = new THREE.Vector3(Math.cos(k / seg * 6.2832), 0, Math.sin(k / seg * 6.2832)).applyQuaternion(q); return [[A.x + v.x * r + D.x * y, A.y + v.y * r + D.y * y, A.z + v.z * r + D.z * y], [v.x, v.y, v.z]]; };
    for (let k = 0; k < seg; k++){ const [p0, n0] = at(k, 0, r0), [p1, n1] = at(k + 1, 0, r0), [p2, n2] = at(k + 1, 1, r1), [p3, n3] = at(k, 1, r1); this.quad([p0, p1, p2, p3], [n0, n1, n2, n3], 'solid', [col, col, col, col], .02 + (L > 99 ? 0 : .02)); } }
  // leaf card centred at c, facing dir, lit as part of a round crown centred at o; inner cards are darker
  card(c, dir, w, h, spin, o, col, cell = 'cluster'){ const d = new THREE.Vector3(...dir).normalize(), up = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(up, d).normalize(), y = new THREE.Vector3().crossVectors(d, x); const X = x.clone().multiplyScalar(Math.cos(spin)).addScaledVector(y, Math.sin(spin)), Y = y.clone().multiplyScalar(Math.cos(spin)).addScaledVector(x, -Math.sin(spin)); const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + X.x * a * w / 2 + Y.x * b * h / 2, c[1] + X.y * a * w / 2 + Y.y * b * h / 2, c[2] + X.z * a * w / 2 + Y.z * b * h / 2]); const N = P.map(q => { const v = new THREE.Vector3(q[0] - o[0], (q[1] - o[1]) * 1.4 + 1.2, q[2] - o[2]).normalize(); return [v.x, v.y, v.z]; }); this.quad(P, N, cell, [col, col, col, col]); }
  geo(){ const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); return g; }
}
const BARK = lin('#6e5f4b'), GREY = lin('#a39a88');
function rainTree(){                                   // 9 m tall, 11 m across, before per-tree scaling
  const m = new Mesh3(), R = rng(21), o = [0, 5.2, 0]; m.limb([0, -.4, 0], [.1, 2.7, 0], .34, .24, BARK, 7);
  for (let i = 0; i < 4; i++){ const a = i * 1.57 + R() * .6; m.limb([.1, 2.6, 0], [Math.cos(a) * 2.9, 5.4 + R() * .6, Math.sin(a) * 2.9], .17, .06, BARK, 4); }
  for (let i = 0; i < 19; i++){ const a = i * 2.399, q = Math.sqrt((i + .5) / 19), x = Math.cos(a) * q * 4.2, z = Math.sin(a) * q * 4.2, y = 8.3 - q * q * 2.5 + (R() - .5) * 1.1, s = 1 - .10 * q; m.card([x, y, z], [x * (.10 + .26 * q) + (R() - .5) * .4, 1, z * (.10 + .26 * q) + (R() - .5) * .4], 3.9 * s, 3.5 * s, R() * 6.28, o, [.98, 1, .95]); }
  for (let i = 0; i < 10; i++){ const a = i * .628 + R() * .3; m.card([Math.cos(a) * 3.3, 5.7 + R() * .9, Math.sin(a) * 3.3], [Math.cos(a), .25, Math.sin(a)], 4.4, 3.5, (R() - .5) * .6, o, [.70, .72, .68]); }
  for (let i = 0; i < 4; i++){ const a = i * .785 + .2; m.card([0, 6.1, 0], [Math.cos(a), 0, Math.sin(a)], 5.2, 3.0, 0, o, [.52, .54, .50]); }
  return m.geo();
}
function royalPalm(){
  const m = new Mesh3(), R = rng(5), top = 8.6; m.limb([0, -.3, 0], [0, 4, 0], .26, .24, GREY, 8); m.limb([0, 4, 0], [0, top - 1.4, 0], .24, .15, GREY, 8); m.limb([0, top - 1.4, 0], [0, top, 0], .16, .10, lin('#7d9a55'), 8);
  // feathery fronds: each one folds down on both sides of its rib and arches over in three steps
  const n = LITE ? 13 : 24, seg = LITE ? 2 : 3, L = 3.7 / seg, [u, v] = UV.frond; for (let i = 0; i < n; i++){ const a = i * 2.399, e = 1.12 - i / n * 1.45, dx = Math.cos(a), dz = Math.sin(a), W = .5, wx = -dz * W, wz = dx * W, shade = .74 + .26 * (1 - i / n); let x = dx * .08, y = top - .1, z = dz * .08, el = e;
    for (let s = 0; s < seg; s++){ const x1 = x + dx * Math.cos(el) * L, z1 = z + dz * Math.cos(el) * L, y1 = y + Math.sin(el) * L, u0 = u + s / seg * .5, u1 = u + (s + 1) / seg * .5, d0 = W * (.35 + s * .22), d1 = W * (.35 + (s + 1) * .22); for (const q of [1, -1]){ const P = [[x, y, z], [x + wx * q, y - d0, z + wz * q], [x1 + wx * q, y1 - d1, z1 + wz * q], [x1, y1, z1]], T = [[u0, v + .25], [u0, v + .25 + q * .23], [u1, v + .25 + q * .23], [u1, v + .25]], N = [dx * .35 - dz * q * .35, .85, dz * .35 + dx * q * .35]; for (const k of [0, 1, 2, 0, 2, 3]){ m.p.push(...P[k]); m.n.push(...N); m.u.push(...T[k]); m.c.push(shade, shade, shade * .94); } } x = x1; y = y1; z = z1; el -= 1.5 / seg; } }
  return m.geo();
}
function oilPalm(){                                   // stout trunk with old frond stubs under a wide, drooping crown
  const m = new Mesh3(), R = rng(31), top = 5.2; m.limb([0, -.3, 0], [0, 3.6, 0], .46, .42, BARK, 7); m.limb([0, 3.6, 0], [0, top, 0], .5, .3, lin('#5d5638'), 7);
  for (let i = 0; i < 17; i++){ const a = i * 2.399, e = .95 - i * .075, dx = Math.cos(a), dz = Math.sin(a), wx = -dz * .85, wz = dx * .85, L = 2.05; let x = dx * .15, y = top - .15, z = dz * .15, el = e; for (let s = 0; s < 2; s++){ const x1 = x + dx * Math.cos(el) * L, z1 = z + dz * Math.cos(el) * L, y1 = y + Math.sin(el) * L, [u, v] = UV.frond, u0 = u + s * .25, u1 = u0 + .25, P = [[x + wx, y, z + wz], [x - wx, y, z - wz], [x1 - wx, y1, z1 - wz], [x1 + wx, y1, z1 + wz]], T = [[u0, v], [u0, v + .5], [u1, v + .5], [u1, v]], k = .62 + .3 * (1 - i / 17) + R() * .08; for (const q of [0, 1, 2, 0, 2, 3]){ m.p.push(...P[q]); m.n.push(dx * .35, .93, dz * .35); m.u.push(...T[q]); m.c.push(k * .92, k, k * .8); } x = x1; y = y1; z = z1; el -= .85; } }
  return m.geo();
}
function jungleTree(){                                // tall forest tree: bare trunk with buttresses, high domed crown, undergrowth round its foot
  const m = new Mesh3(), R = rng(63), o = [0, 11.5, 0], T = lin('#7a6f5e'); m.limb([0, -.6, 0], [.25, 9.5, .1], .34, .2, T, 6); for (let i = 0; i < 4; i++){ const a = i * 1.57 + .4; m.limb([Math.cos(a) * .95, -.4, Math.sin(a) * .95], [0, 1.9, 0], .1, .05, T, 3); m.limb([.25, 9.2, .1], [Math.cos(a) * 2.2, 12, Math.sin(a) * 2.2], .13, .05, T, 3); }
  for (let i = 0; i < 15; i++){ const a = i * 2.399, q = Math.sqrt((i + .5) / 15), x = Math.cos(a) * q * 3.4, z = Math.sin(a) * q * 3.4, y = 14.6 - q * q * 3 + (R() - .5); m.card([x, y, z], [x * .3 + (R() - .5) * .5, 1, z * .3 + (R() - .5) * .5], 3.7, 3.4, R() * 6.28, o, [.72, .80, .66]); }
  for (let i = 0; i < 8; i++){ const a = i * .785 + R() * .3; m.card([Math.cos(a) * 2.9, 11 + R() * 1.4, Math.sin(a) * 2.9], [Math.cos(a), .25, Math.sin(a)], 4, 3.6, (R() - .5) * .6, o, [.46, .52, .42]); }
  for (let i = 0; i < 9; i++){ const a = i * .72 + R() * .5, q = 1.6 + R() * 2.4, s = 1.3 + R() * 1.1; m.card([Math.cos(a) * q, s * .32, Math.sin(a) * q], [Math.cos(a + R()), .5, Math.sin(a + R())], s * 1.5, s, R() * .8, [Math.cos(a) * q, -.5, Math.sin(a) * q], [.44, .52, .38]); }
  return m.geo();
}
function shrub(){                                    // a clipped hedge plant, about 1 m high and 1.5 m across
  const m = new Mesh3(), R = rng(88), o = [0, .1, 0]; for (let i = 0; i < 9; i++){ const a = i * 2.399, q = Math.sqrt((i + .4) / 9), x = Math.cos(a) * q * .56, z = Math.sin(a) * q * .56, y = .86 - q * q * .42; m.card([x, y, z], [x * 1.2 + (R() - .5) * .3, .9 - q * .5, z * 1.2 + (R() - .5) * .3], 1.0, .9, R() * 6, o, [1.02 - q * .2, 1.04 - q * .18, .92 - q * .2]); }
  for (let i = 0; i < 5; i++){ const a = i * 1.257 + .3; m.card([Math.cos(a) * .52, .36, Math.sin(a) * .52], [Math.cos(a), .2, Math.sin(a)], 1.1, .8, (R() - .5) * .5, o, [.62, .66, .56]); }
  return m.geo();
}
function billboard(w, h, y0){ const m = new Mesh3(), W = w / 2; for (const a of [.3, 1.87]){ const x = Math.cos(a) * W, z = Math.sin(a) * W; m.quad([[-x, y0, -z], [x, y0, z], [x, y0 + h, z], [-x, y0 + h, -z]], [[-.5, .5, 0], [.5, .5, 0], [.4, 1, 0], [-.4, 1, 0]], 'crown', [[.50, .52, .48], [.50, .52, .48], [.74, .76, .70], [.74, .76, .70]], .004); } m.quad([[-W * .9, y0 + h * .66, -W * .9], [W * .9, y0 + h * .66, -W * .9], [W * .9, y0 + h * .66, W * .9], [-W * .9, y0 + h * .66, W * .9]], [0, 1, 0], 'cluster', [.80, .82, .76]); return m.geo(); }

export class Foliage {
  constructor(scene){
    this.scene = scene; this.sets = {}; this.street = this.fixed = new Float32Array(0); this.center = [1e9, 1e9, 1e9]; this.map = atlas();
    const mat = new THREE.MeshStandardMaterial({ map: this.map, vertexColors: true, alphaTest: .42, roughness: .92, side: THREE.DoubleSide, envMapIntensity: .55 }); mat.name = 'foliage'; mat.defines.WETK = '0.0';
    const W = this.uW = { t: { value: 0 }, k: { value: 0 }, g: { value: 0 } };      // sway: crowns lean with the gusts and their leaves flutter
    mat.onBeforeCompile = sh => {                       // cards are lit as one round crown, not as separate flat sheets, and leaves let some sun through
      sh.uniforms.uWT = W.t; sh.uniforms.uWK = W.k; sh.uniforms.uWG = W.g; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWT, uWK, uWG;').replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition; { vec2 at = instanceMatrix[3].xz; float ph = at.x * 0.13 + at.y * 0.17, top = clamp(transformed.y / 9.0, 0.0, 1.3), out1 = length(transformed.xz); top *= top; float lean = uWK * uWG * (0.55 + 0.45 * sin(uWT * 1.3 - ph)) + uWK * 0.12 * sin(uWT * 2.1 + ph * 3.0), fl = uWK * (0.4 + 0.6 * uWG) * 0.10 * min(out1, 2.0); mvPosition.xz += vec2(0.92, -0.38) * lean * top * 0.85; mvPosition.xyz += vec3(sin(uWT * 6.1 + transformed.x * 3.1 + ph), sin(uWT * 7.3 + transformed.z * 2.7 + ph), cos(uWT * 5.3 + transformed.y * 3.7)) * fl; }
#endif
mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb /= clamp(diffuseColor.a, 0.3, 1.0);      // undo the black that transparent texels mix into leaf edges')
        .replace('#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 1024.0)) * 0.55;\n#include <alphatest_fragment>'); };
    mat.customProgramCacheKey = () => 'kl-foliage'; this.mat = mat;
    this.geos = { rain: rainTree(), palm: royalPalm(), oil: oilPalm(), jungle: jungleTree(), bush: shrub(), far: billboard(10.5, 9.2, -.3) };
  }
  wind(t, k, gust){ this.uW.t.value = t % 1000; this.uW.k.value = k; this.uW.g.value = Math.max(0, gust); }
  // pts: [x, y, z, kind, scale]; kind 'rain' | 'palm'
  pack(pts){ const a = new Float32Array(pts.length * 5); pts.forEach((p, i) => a.set([p[0], p[1], p[2], p[3] === 'palm' ? 1 : p[3] === 'oil' ? 2 : p[3] === 'jungle' ? 3 : p[3] === 'bush' ? 4 : 0, p[4]], i * 5)); return a; }
  setFixed(pts){ this.fixed = this.pack(pts); this.dirty = true; }
  setStreet(pts){ this.street = this.pack(pts); this.dirty = true; }
  rebuild(){
    for (const k in this.sets){ this.scene.remove(this.sets[k]); this.sets[k].dispose(); } const all = new Float32Array(this.fixed.length + this.street.length); all.set(this.fixed); all.set(this.street, this.fixed.length); this.trees = this.sort(all); this.n = all.length / 5;
    const n = this.n, h = this.hash = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = Math.abs(Math.sin(this.trees[i * 5] * 12.9898 + this.trees[i * 5 + 2] * 78.233) * 43758.5453) % 1;
    const mk = (k, n) => { const im = new THREE.InstancedMesh(this.geos[k], this.mat, Math.max(1, n)); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3); im.count = 0; im.frustumCulled = false; im.userData.noDrape = true; im.castShadow = k !== 'far'; im.receiveShadow = k !== 'far'; im.name = 'Trees_' + k; this.scene.add(im); this.sets[k] = im; };
    mk('rain', LITE ? 420 : 1400); mk('palm', LITE ? 120 : 400); mk('oil', all.some((v, i) => i % 5 === 3 && v === 2) ? (LITE ? 260 : 900) : 0); mk('jungle', all.some((v, i) => i % 5 === 3 && v === 3) ? (LITE ? 220 : 900) : 0); mk('bush', all.some((v, i) => i % 5 === 3 && v === 4) ? (LITE ? 200 : 1100) : 0); mk('far', Math.min(n, LITE ? 9000 : 40000)); this.dirty = false; this.center = [1e9, 1e9, 1e9];
  }
  // trees in blocks of 250 m, so only the blocks in reach are looked at, nearest first
  sort(all){
    const n = all.length / 5, C = 250, id = new Map(), at = new Int32Array(n), cells = []; for (let i = 0; i < n; i++){ const a = Math.floor(all[i * 5] / C), b = Math.floor(all[i * 5 + 2] / C), k = a * 8192 + b; let c = id.get(k); if (c === undefined){ c = cells.length; id.set(k, c); cells.push({ x: (a + .5) * C, z: (b + .5) * C, n: 0, o: 0, d: 0 }); } at[i] = c; cells[c].n++; }
    let o = 0; for (const c of cells){ c.o = c.at = o; o += c.n; } const out = new Float32Array(all.length); for (let i = 0; i < n; i++) out.set(all.subarray(i * 5, i * 5 + 5), cells[at[i]].at++ * 5); this.cells = cells; return out;
  }
  // near/far split around the viewer; from high up everything is a billboard
  update(x, y, z, near, far){      // y = height above the ground
    if (this.dirty) this.rebuild(); if (!this.trees || Math.hypot(x - this.center[0], z - this.center[2]) + Math.abs(y - this.center[1]) * .6 < 14 && this.lf === far) return; this.center = [x, y, z]; this.lf = far;
    const S = this.sets, n = { rain: 0, palm: 0, oil: 0, jungle: 0, bush: 0, far: 0 }, N2 = near * near, F2 = far * far;
    const T = this.trees, H = this.hash, cap = S.far.instanceMatrix.count, J2 = Math.min(N2, S.jungle.instanceMatrix.count * 20), up = y * y * .5;
    const reach = []; for (const c of this.cells){ c.d = Math.hypot(c.x - x, c.z - z); if (c.d - 177 < far) reach.push(c); } reach.sort((a, b) => a.d - b.d);
    for (const c of reach) for (let i = c.o, e = c.o + c.n, o = i * 5; i < e; i++, o += 5){
      const dx = T[o] - x, dz = T[o + 2] - z, d = dx * dx + dz * dz + up; if (d > F2) continue; const kind = T[o + 3] === 4 ? 'bush' : T[o + 3] === 3 ? 'jungle' : T[o + 3] === 2 ? 'oil' : T[o + 3] ? 'palm' : 'rain'; let k = d < (kind === 'jungle' ? J2 : N2) ? kind : 'far'; if (k !== 'far' && n[k] >= S[k].instanceMatrix.count) k = 'far'; if (k === 'far' && (kind === 'bush' || (kind === 'palm' && d > N2 * 9) || n.far >= cap)) continue;
      const h = H[i], a = h * 6.28, s = T[o + 4] * (k !== 'far' ? 1 : kind === 'oil' ? .8 : kind === 'jungle' ? 1.35 : 1), c = Math.cos(a) * s, q = Math.sin(a) * s, v = .78 + h * .42, M = S[k].instanceMatrix.array, C = S[k].instanceColor.array, m = n[k] * 16, w = n[k] * 3;      // rotation about y, scale, position
      M[m] = c; M[m + 1] = M[m + 3] = M[m + 4] = M[m + 6] = M[m + 7] = M[m + 9] = M[m + 11] = 0; M[m + 2] = -q; M[m + 5] = s * (.88 + (h * 7 % 1) * .3); M[m + 8] = q; M[m + 10] = c; M[m + 12] = T[o]; M[m + 13] = T[o + 1]; M[m + 14] = T[o + 2]; M[m + 15] = 1;
      C[w] = v * (.92 + (h * 13 % 1) * .22); C[w + 1] = v; C[w + 2] = v * .9; n[k]++;
    }
    for (const k in S){ S[k].count = n[k]; for (const [a, z] of [[S[k].instanceMatrix, 16], [S[k].instanceColor, 3]]){ a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n[k]) * z); a.needsUpdate = true; } } this.stats = n;
  }
}

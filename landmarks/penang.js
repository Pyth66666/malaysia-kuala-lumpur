// The first Penang Bridge (1985, widened 2009), brought over from the model made for the bridge film: only the finished bridge.
// Real numbers: 225 m main span, 107.5 m side spans, 40 m viaduct spans, towers 101.5 m, 33 m clearance, 12 stay cables to a fan.
// Its line comes from the two OSM carriageways and its heights from tools/penang_local.py; the same line carries the traffic
// and the person walking on it, so they cannot drift apart. The bridge has its own frame: x along the deck, z across.
// Estimated: how the deck comes down at both ends. Not modelled: the power line pylons beside the bridge.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE, NOISE, lin } from '../render/util.js';


const TX = 112.5, SX = 220, TOP = 101.5, LEG = 17.2, WALK = 13;      // tower and side pier from the middle, tower height, tower leg from the axis, how far a person can go from the axis
export const zones = [], trees = [], noTrees = [], solids = [];

let L = null;                                                        // the deck line, set by setRoads()
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const read = (list, x) => { const a = clamp((x - L.x0) / L.step, 0, list.length - 1.0001), i = a | 0; return mix(list[i], list[i + 1], a - i); };
const zc = x => read(L.z, x), yd = x => read(L.y, x) + .1;           // road surfaces lie 10 cm above their given height, as everywhere in the city
const nrm = x => { const s = (zc(x + 5) - zc(x - 5)) / 10, l = Math.hypot(1, s); return [-s / l, 1 / l, Math.atan(s)]; };
const at = (x, k, h = 0) => { const n = nrm(x); return [x + n[0] * k, yd(x) + h, zc(x) + n[1] * k]; };

// the deck under or over a map position: its height and the distance from its axis; null beyond its ends
export function deckAt(x, z){
  if (!L) return null; const c = Math.cos(L.ang), s = Math.sin(L.ang); let u = x * c + z * s; const w = -x * s + z * c - L.oz, end = L.x0 + (L.z.length - 1) * L.step;
  u -= nrm(u)[0] * (w - zc(u)); if (u < L.x0 || u > end) return null; const n = nrm(u); return { y: yd(u), k: (w - zc(u)) * n[1], walk: WALK };
}
export const noLamp = (x, z) => { const d = deckAt(x, z); return !!d && Math.abs(d.k) < 16; };      // the bridge has its own lamps on the median

const tint = (g, col) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = lin(col), n = g.getAttribute('position').count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const geo = v => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
// stack of rectangular (or chamfered) sections -> solid
function loft(cx, cz, secs, ch = 0){
  const ring = ([y, a, b, ox = 0, oz = 0]) => { const c = Math.min(a, b) * ch, p = ch ? [[a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b]] : [[a, -b], [a, b], [-a, b], [-a, -b]]; return p.map(([x, z]) => [cx + x + ox, y, cz + z + oz]); }, v = [], R = secs.map(ring), n = R[0].length;
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < n; k++){ const a = R[i][k], b = R[i][(k + 1) % n], c = R[i + 1][(k + 1) % n], d = R[i + 1][k]; v.push(...a, ...c, ...b, ...a, ...d, ...c); }
  for (const [r, f] of [[R[0], 1], [R[R.length - 1], 0]]) for (let k = 1; k < n - 1; k++) v.push(...r[0], ...(f ? r[k] : r[k + 1]), ...(f ? r[k + 1] : r[k]));
  return geo(v);
}
// concrete: rain streaks, blotches, a dark tide mark at the water; vP is the position in the bridge's own frame
const WEAR = 'diffuseColor.rgb *= (0.72 + 0.34 * kn(vec2((vP.x + vP.z) * 0.9, vP.y * 0.06))) * (0.92 + 0.13 * kn(vec2(vP.x + vP.z, vP.y) * 0.4)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.105, 0.075), (1.0 - smoothstep(0.7, 2.1, vP.y)) * 0.65);';
const night = { value: 0 };
function skin(m, key, frag, { vdecl = '', vert = '', fdecl = '', emis = '' } = {}){
  m.onBeforeCompile = sh => { sh.uniforms.uN = night;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;${vdecl}`).replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvP = q.xyz; ${vert} }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform float uN;${fdecl}${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ ${frag} }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ ${emis} }`); };
  m.customProgramCacheKey = () => 'penang-' + key; return m;
}
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, side: THREE.DoubleSide, ...o });

function bridge(){
  const G = new THREE.Group(), O = new THREE.Object3D(), A = L.x0, B = L.x0 + (L.z.length - 1) * L.step; G.name = 'PenangBridge'; G.rotation.y = -L.ang; G.position.set(-L.oz * Math.sin(L.ang), 0, L.oz * Math.cos(L.ang)); G.userData.noDrape = true;
  const add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  // ---- the two H towers with their spires, the arched beam under the deck, cable anchors ----
  { const p = [], c = '#b3a695';
    for (const x of [-TX, TX]){
      for (const z of [-LEG, LEG]){ const s = Math.sign(z);
        p.push(tint(loft(x, z, [[-4, 4.6, 3.0, 0, s * 2.2], [4, 4.6, 3.0, 0, s * 2.2], [30, 3.1, 2.3], [36, 2.8, 2.0], [88, 2.1, 1.55]], .16), c), tint(loft(x, z, [[88, 2.1, 1.55], [90.2, 3.1, 2.7], [91.6, 3.1, 2.7], [92.6, 2.0, 1.9], [97, .95, .95], [TOP, .06, .06]], .4), '#8f8172'));
        for (const q of [-1, 1]) for (let i = 0; i < 12; i++) p.push(tint(loft(x + q * 2.2, z, [[41.2 + i * 3.76, .55, .55], [43 + i * 3.76, .35, .5]]), '#8c8070')); }
      const v = [], n = 12, w = LEG, a = u => 24.5 + 5.6 * (1 - u * u);
      for (let i = 0; i < n; i++){ const u = i / n * 2 - 1, q = (i + 1) / n * 2 - 1; for (const s of [-1, 1]){ const X = x + s * 2.4; v.push(X, a(u), u * w, X, a(q), q * w, X, 33.4, q * w, X, a(u), u * w, X, 33.4, q * w, X, 33.4, u * w); } v.push(x - 2.4, a(u), u * w, x + 2.4, a(u), u * w, x + 2.4, a(q), q * w, x - 2.4, a(u), u * w, x + 2.4, a(q), q * w, x - 2.4, a(q), q * w); }
      p.push(tint(geo(v), c), tint(loft(x, 0, [[-3, 8, 26], [3.4, 8, 26]]), '#9d9284')); }
    add(mergeGeometries(p), skin(std(), 'tower', WEAR, { emis: 'totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * uN * 0.55 * smoothstep(34.0, 42.0, vP.y) * (1.0 - 0.6 * smoothstep(42.0, 100.0, vP.y));' }), 'PenangBridgeTowers');
    const red = new THREE.MeshStandardMaterial({ color: 0x400808, emissive: 0xff2418, emissiveIntensity: 0 }), g = mergeGeometries([-TX, TX].flatMap(x => [-LEG, LEG].map(z => new THREE.SphereGeometry(.45, 8, 6).translate(x, TOP + .2, z)))); add(g, red, 'PenangBridgeBeacons').castShadow = false; G.red = red; }
  // ---- deck: one box section swept along the line, wider over the cable-stayed spans ----
  { const xs = []; for (let x = A; x < B;){ xs.push(x); x += Math.abs(x) < 300 ? (LITE ? 10 : 5) : 20; } xs.push(B); const P = [], N = [], C = [], K = [], main = x => 1 - ss(222, 262, Math.abs(x));
    const sec = x => { const m = main(x), w = mix(13.8, 15.2, m), d = mix(2.3, 2.8, m); return [[-w, 1.05], [-w + .35, 1.05], [-w + .4, .02], [w - .4, .02], [w - .35, 1.05], [w, 1.05], [w, -.95], [w - 1.8, -1.1], [w - 2.3, -d], [-w + 2.3, -d], [-w + 1.8, -1.1], [-w, -.95]]; };
    const cols = ['#c6c0b2', '#b9b3a6', '#4c4d4c', '#b9b3a6', '#c6c0b2', '#c2bbab', '#a59d8e', '#8e877a', '#857e72', '#8e877a', '#a59d8e', '#c2bbab'].map(lin), med = lin('#bdb6a8');
    const u = new THREE.Vector3(), w = new THREE.Vector3(), quad = (a, b, d, c, x, y, col, top) => { const p = at(x, ...a), q = at(x, ...b), r = at(y, ...c), s = at(y, ...d); u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); w.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]); u.cross(w).normalize(); for (const [V, k, X] of [[p, a[0], x], [q, b[0], x], [r, c[0], y], [p, a[0], x], [r, c[0], y], [s, d[0], y]]){ P.push(...V); N.push(u.x, u.y, u.z); C.push(...col); K.push(k, X, top); } };
    for (let i = 0; i < xs.length - 1; i++){ const x = xs[i], y = xs[i + 1], a = sec(x), b = sec(y); for (let k = 0; k < 12; k++) quad(a[k], a[(k + 1) % 12], b[k], b[(k + 1) % 12], x, y, cols[k], k === 2 ? 1 : 0); for (const [p, q] of [[[-.3, .02], [-.15, .95]], [[-.15, .95], [.15, .95]], [[.15, .95], [.3, .02]]]) quad(p, q, p, q, x, y, med, 0); }
    const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C], ['aK', K]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
    add(g, skin(std(), 'deck', `if (vK.z > 0.5){ float a = abs(vK.x) - 0.75, l = a / 3.55, n = floor(l + 0.5), dd = abs(l - n) * 3.55, far = clamp(length(vViewPosition) / 900.0, 0.0, 1.0);
      float dash = n < 0.5 || n > 2.5 ? 1.0 : 1.0 - step(0.36, fract(vK.y / 12.0)), ln = (1.0 - smoothstep(0.06, 0.12 + 0.2 * far, dd)) * dash * (1.0 - 0.6 * far);
      diffuseColor.rgb *= (0.90 + 0.16 * kn(vec2(vK.x * 0.45, vK.y * 0.03))) * (0.86 + 0.28 * mix(kn(vK.xy * 9.0), 0.5, clamp(far * 12.0, 0.0, 1.0))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.71, 0.66), ln);
      } else { ${WEAR} diffuseColor.rgb *= 1.0 - 0.30 * (1.0 - smoothstep(0.02, 0.05, abs(fract(vK.y / 5.0) - 0.5))) * step(abs(vK.y), 220.0); }`,
      { vdecl: 'attribute vec3 aK; varying vec3 vK;', vert: 'vK = aK;', fdecl: 'varying vec3 vK;', emis: 'if (vP.y > 0.0 && vK.z > 0.5){ float e = abs(fract(vK.y / 40.0 + 0.5) - 0.5) * 40.0, f = length(vec2(e / 15.0, (abs(vK.x) - 3.0) / 9.0)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.66, 0.34) * uN * 1.5 * (0.12 + exp(-f * f * 1.6)); }' }), 'PenangBridgeDeck'); }
  // ---- 96 stay cables ----
  { const list = []; for (const s of [-1, 1]) for (const q of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 12; i++){ const d = 14 + i * 8, x = s * TX; list.push([x, 42 + d * .47, x + q * d, z]); }
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .17, 1, 6, 1, true).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xd9d5c8, roughness: .5, emissive: 0xffb870, emissiveIntensity: 0 }), list.length), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    list.forEach(([x, y, dx, s], i) => { a.set(x, y, s * LEG); b.set(...at(dx, s * 15.1, .6)).sub(a); O.position.copy(a); O.scale.set(1, b.length(), 1); O.quaternion.setFromUnitVectors(up, b.normalize()); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); O.quaternion.identity(); m.name = 'PenangBridgeCables'; m.castShadow = !LITE; m.computeBoundingSphere(); G.add(m); G.cable = m.material; }
  // ---- viaduct piers every 40 m: two columns on a footing, a crosshead under the deck; an earth ramp where the deck is low ----
  { const box = [], col = [], put = (x, k, y0, y1, a, b, c) => { const p = at(x, k); O.position.set(p[0], (y0 + y1) / 2, p[2]); O.rotation.set(0, -nrm(x)[2], 0); O.scale.set(a, y1 - y0, b); O.updateMatrix(); box.push(O.matrix.clone()); col.push(c); };
    for (const s of [-1, 1]) for (let i = 0; ; i++){ const x = s * (SX + 40 * i); if (x < A + 10 || x > B || yd(x) < 5) break; const big = i === 0, y = yd(x) - 2.4, a = big ? 3.4 : 1.7;
      put(x, 0, -1.2, 1.4, big ? 11 : 5.6, big ? 34 : 27, '#8f8778'); for (const k of big ? [-11, 11] : [-8, 8]) put(x, k, 1.4, y - 1.6, a, big ? 6 : 4.8, '#ab9f8e'); put(x, 0, y - 1.7, y + .1, a + .5, big ? 30 : 24, '#a4988a'); }
    for (let x = B - 10; yd(x) < 5; x -= 20) put(x, 0, -.5, Math.max(-.3, yd(x) - 1.2), 21, 26.4, '#a39a8a');
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), skin(new THREE.MeshStandardMaterial({ roughness: .9 }), 'pier', WEAR), box.length), c = new THREE.Color(); box.forEach((M, i) => { m.setMatrixAt(i, M); m.setColorAt(i, c.set(col[i])); }); m.name = 'PenangBridgePiers'; m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); }
  // ---- rock islands that guard the towers and the side piers, sizes from the map ----
  { let seed = 8; const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, n = LITE ? 56 : 110, m = LITE ? 14 : 22, v = [], C = [], pal = ['#5f6b3c', '#6f7544', '#7d7c4e', '#66703a', '#8d8576', '#a0988a', '#787064'].map(lin), H = r => r < .62 ? 2.3 : 2.3 - (r - .62) / .38 * 4.6;
    for (const [cx, hw, hl] of [[-SX, 19, 73], [-TX, 28, 87], [TX, 28, 87], [SX, 19, 73]]){ const g = [];
      for (let i = 0; i <= n; i++){ g.push([]); for (let j = 0; j <= m; j++){ const u = i / n * 2 - 1, w = hw * Math.pow(1 - u * u, .8), r = Math.max(Math.abs(j / m * 2 - 1), Math.abs(u)); g[i].push([cx + (j / m * 2 - 1) * w, H(r) + (R() - .5) * (r > .6 ? 1 : .22), u * hl]); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const t of [[g[i][j], g[i + 1][j], g[i + 1][j + 1]], [g[i][j], g[i + 1][j + 1], g[i][j + 1]]]){ v.push(...t.flat()); const c = pal[(t[0][1] + t[1][1] + t[2][1]) / 3 > 1.95 ? R() * 4 | 0 : 4 + (R() * 3 | 0)]; C.push(...c, ...c, ...c); } }
    const g = geo(v); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); add(g, std(), 'PenangBridgeIslands').castShadow = false; }
  // ---- lamp posts on the median, one every 40 m ----
  { const pole = mergeGeometries([tint(new THREE.CylinderGeometry(.09, .14, 10, 6).translate(0, 5.8, 0), '#c9ccca'), ...[-1, 1].map(s => tint(new THREE.BoxGeometry(.12, .12, 2.6).rotateX(-s * .18).translate(0, 11, s * 1.25), '#c9ccca'))]), head = mergeGeometries([-1, 1].map(s => new THREE.BoxGeometry(.4, .16, 1).translate(0, 11.25, s * 2.7))), xs = []; for (let x = Math.ceil(A / 40) * 40; x < B; x += 40) xs.push(x);
    const bulb = new THREE.MeshStandardMaterial({ color: 0xe8e6dc, emissive: 0xffc27a, emissiveIntensity: 0 }), ms = [new THREE.InstancedMesh(pole, std({ roughness: .6 }), xs.length), new THREE.InstancedMesh(head, bulb, xs.length)]; O.scale.set(1, 1, 1);
    xs.forEach((x, i) => { O.position.set(...at(x, 0)); O.rotation.set(0, -nrm(x)[2], 0); O.updateMatrix(); for (const m of ms) m.setMatrixAt(i, O.matrix); }); for (const m of ms){ m.name = 'PenangBridgeLamps'; m.computeBoundingSphere(); G.add(m); } ms[0].castShadow = !LITE; G.bulb = bulb; }
  return G;
}

export function setRoads(roads){ L = roads.bridge; }                 // before anything is placed: lamps, traffic and walking ask for the deck
export function build(){
  const G = bridge();
  return { groups: [G], rigs: [{ setNight(on){ night.value = on ? 1 : 0; G.bulb.emissiveIntensity = on ? 4 : 0; G.red.emissiveIntensity = on ? 3 : 0; G.cable.emissiveIntensity = on ? .1 : 0; } }] };
}

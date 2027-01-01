// Small parts of a model are not drawn when they would be smaller than a dot on the screen: the railings, mullions and ornaments of a landmark a kilometre away.
// The triangles of a mesh are put in order once, biggest loose part first, so that leaving out the small ones is only a shorter draw range. Nothing is copied or simplified.
import * as THREE from 'three';

const LEAST = 2500, STEPS = [8, 5, 3.2, 2, 1.3, .8, .5, .32, .2, .12], seen = new WeakSet(), list = [], box = new THREE.Box3(), ball = new THREE.Sphere();
export const FINE = { dots: 1.5, list };      // dots: parts smaller than this many points of the screen are left out

// Sort one mesh, a little at a time. Parts are triangles that share corners (same place, to the millimetre).
function* sort(m){
  const g = m.geometry, p = g.attributes.position, old = g.index, n = (old ? old.count : p.count) / 3, V = p.count, A = p.array, s = p.itemSize, up = new Int32Array(V), at = new Map();
  const root = i => { while (up[i] !== i){ up[i] = up[up[i]]; i = up[i]; } return i; }, sc = m.matrixWorld.getMaxScaleOnAxis();
  for (let i = 0; i < V; i++){ const k = Math.round(A[i * s] * 1000) * 73856093 + Math.round(A[i * s + 1] * 1000) * 19349663 + Math.round(A[i * s + 2] * 1000) * 83492791, j = at.get(k); if (j === undefined){ at.set(k, i); up[i] = i; } else up[i] = j; if ((i & 8191) === 8191) yield; }
  const I = old ? old.array : null, c = t => I ? I[t] : t;
  for (let t = 0; t < n; t++){ const a = root(c(t * 3)), b = root(c(t * 3 + 1)), d = root(c(t * 3 + 2)); up[b] = a; up[root(d)] = a; if ((t & 8191) === 8191) yield; }
  const B = new Map(); for (let t = 0; t < n; t++){ const r = root(c(t * 3)); let b = B.get(r); if (!b) B.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let v = 0; v < 3; v++){ const o = c(t * 3 + v) * s; for (let k = 0; k < 3; k++){ const x = A[o + k]; if (x < b[k]) b[k] = x; if (x > b[k + 3]) b[k + 3] = x; } } if ((t & 8191) === 8191) yield; }
  // how big a part looks: the middle of its two longest sides, so a long thin rail counts as thin
  const level = new Map(); for (const [r, b] of B){ const d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((x, y) => y - x), size = Math.sqrt(d[0] * Math.max(d[1], .002)) * sc; let l = STEPS.findIndex(q => size >= q); level.set(r, l < 0 ? STEPS.length : l); }
  const count = new Array(STEPS.length + 1).fill(0); for (let t = 0; t < n; t++) count[level.get(root(c(t * 3)))]++; if (count[0] > n * .93) return;      // all of it is big
  const from = []; let k = 0; for (const q of count){ from.push(k); k += q; } const ends = from.map((f, i) => (f + count[i]) * 3), N = V > 65535 ? new Uint32Array(n * 3) : new Uint16Array(n * 3);
  for (let t = 0; t < n; t++){ const o = from[level.get(root(c(t * 3)))]++ * 3; N[o] = c(t * 3); N[o + 1] = c(t * 3 + 1); N[o + 2] = c(t * 3 + 2); }
  if (!m.parent) return; g.setIndex(new THREE.BufferAttribute(N, 1));
  if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); if (!g.boundingBox) g.computeBoundingBox(); box.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
  list.push({ m, g, ends, all: n * 3, box: box.clone(), now: n * 3 });
}
// all big plain meshes of a model that stands still
export function* fineSteps(root){
  const L = []; root.updateMatrixWorld(true); root.traverse(o => { const g = o.geometry; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !g?.attributes.position?.array || g.attributes.position.isInterleavedBufferAttribute || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length || o.userData.live) return; if (seen.has(g)){ const i = list.findIndex(q => q.g === g); if (i >= 0){ g.setDrawRange(0, Infinity); list.splice(i, 1); } return; } seen.add(g); if ((g.index ? g.index.count : g.attributes.position.count) / 3 >= LEAST) L.push(o); });      // one shape shown in two places keeps every part
  for (const m of L){ yield; yield* sort(m); }
}
let turn = 0;
export function fineUpdate(cam, height, force){      // cam: a PerspectiveCamera; a few meshes a frame, all after a jump
  const k = 2 * Math.tan(cam.fov * Math.PI / 360) / height * FINE.dots, p = cam.getWorldPosition(ball.center), n = force ? list.length : Math.min(list.length, 24);
  for (let i = 0; i < n; i++){ const q = list[turn++ % list.length], least = q.box.distanceToPoint(p) * k; let c = q.all; if (least > STEPS[STEPS.length - 1]){ let l = STEPS.findIndex(s => s < least); c = l <= 0 ? q.ends[0] : q.ends[l]; } if (c !== q.now){ q.now = c; q.g.setDrawRange(0, c); } }
}

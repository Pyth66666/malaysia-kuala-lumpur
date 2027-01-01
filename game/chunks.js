// Spatial chunking + distance LOD for the explorer's giant merged meshes (buildings, roofs, roads, ground, grass, structures).
// Each source mesh is split into square tiles; every tile gets a bounding sphere so three.js frustum-culls the ones behind the camera,
// and a per-tile distance cut hides tiles beyond the quality's far limit. Triangles never change: only which tiles are drawn.
import * as THREE from 'three';
import { finish, LITE } from '../render/util.js';

const TILE = LITE ? 420 : 320;       // fewer, larger pieces on phones: fewer draw calls
// split one non-indexed triangle mesh into tiles by triangle centroid. Returns the new group; the source mesh is hidden.
// Tiles are indexed (corners shared with the previous triangle are reused) and use small number formats: bytes for normals,
// half floats for colours and facade data. That is less than half the memory of the plain triangles.
const free = function(){ this.array = null; }, half = THREE.DataUtils.toHalfFloat;
function pick(X, keep, n, s){ const o = new Float32Array(n * s); for (let i = 0, k = 0; i < n; i++) for (let a = keep[i] * s, e = a + s; a < e; a++) o[k++] = X[a]; return o; }
function bytes(X, keep, n){ const o = new Int8Array(n * 4); for (let i = 0; i < n; i++){ const a = keep[i] * 3, k = i * 4; o[k] = X[a] * 127; o[k + 1] = X[a + 1] * 127; o[k + 2] = X[a + 2] * 127; } return o; }
// S numbers per corner are written (3 are read); neighbours mostly repeat the last value, so remember it
function halves(X, keep, n, S){ const o = new Uint16Array(n * S); let v0 = 0, v1 = 0, v2 = 0, h0 = 0, h1 = 0, h2 = 0; for (let i = 0, k = 0; i < n; i++, k += S){ const a = keep[i] * 3, x = X[a], y = X[a + 1], z = X[a + 2]; if (x !== v0){ v0 = x; h0 = half(x); } if (y !== v1){ v1 = y; h1 = half(y); } if (z !== v2){ v2 = z; h2 = half(z); } o[k] = h0; o[k + 1] = h1; o[k + 2] = h2; } return o; }
function bounds(g){ const P = g.attributes.position.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++){ const v = P[i + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); const c = g.boundingBox.getCenter(new THREE.Vector3()); let r = 0; for (let i = 0; i < P.length; i += 3) r = Math.max(r, (P[i] - c.x) ** 2 + (P[i + 1] - c.y) ** 2 + (P[i + 2] - c.z) ** 2); g.boundingSphere = new THREE.Sphere(c, Math.sqrt(r)); }
// a thin mesh gets larger tiles: each tile is a separate order to the graphics card, and a few hundred triangles are not worth one
function fit(src, geo){ if (LITE) return TILE; const P = geo.attributes.position.array, seen = new Set(); for (let i = 0; i < P.length; i += 9) seen.add(Math.floor(P[i] / TILE) * 4096 + Math.floor(P[i + 2] / TILE)); return P.length / 9 / Math.max(1, seen.size) < 1100 ? TILE * 2 : TILE; }
export const chunkMesh = (src, tile) => finish(chunkSteps(src, tile));
export function* chunkSteps(src, tile){ const p = yield* chunkPlan(src, tile); for (const j of p.jobs){ yield; j.make(); } p.jobs = null; return p; }
// Sort the triangles into tiles. Each entry of `jobs` {x, z, make()} then builds one tile; the source mesh is freed with the last.
function* chunkPlan(src, tile){
  let geo = src.geometry; if (geo.index){ geo = geo.toNonIndexed(); } tile ??= fit(src, geo);
  const names = Object.keys(geo.attributes).filter(a => a === 'position' || a === 'normal' || (a === 'uv' ? !src.material.userData.noUv : a === 'color' ? src.material.vertexColors : a === 'aInfo')), A = Object.fromEntries(names.map(a => [a, geo.getAttribute(a).array])), pos = A.position, n = pos.length / 9;
  const N = A.normal, U = A.uv, C = A.color, I = A.aInfo, cell = new Int32Array(n), id = new Map(), count = [];
  for (let t = 0; t < n; t++){ const o = t * 9, k = Math.floor((pos[o] + pos[o + 3] + pos[o + 6]) / 3 / tile) * 4096 + Math.floor((pos[o + 2] + pos[o + 5] + pos[o + 8]) / 3 / tile); let c = id.get(k); if (c === undefined){ c = count.length; id.set(k, c); count.push(0); } cell[t] = c; count[c]++; if ((t & 32767) === 32767) yield; }
  const start = new Int32Array(count.length + 1); count.forEach((c, i) => { start[i + 1] = start[i] + c; }); const at = start.slice(), order = new Int32Array(n); for (let t = 0; t < n; t++) order[at[cell[t]]++] = t;
  const group = new THREE.Group(); group.name = (src.name || src.material?.name || 'chunks') + '_tiles'; group.userData.noDrape = true; group.matrixWorldAutoUpdate = false; const tiles = [];      // tiles never move: their places are set once, in make()
  let left = count.length; src.visible = false; src.parent.add(group); if (!left) return { group, tiles, tris: n, jobs: [] };
  const make = c => {
    const nt = count[c], keep = new Int32Array(nt * 3), idx = nt * 3 > 65535 ? new Uint32Array(nt * 3) : new Uint16Array(nt * 3); let nv = 0, prev = -1;
    for (let q = 0; q < nt; q++){
      const t = order[start[c] + q];
      for (let v = 0; v < 3; v++){
        const a = t * 3 + v, pa = a * 3, x = pos[pa], y = pos[pa + 1], z = pos[pa + 2]; let hit = -1;
        if (prev >= 0) for (let w = 0; w < 3; w++){
          const b = prev * 3 + w, pb = b * 3; if (pos[pb] !== x || pos[pb + 1] !== y || pos[pb + 2] !== z) continue;
          if (N && (N[pa] !== N[pb] || N[pa + 1] !== N[pb + 1] || N[pa + 2] !== N[pb + 2])) continue; if (U && (U[a * 2] !== U[b * 2] || U[a * 2 + 1] !== U[b * 2 + 1])) continue; if (C && (C[pa] !== C[pb] || C[pa + 1] !== C[pb + 1] || C[pa + 2] !== C[pb + 2])) continue;
          hit = idx[(q - 1) * 3 + w]; break;
        }
        if (hit < 0){ hit = nv; keep[nv++] = a; } idx[q * 3 + v] = hit;
      }
      prev = t;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pick(pos, keep, nv, 3), 3)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(bytes(N, keep, nv), 4, true)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(pick(U, keep, nv, 2), 2));
    if (C) g.setAttribute('color', new THREE.Float16BufferAttribute(halves(C, keep, nv, 3), 3)); if (I) g.setAttribute('aInfo', new THREE.Float16BufferAttribute(halves(I, keep, nv, 4), 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); bounds(g); if (LITE) for (const a of [g.index, ...Object.values(g.attributes)]) a.onUpload(free);       // the graphics chip has its copy
    const m = new THREE.Mesh(g, src.material); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; m.userData.noDrape = true; m.frustumCulled = true;
    const b = g.boundingSphere.center; m.userData.cx = b.x; m.userData.cz = b.z; m.userData.r = g.boundingSphere.radius; m.renderOrder = src.renderOrder; m.visible = false; group.add(m); m.matrixAutoUpdate = false; group.updateWorldMatrix(true, false); m.matrixWorld.copy(group.matrixWorld); tiles.push(m);       // Lod.update shows it when it is in reach
    if (!--left){ src.geometry.dispose(); src.geometry = new THREE.BufferGeometry(); }
  };
  return { group, tiles, tris: n, jobs: count.map((_, c) => { const o = order[start[c]] * 9; return { x: pos[o], z: pos[o + 2], make: () => make(c) }; }) };
}

// Distance-cull an InstancedMesh: keeps a master copy of every matrix (and colour), and each update packs the instances
// within `range` of (px,pz) to the front and sets mesh.count. Cheap for a few thousand instances.
export class InstCull {
  constructor(mesh, range = 600){ this.m = mesh; this.range = range; this.n = mesh.count; this.mat = new Float32Array(mesh.instanceMatrix.array.subarray(0, this.n * 16)); this.col = mesh.instanceColor ? new Float32Array(mesh.instanceColor.array.subarray(0, this.n * 3)) : null; this.px = new Float32Array(this.n); this.pz = new Float32Array(this.n); for (let i = 0; i < this.n; i++){ this.px[i] = this.mat[i * 16 + 12]; this.pz[i] = this.mat[i * 16 + 14]; } this.last = [1e9, 1e9]; }
  update(x, z, range = this.range, force){
    if (!force && Math.hypot(x - this.last[0], z - this.last[1]) < 25 && range === this.lr) return; this.last = [x, z]; this.lr = range; const r2 = range * range, a = this.m.instanceMatrix.array, c = this.m.instanceColor?.array; let k = 0;
    for (let i = 0; i < this.n; i++){ const dx = this.px[i] - x, dz = this.pz[i] - z; if (dx * dx + dz * dz > r2) continue; a.set(this.mat.subarray(i * 16, i * 16 + 16), k * 16); if (c && this.col) c.set(this.col.subarray(i * 3, i * 3 + 3), k * 3); k++; }
    this.m.count = k; this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
}
export class Lod {
  constructor(game){ this.g = game; this.sets = []; this.rest = []; this.far = { low: 950, medium: 1500, high: 3200 }; this.tick = 0; }
  // now: the tiles round the visitor, and everything for the land itself; the others wait in `rest`
  addMesh(mesh, farScale = 1, tile){
    if (!mesh) return; const r = finish(chunkPlan(mesh, tile)), c = this.g.kl.camera.position, near = farScale >= 3 ? 1e9 : LITE ? 750 : 1300; r.farScale = farScale; this.sets.push(r);
    for (const j of r.jobs) Math.hypot(j.x - c.x, j.z - c.z) < near ? j.make() : this.rest.push(j); r.jobs = null; return r;
  }
  *restSteps(){ const c = this.g.kl.camera.position, d = j => (j.x - c.x) ** 2 + (j.z - c.z) ** 2; this.rest.sort((a, b) => d(b) - d(a)); while (this.rest.length){ this.rest.pop().make(); yield; } this.px = 1e9; }
  *meshSteps(mesh, farScale = 1, tile){ if (!mesh) return; const r = yield* chunkSteps(mesh, tile); if (r){ r.farScale = farScale; this.sets.push(r); } return r; }
  *addGround(){ let n = 0; for (const m of [...(this.g.ground?.group.children ?? [])]) if (m.userData.whole){ m.userData.whole = false; const r = yield* this.meshSteps(m, /Kerb|Edge/.test(m.name) ? .18 : .3); r.group.updateMatrixWorld(true); this.px = 1e9; n += r.tris; } return n; }      // kerbs, pavements, lines
  build(){
    const w = this.g.kl.meshes; let tris = 0;
    for (const m of [...(this.g.kl.cityMeshes ?? []), w?.roadMesh, w?.greenMesh]){ const r = this.addMesh(m, m === w?.roadMesh ? .9 : /curtain|ribbon|condo/.test(m.name) ? 2.8 : 1); /* towers show above the streets from far away, shop-houses do not */ if (r) tris += r.tris; }
    for (const m of [...(this.g.kl.city.getObjectByName('Railways')?.children ?? [])]) if (m.name.startsWith('Rail_')) tris += this.addMesh(m, m.name === 'Rail_steel' ? .35 : .9).tris;
    // every other large static mesh directly under the city (water, terrain, structures, embankments, paved, bare ...)
    const done = new Set(this.sets.map(s => s.group));
    for (const m of [...this.g.kl.city.children]){
      if (!m.isMesh || m.isInstancedMesh || !m.visible || done.has(m)) continue; const g = m.geometry, n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      if (n < 20000 || m.name.endsWith('_tiles')) continue; const big = m === w?.ground && m.userData.far, r = big ? this.addMesh(m, 99, 1280) : this.addMesh(m, m === w?.ground ? 3 : 1.4); if (r) tris += r.tris;      // a wide city keeps its ground in sight, in few large pieces
    }
    this.inst = []; const L = this.g.kl.lamps; for (const m of L ? [L.poleInst, L.headInst, L.poolInst] : []) this.inst.push(new InstCull(m, 520));     // lamps: only the ones near you
    this.g.kl.scene.updateMatrixWorld(true); console.log('[lod] chunked', this.sets.length, 'meshes,', this.sets.reduce((a, s) => a + s.tiles.length, 0), 'tiles,', tris, 'triangles');
  }
  update(px, pz, py = 0){
    const q0 = this.g.quality, reach = this.g.kl.governor?.reach ?? 1, up = (1 + Math.min(1.6, Math.max(0, py - 40) / 180)) * reach;
    this.g.kl.foliage?.update(px, py, pz, { low: 70, medium: 120, high: 210 }[q0] ?? 120, ({ low: 700, medium: 1100, high: 2200 }[q0] ?? 1100) * (this.g.view ?? 1) * up);
    const qd = { low: 260, medium: 420, high: 700 }[this.g.quality] ?? 420; for (const c of this.inst ?? []) c.update(px, pz, c.m === this.g.kl.lamps?.poolInst ? qd * (1 + (up - 1) * 4) : qd);     // lamp glow carries far when seen from the air
    // send tiles to the graphics chip shortly before they come into view, one or two a frame: a dozen at once is a visible hitch
    for (const m of this.warm ?? []) m.frustumCulled = true; this.warm = []; if (!LITE && this.queue) for (let i = 0; i < 2 && this.queue.length; i++){ const m = this.queue.pop(); if (!m.visible) { m.userData.sent = false; continue; } m.frustumCulled = false; this.warm.push(m); }
    const jump = Math.hypot(px - (this.px ?? 1e9), pz - (this.pz ?? 1e9)) > 40; if ((this.tick++ & 7) !== 0 && !jump) return; this.px = px; this.pz = pz; /* at once after a teleport */ const q = this.g.quality, F = (this.far[q] ?? 2200) * (this.g.view ?? 1) * up;
    let more = false; for (const s of this.sets) for (const m of s.tiles){ const d = Math.hypot(m.userData.cx - px, m.userData.cz - pz) - m.userData.r; m.visible = d < F * s.farScale; if (!LITE && m.visible && !m.userData.sent){ m.userData.sent = true; m.userData.d = d; (this.queue ??= []).push(m); more = true; } } if (more) this.queue.sort((a, b) => b.userData.d - a.userData.d);
  }
  stats(){ let vis = 0, all = 0, tri = 0; for (const s of this.sets) for (const m of s.tiles){ all++; if (m.visible){ vis++; tri += m.geometry.index.count / 3; } } return { tiles: all, visible: vis, visibleTris: tri }; }
}

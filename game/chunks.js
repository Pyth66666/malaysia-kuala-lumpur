// Spatial chunking + distance LOD for the explorer's giant merged meshes (buildings, roofs, roads, ground, grass, structures).
// Each source mesh is split into square tiles; every tile gets a bounding sphere so three.js frustum-culls the ones behind the camera,
// and a per-tile distance cut hides tiles beyond the quality's far limit. Triangles never change: only which tiles are drawn.
import * as THREE from 'three';

const TILE = 320;
// split one non-indexed triangle mesh into tiles by triangle centroid. Returns the new group; the source mesh is hidden.
export function chunkMesh(src, tile = TILE){
  let geo = src.geometry; if (geo.index){ geo = geo.toNonIndexed(); }
  const pos = geo.getAttribute('position');
  const attrs = Object.keys(geo.attributes), n = pos.count / 3, buckets = new Map();
  for (let t = 0; t < n; t++){
    const i = t * 3, cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3, k = Math.floor(cx / tile) + ',' + Math.floor(cz / tile);
    let b = buckets.get(k); if (!b){ b = []; buckets.set(k, b); } b.push(t);
  }
  const group = new THREE.Group(); group.name = (src.name || src.material?.name || 'chunks') + '_tiles'; group.userData.noDrape = true; const tiles = [];
  for (const [, ts] of buckets){
    const g = new THREE.BufferGeometry();
    for (const a of attrs){ const A = geo.getAttribute(a), sz = A.itemSize, out = new Float32Array(ts.length * 3 * sz); let o = 0; for (const t of ts) for (let v = 0; v < 3; v++){ const i = t * 3 + v; for (let c = 0; c < sz; c++) out[o++] = A.array[i * sz + c]; } g.setAttribute(a, new THREE.BufferAttribute(out, sz)); }
    g.computeBoundingBox(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, src.material); m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow; m.userData.noDrape = true; m.frustumCulled = true;
    const c = g.boundingSphere.center; m.userData.cx = c.x; m.userData.cz = c.z; m.userData.r = g.boundingSphere.radius; group.add(m); tiles.push(m);
  }
  src.visible = false; src.parent.add(group); src.geometry.dispose(); src.geometry = new THREE.BufferGeometry();      // the tiles are copies: free the original
  return { group, tiles, tris: n };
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
  constructor(game){ this.g = game; this.sets = []; this.far = { low: 800, medium: 1500, high: 3200 }; this.tick = 0; }
  addMesh(mesh, farScale = 1){ if (!mesh) return; const r = chunkMesh(mesh); if (r){ r.farScale = farScale; this.sets.push(r); } return r; }
  addGround(){ let n = 0; for (const m of [...(this.g.ground?.group.children ?? [])]) if (m.isMesh && !m.isInstancedMesh && m.visible) n += this.addMesh(m, .3).tris; return n; }      // kerbs, pavements, lines
  build(){
    const w = this.g.kl.meshes; let tris = 0;
    for (const m of [...(this.g.kl.cityMeshes ?? []), w?.roadMesh, w?.greenMesh]){ const r = this.addMesh(m, m === w?.roadMesh ? .9 : /curtain|ribbon|condo/.test(m.name) ? 2.8 : 1); /* towers show above the streets from far away, shop-houses do not */ if (r) tris += r.tris; }
    tris += this.addGround();
    for (const m of [...(this.g.kl.city.getObjectByName('Railways')?.children ?? [])]) if (m.name.startsWith('Rail_')) tris += this.addMesh(m, m.name === 'Rail_steel' ? .35 : .9).tris;
    // every other large static mesh directly under the city (water, terrain, structures, embankments, paved, bare ...)
    const done = new Set(this.sets.map(s => s.group));
    for (const m of [...this.g.kl.city.children]){
      if (!m.isMesh || m.isInstancedMesh || !m.visible || done.has(m)) continue; const g = m.geometry, n = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
      if (n < 20000 || m.name.endsWith('_tiles')) continue; const r = this.addMesh(m, m === w?.ground ? 3 : 1.4); if (r) tris += r.tris;
    }
    this.inst = []; const L = this.g.kl.lamps; for (const m of L ? [L.poleInst, L.headInst, L.poolInst] : []) this.inst.push(new InstCull(m, 520));     // lamps: only the ones near you
    this.g.kl.scene.updateMatrixWorld(true); console.log('[lod] chunked', this.sets.length, 'meshes,', this.sets.reduce((a, s) => a + s.tiles.length, 0), 'tiles,', tris, 'triangles');
  }
  update(px, pz, py = 0){
    const q0 = this.g.state.s.settings.quality, up = 1 + Math.min(1.6, Math.max(0, py - 40) / 180);
    this.g.kl.foliage?.update(px, py, pz, { low: 70, medium: 120, high: 210 }[q0] ?? 120, ({ low: 500, medium: 1100, high: 2200 }[q0] ?? 1100) * up);
    const qd = { low: 260, medium: 420, high: 700 }[this.g.state.s.settings.quality] ?? 420; for (const c of this.inst ?? []) c.update(px, pz, c.m === this.g.kl.lamps?.poolInst ? qd * (1 + (up - 1) * 4) : qd);     // lamp glow carries far when seen from the air
    if ((this.tick++ & 7) !== 0) return; const q = this.g.state.s.settings.quality, F = (this.far[q] ?? 2200) * up;
    for (const s of this.sets) for (const m of s.tiles){ const d = Math.hypot(m.userData.cx - px, m.userData.cz - pz) - m.userData.r; m.visible = d < F * s.farScale; }
  }
  stats(){ let vis = 0, all = 0, tri = 0; for (const s of this.sets) for (const m of s.tiles){ all++; if (m.visible){ vis++; tri += m.geometry.getAttribute('position').count / 3; } } return { tiles: all, visible: vis, visibleTris: tri }; }
}

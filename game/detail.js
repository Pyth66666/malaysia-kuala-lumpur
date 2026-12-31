// Building detail layer (pass A) from data/kl_buildings.json (OSM tags: building, height, levels, roof:shape, religion).
// Adds, per type: shophouse arcades + shutters + signboards (invented names, EN/MS/ZH), apartment balconies + AC units + laundry poles,
// rooftop water tanks / AC condensers / lift rooms, mosque domes + minarets, temple tiled roofs, pitched roofs on houses,
// lit shopfront strips + awnings at night. Distance LOD: only buildings within RADIUS of the player get detail; the set is
// rebuilt (merged geometry, ~8 draw calls) when the player moves REBUILD metres. Far buildings keep the explorer's merged meshes.
import * as THREE from 'three';
import { CITY } from './cities.js';
import { rng } from '../landmarks/facade.js';
import { obb } from '../render/buildings.js';
import { lin } from '../render/util.js';

const RADIUS = { low: 120, medium: 200, high: 320 }, REBUILD = 70;
const NAMES = CITY.flat ? [['Kedai Runcit', '杂货'], ['Restoran', '餐室'], ['Kedai Emas', '金行'], ['Kopitiam', '茶室'], ['Kedai Kain', '布庄'], ['Hardware', '五金'], ['Alat Tulis', '文具'], ['Salun Rambut', '发廊'], ['Perabot', '家具'], ['Kedai Kasut', '鞋店'], ['Kedai Kek', '饼家'], ['Telefon Bimbit', '手机'], ['Dobi', ''], ['Pakaian', ''], ['Kedai Buku', '书店'], ['Alat Ganti', ''], ['Warung Makan', '']]
  : [['Kedai Runcit Sin Hock', '新福杂货'], ['Restoran Mei Xiang', '美香餐室'], ['Kedai Emas Wah Seng', '华盛金行'], ['Kopitiam Ah Lim', '亚林咖啡店'], ['Farmasi Sihat', '健康药行'],
  ['Kedai Kain Berjaya', '成功布庄'], ['Bak Kut Teh Hock Lai', '福来肉骨茶'], ['Kedai Ubat Tai Sang', '大生药材'], ['Mamak Selera Kita', ''], ['Kedai Buku Pelita', '光明书店'], ['Salon Rambut Lily', '丽丽发廊'], ['Kedai Teh Lee Heng', '利兴茶庄'],
  ['Restoran Nasi Kandar Jaya', ''], ['Hardware Seng Huat', '成发五金'], ['Kedai Jam Kasturi', ''], ['Cafe Pagi', '早安咖啡'], ['Kedai Roti Bunga Raya', '红花面包']];
const PASTEL = [0xf4d6a0, 0xf2b8b0, 0xa9d6c9, 0xc9c0e8, 0xf6e7a1, 0xb8d3ee, 0xe9b6c8, 0xd9e5a8, 0xf0c9a0];
const hash = n => { let h = n | 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function signTexture(name, zh, bg, fg){
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, 502, 118); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${name.length > 20 ? 36 : 44}px system-ui`; g.fillText(name, 256, zh ? 42 : 64); if (zh){ g.font = 'bold 46px "Microsoft YaHei","Noto Sans CJK SC",system-ui'; g.fillText(zh, 256, 92); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// the pieces are indexed geometries: expand them once, or their triangles come out scrambled
const _flat = new Map(), flatOf = g => { if (!g.index) return g; let f = _flat.get(g); if (!f){ f = g.toNonIndexed(); _flat.set(g, f); } return f; };
// merges {geo, color} pieces into one coloured BufferGeometry
class Merger {
  constructor(){ this.p = []; this.c = []; this.n = 0; }
  add(geo, m, col){ const g = flatOf(geo), pos = g.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(col[0], col[1], col[2]); } this.n += pos.count / 3; }
  mesh(mat){ if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noDrape = true; m.castShadow = m.receiveShadow = true; return m; }
}
const rgb = lin;
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 6), SPH = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), CONE = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);   // a 1 x 1 pyramid
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
const place = (px, py, pz, sx, sy, sz, ry = 0) => _m.compose(_p.set(px, py, pz), _q.setFromAxisAngle(_Y, ry), _s.set(sx, sy, sz)).clone();

// orient ring counter-clockwise in the (x, z) plane used by the scene
function orient(r){ let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a < 0 ? r.slice().reverse() : r; }

const mats = () => ({ wall: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .5 }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 }), sign: new Map(), plane: new THREE.PlaneGeometry(1, .32) });
export class BuildingDetail {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'BuildingDetail'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.center = [1e9, 1e9]; this.stats = {}; this.signTex = new Map(); this.cur = []; this.nightOn = false; }
  async load(){ try { this.data = (await (await fetch(`./data/${CITY.id}_buildings.json`)).json()).b; } catch (e){ console.warn('[detail] no building data', e.message); this.data = []; }
    this.grid = new Map(); for (const b of this.data){ const k = Math.floor(b.x / 100) + ',' + Math.floor(b.z / 100); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(b); }
    // compile what the first shop signs and windows will need now, not while someone is driving past
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(9).fill(1), 3)); const first = new THREE.Group(), X = this.mats = mats(); for (const m of [X.wall, X.glass, X.glow]){ const o = new THREE.Mesh(g, m); o.receiveShadow = o.castShadow = true; o.frustumCulled = false; first.add(o); } this.group.add(first); this.keep = first; setTimeout(() => { first.visible = false; }, 1500);
    // building:part towers and landmark compounds are drawn elsewhere: skip anything under a landmark footprint
    this.skip = new Set(); return this; }
  height(b){ return b.h ?? (b.lv ? b.lv * 3.2 + 1.5 : ({ house: 6, terrace: 8, apartments: 24, residential: 12, commercial: 18, retail: 12, office: 30, hotel: 28, industrial: 10, roof: 3, shed: 3 }[b.t] ?? 10)); }
  kind(b){
    if (b.part) return 'part'; const t = b.t;
    if (t === 'mosque' || (t === 'yes' && b.rl === 'muslim')) return 'mosque'; if (t === 'temple' || t === 'shrine') return 'temple'; if (t === 'church' || t === 'cathedral') return 'church';
    if (t === 'roof' || t === 'shed' || t === 'parking' || t === 'service') return 'minor';
    if (t === 'house' || t === 'detached' || t === 'terrace' || t === 'semidetached_house') return 'house'; if (t === 'apartments' || t === 'residential' || t === 'dormitory') return 'apartments';
    if (t === 'retail' && b.a > 4000) return 'mall';
    const h = this.height(b); if (t === 'office' || (t === 'commercial' && h > 45)) return 'office'; if ((t === 'retail' || t === 'commercial' || t === 'yes') && h <= 22 && b.a < 1500) return 'shophouse';
    return 'other';
  }
  update(px, pz, force){
    if (!this.data?.length) return; const jump = Math.hypot(px - this.center[0], pz - this.center[1]);
    if (force || jump > 200 || jump >= REBUILD && !this.job){ this.center = [px, pz]; this.job = this.steps(px, pz); if (force || jump > 200){ while (!this.job.next().done); this.job = null; } }
    if (this.job){ const t = performance.now(); let r; do r = this.job.next(); while (!r.done && performance.now() - t < 1.5); if (r.done) this.job = null; }       // a little each frame, so moving fast stays smooth
  }
  *steps(px, pz){
    const t0 = performance.now(), q = this.g.quality, R = RADIUS[q] ?? 250; const near = [];
    for (let dx = -Math.ceil(R / 100); dx <= Math.ceil(R / 100); dx++) for (let dz = -Math.ceil(R / 100); dz <= Math.ceil(R / 100); dz++) for (const b of this.grid.get((Math.floor(px / 100) + dx) + ',' + (Math.floor(pz / 100) + dz)) ?? []) if (Math.hypot(b.x - px, b.z - pz) < R) near.push(b);
    const gnd = this.kl.groundAt, bodies = new Merger(), roofs = new Merger(), glassM = new Merger(), glow = new Merger(), signs = [], awn = new Merger(); let counts = {};
    let turn = 0; for (const b of near){
      if ((++turn & 3) === 0) yield; const k = this.kind(b); if (k === 'part' || k === 'minor') continue; counts[k] = (counts[k] || 0) + 1;
      const ring = orient(b.o), n = ring.length - 1; if (b.a < 25 || n < 3 || n > 60) continue;
      const info = this.kl.buildingInfo(ring[0][0], ring[0][1]) ?? this.kl.buildingInfo(ring[1][0], ring[1][1]); if (!info) continue;       // replaced by a landmark model
      const h = info.h, R_ = rng(b.id), y0 = info.base, rt = info.top, bx = info.box, along = -Math.atan2(bx.uz, bx.ux), near2 = Math.hypot(b.x - px, b.z - pz) < R * .6;
      const on = (a, c) => [bx.cx + bx.ux * a - bx.uz * c, bx.cz + bx.uz * a + bx.ux * c];                                                   // point on the roof, in the building's own axes
      // the front is the edge closest to a road
      let front = 0, fl = 0; for (let i = 0; i < n; i++){ const L = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]); if (L > fl){ fl = L; front = i; } }
      const road = this.g.graph.nodes[this.g.graph.nearest(b.x, b.z, 80)]; if (road){ let bd = 1e9; for (let i = 0; i < n; i++){ const mx = (ring[i][0] + ring[i + 1][0]) / 2, mz = (ring[i][1] + ring[i + 1][1]) / 2, d = Math.hypot(mx - road.x, mz - road.z), L = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]); if (L > 4 && d < bd){ bd = d; front = i; } } }
      for (let i = 0; i < n; i++){
        const [ax, az] = ring[i], [ex, ez] = ring[i + 1], L = Math.hypot(ex - ax, ez - az); if (L < 3) continue;
        const dx = (ex - ax) / L, dz = (ez - az) / L, nx = dz, nz = -dx, ry = -Math.atan2(dz, dx);                                             // ring runs so that (dz, -dx) points outward
        const P = (t, o) => [ax + dx * t + nx * o, az + dz * t + nz * o], put = (M, t, y, o, w, hh, d, c) => { const [x, z] = P(t, o); M.add(BOX, place(x, y, z, w, hh, d, ry), rgb(c)); };
        if (k === 'shophouse' && i === front && L >= 4 && info.style === 'shop'){
          // five-foot way: a covered walk on columns in front of the shops, one bay per shop-lot
          const lots = Math.max(1, Math.round(L / 6.2)), w = L / lots, deep = 1.7;
          for (let q = 0; q <= lots; q++) put(bodies, Math.min(L - .2, Math.max(.2, q * w)), y0 + 1.7, deep - .2, .38, 3.4, .38, 0xeae4d6);
          put(bodies, L / 2, y0 + 3.52, deep / 2, L, .26, deep + .25, 0xe4decf); put(bodies, L / 2, y0 + .06, deep / 2, L, .2, deep + .1, 0x9d6a52);          // canopy slab, and a clay-tile floor
          for (let q = 0; q < lots; q++){
            const id = Math.floor(hash(b.id * 7 + q * 31) * NAMES.length), t = (q + .5) * w, [sx, sz] = P(t, deep + .16); if (!this.kl.nameTaken?.(sx, sz)) signs.push({ x: sx, y: y0 + 4.1, z: sz, ang: ry + Math.PI, w: Math.min(w * .82, 5), idx: id });
            if (R_() < .55){ const [vx, vz] = P(t + w * .36, .55); bodies.add(BOX, place(vx, y0 + 5.9, vz, .12, 2.6, .8, ry), rgb([0xb3261e, 0x1c5b8c, 0xd99a1c, 0x2d6b3f][id % 4])); }                                  // hanging blade sign
            if (R_() < .5) put(awn, t, y0 + 2.95, deep + .55, w * .8, .05, 1.1, [0x2f6b4a, 0x9c2f28, 0x2f5a86, 0xd9c9a4][id % 4]);
            for (let f = 1; f < Math.round(h / 3.3); f++) if (R_() < .45) put(bodies, t - w * .3 + R_() * w * .5, y0 + 3.6 + f * 3.2 - 1.3, .28, .85, .58, .36, 0xdedfdb);                                                     // air conditioners
          }
          put(bodies, L / 2, rt - .12, .12, L, .26, .34, 0xefe9db);                                                                          // cornice
        } else if (k === 'mall' && i === front) put(glow, L / 2, y0 + Math.min(h, 16) * .6, .25, Math.min(L * .5, 22), Math.min(h, 14) * .5, .2, 0x8fc4ff);
        else if (info.style === 'shop' && h > 5 && L > 7 && near2) for (let q = 0; q < L / 9; q++) if (R_() < .5) put(bodies, 1 + R_() * (L - 2), y0 + 4.4 + Math.floor(R_() * Math.max(1, (h - 5) / 3.4)) * 3.4, .28, .85, .58, .36, 0xd9dad6);
      }
      // ---- rooftop equipment, laid out along the building
      if (!info.gable && h > 6 && b.a > 120 && info.rect > .55){
        const W = bx.w * .8, D = bx.d * .8, inside = (x, z) => { let c = false; for (let i = 0, j = n - 1; i < n; j = i++){ const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
        const roof = (a, c, w, hh, d, col, G = BOX, yy = hh / 2) => { const [x, z] = on(a, c); if (inside(x, z)) roofs.add(G, place(x, rt + yy, z, w, hh, d, along), rgb(col)); };
        if (b.a > 260){ const hh = h > 60 ? 5 : 2.9; roof(-W * .18, 0, Math.min(9, W * .3), hh, Math.min(6, D * .45), 0xb9b5aa); if (h > 60) roof(-W * .18, 0, .3, 9, .3, 0x8b8f92, BOX, hh + 4.5); }                                      // lift motor room, mast on towers
        if (R_() < .6) for (let q = 0; q < 1 + (b.a > 700); q++){ roof(W * .28 + q * 2.6, D * .2, .95, 1.7, .95, R_() < .5 ? 0x3d6f9e : 0xc9ccca, CYL, 1.5); roof(W * .28 + q * 2.6, D * .2, 1.6, .6, 1.6, 0x77756f); }                 // water tanks on a plinth
        for (let q = 0; q < Math.min(9, 1 + b.a / 260); q++) roof((R_() - .5) * W, (R_() - .5) * D, 1.1 + R_() * 1.3, .9 + R_() * .7, .9 + R_() * .6, 0xc4c6c2);                                                                      // condensers
        if (R_() < .5) roof((R_() - .5) * W * .5, (R_() - .5) * D * .6, Math.min(12, W * .5), .35, .45, 0xa9acab, BOX, .6);                                                                                                            // duct
        if (info.style === 'condo' && h > 45 && R_() < .4) roof(W * .12, -D * .18, Math.min(14, W * .4), .3, Math.min(6, D * .3), 0x3fa3bd);                                                                                              // pool
      }
      if (k === 'mosque' || b.rf === 'dome' || b.rf === 'onion'){
        const r = Math.max(2.2, bx.d * .28), [x, z] = [bx.cx, bx.cz], c = k === 'mosque' ? 0x3f8f7c : 0xcdb26a; roofs.add(CYL, place(x, rt + .6, z, r * 1.05, 1.2, r * 1.05), rgb(0xefeade)); roofs.add(SPH, place(x, rt + 1.2, z, r, r * 1.05, r), rgb(c)); roofs.add(CYL, place(x, rt + 1.2 + r * 1.3, z, .09, r * .6, .09), rgb(0xd9b84e));
        if (k === 'mosque'){ const mh = Math.max(h + 9, 19), [mx, mz] = on(bx.w * .5 + 1.2, bx.d * .5 - 1); roofs.add(CYL, place(mx, y0 + mh / 2, mz, .95, mh, .95), rgb(0xf1ede2)); roofs.add(CYL, place(mx, y0 + mh * .8, mz, 1.5, .4, 1.5), rgb(0xe0dac9)); roofs.add(SPH, place(mx, y0 + mh, mz, 1.15, 1.6, 1.15), rgb(c)); }
      }
      if (k === 'temple'){ roofs.add(CONE, place(bx.cx, rt + 1.5, bx.cz, bx.w * 1.1, 3, bx.d * 1.1, along), rgb(0xa8452f)); roofs.add(BOX, place(bx.cx, rt + .1, bx.cz, bx.w + 1.4, .35, bx.d + 1.4, along), rgb(0xc99a3a)); }
      if (k === 'church'){ const [x, z] = on(-bx.w * .5 + 2, 0); roofs.add(BOX, place(x, y0 + (h + 6) / 2, z, 3.4, h + 6, 3.4, along), rgb(0xefeae0)); roofs.add(CONE, place(x, y0 + h + 9, z, 3.8, 6, 3.8, along), rgb(0x7c4b3c)); }
    }
    // the same materials every time: a new one would be compiled again by the graphics chip, a visible hitch
    const X = this.mats ??= mats(), fresh = [];
    const add = (mesh, name) => { if (mesh){ mesh.name = name; fresh.push(mesh); } };
    add(bodies.mesh(X.wall), 'facade'); yield; add(roofs.mesh(X.wall), 'roofs'); yield; add(awn.mesh(X.wall), 'awnings');
    add(glassM.mesh(X.glass), 'glass');
    this.glowMat = X.glow; const gm = glow.mesh(this.glowMat); if (gm){ gm.castShadow = false; add(gm, 'shopglow'); }
    this.applyNight();
    // signboards: instanced planes, one texture per sign style (cached)
    const byIdx = new Map(); for (const s of signs){ (byIdx.get(s.idx) ?? byIdx.set(s.idx, []).get(s.idx)).push(s); }
    for (const [idx, list] of byIdx){ const [nm, zh] = NAMES[idx], key = idx; let tex = this.signTex.get(key); if (!tex){ tex = signTexture(nm, zh, ['#8c1f1c', '#e9e2d0', '#1c3f66', '#d9a21f', '#26523a'][idx % 5], ['#ffe9b0', '#8c1f1c', '#f4f1e6', '#5a1410', '#f3ecd2'][idx % 5]); this.signTex.set(key, tex); yield; }
      let sm = X.sign.get(key); if (!sm) X.sign.set(key, sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); const im = new THREE.InstancedMesh(X.plane, sm, list.length), M = new THREE.Matrix4();
      list.forEach((s, i) => { _q.setFromAxisAngle(_Y, s.ang); im.setMatrixAt(i, M.compose(_p.set(s.x, s.y, s.z), _q, _s.set(s.w, s.w, 1))); }); im.frustumCulled = false; im.userData.noDrape = true; fresh.push(im); }
    this.clear(); for (const m of fresh){ this.group.add(m); this.cur.push(m); }
    this.stats = { near: near.length, kinds: counts, signs: signs.length, tris: [bodies, roofs, glassM, glow, awn].reduce((a, m) => a + m.n, 0), ms: Math.round(performance.now() - t0), radius: R };
    console.log('[detail]', JSON.stringify(this.stats));
  }
  clear(){ for (const m of this.cur){ this.group.remove(m); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); } this.cur = []; }
  applyNight(){ if (this.glowMat) this.glowMat.opacity = this.kl.getState().night ? 0.95 : 0.0; }
  tick(){ const n = !!this.kl.getState().night; if (n !== this.nightOn){ this.nightOn = n; this.applyNight(); } }
}

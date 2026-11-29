// Building detail layer (pass A) from data/kl_buildings.json (OSM tags: building, height, levels, roof:shape, religion).
// Adds, per type: shophouse arcades + shutters + signboards (invented names, EN/MS/ZH), apartment balconies + AC units + laundry poles,
// rooftop water tanks / AC condensers / lift rooms, mosque domes + minarets, temple tiled roofs, pitched roofs on houses,
// lit shopfront strips + awnings at night. Distance LOD: only buildings within RADIUS of the player get detail; the set is
// rebuilt (merged geometry, ~8 draw calls) when the player moves REBUILD metres. Far buildings keep the explorer's merged meshes.
import * as THREE from 'three';
import { rng } from '../landmarks/facade.js';

const RADIUS = { low: 110, medium: 170, high: 280 }, REBUILD = 70;
const NAMES = [['Kedai Runcit Sin Hock', '新福杂货'], ['Restoran Mei Xiang', '美香餐室'], ['Kedai Emas Wah Seng', '华盛金行'], ['Kopitiam Ah Lim', '亚林咖啡店'], ['Farmasi Sihat', '健康药行'],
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
// merges {geo, color} pieces into one coloured BufferGeometry
class Merger {
  constructor(){ this.p = []; this.c = []; this.n = 0; }
  add(geo, m, col){ const g = geo, pos = g.getAttribute('position'), v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(col[0], col[1], col[2]); } this.n += pos.count / 3; }
  mesh(mat){ if (!this.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.noDrape = true; m.castShadow = true; return m; }
}
const rgb = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 6), SPH = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), CONE = new THREE.ConeGeometry(1, 1, 4);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
const place = (px, py, pz, sx, sy, sz, ry = 0) => _m.compose(_p.set(px, py, pz), _q.setFromAxisAngle(_Y, ry), _s.set(sx, sy, sz)).clone();

// orient ring counter-clockwise in the (x, z) plane used by the scene
function orient(r){ let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return a < 0 ? r.slice().reverse() : r; }

export class BuildingDetail {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'BuildingDetail'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.center = [1e9, 1e9]; this.stats = {}; this.signTex = new Map(); this.cur = []; this.nightOn = false; }
  async load(){ try { this.data = (await (await fetch('./data/kl_buildings.json')).json()).b; } catch (e){ console.warn('[detail] no building data', e.message); this.data = []; }
    this.grid = new Map(); for (const b of this.data){ const k = Math.floor(b.x / 100) + ',' + Math.floor(b.z / 100); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(b); }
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
    if (!this.data?.length) return; if (!force && Math.hypot(px - this.center[0], pz - this.center[1]) < REBUILD) return; this.center = [px, pz];
    const t0 = performance.now(), q = this.g.state.s.settings.quality, R = RADIUS[q] ?? 250; const near = [];
    for (let dx = -Math.ceil(R / 100); dx <= Math.ceil(R / 100); dx++) for (let dz = -Math.ceil(R / 100); dz <= Math.ceil(R / 100); dz++) for (const b of this.grid.get((Math.floor(px / 100) + dx) + ',' + (Math.floor(pz / 100) + dz)) ?? []) if (Math.hypot(b.x - px, b.z - pz) < R) near.push(b);
    this.clear(); const gnd = this.kl.groundAt, bodies = new Merger(), roofs = new Merger(), glassM = new Merger(), glow = new Merger(), signs = [], awn = new Merger(); let counts = {};
    for (const b of near){
      const k = this.kind(b); if (k === 'part' || k === 'minor') continue; counts[k] = (counts[k] || 0) + 1;
      const ring = orient(b.o), h = this.height(b), R_ = rng(b.id), y0 = gnd(b.x, b.z), n = ring.length - 1;
      if (b.a < 25 || n < 3 || n > 40) continue;
      // longest edge faces the street in most blocks: use the edge closest to a road as the "front"
      let front = 0, fl = 0; for (let i = 0; i < n; i++){ const L = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]); if (L > fl){ fl = L; front = i; } }
      const nearRoad = this.g.graph.nodes[this.g.graph.nearest(b.x, b.z, 80)]; if (nearRoad){ let bd = 1e9; for (let i = 0; i < n; i++){ const mx = (ring[i][0] + ring[i + 1][0]) / 2, mz = (ring[i][1] + ring[i + 1][1]) / 2, d = Math.hypot(mx - nearRoad.x, mz - nearRoad.z), L = Math.hypot(ring[i + 1][0] - ring[i][0], ring[i + 1][1] - ring[i][1]); if (L > 4 && d < bd){ bd = d; front = i; } } }
      const roofTop = y0 + h;
      for (let i = 0; i < n; i++){
        const [ax, az] = ring[i], [bx, bz] = ring[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 3) continue; const ang = Math.atan2(-(bz - az), bx - ax), nxo = (bz - az) / L, nzo = -(ax - bx) / L;   // outward normal (ring is CCW)
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, isFront = i === front;
        if ((k === 'shophouse') && isFront && L >= 5){
          const fl = Math.max(1, Math.round(h / 3.2)), col = PASTEL[Math.floor(hash(b.id) * PASTEL.length)];
          // five-foot way: columns along the front + a soffit slab over the footpath, then painted upper storeys
          const arc = 1.5, cols = Math.max(2, Math.floor(L / 3.2)), ox = nxo * arc, oz = nzo * arc;
          for (let c = 0; c <= cols; c++){ const t = c / cols, cx = ax + (bx - ax) * t + ox, cz = az + (bz - az) * t + oz; bodies.add(CYL, place(cx, y0 + 1.6, cz, 0.16, 3.2, 0.16), rgb(0xe7dfd0)); }
          bodies.add(BOX, place(mx + ox / 2, y0 + 3.3, mz + oz / 2, L, 0.25, arc + 0.2, -ang), rgb(0xd9d2c3));
          // ground-floor shopfront: dark recess + lit window strip (glow turns on at night)
          glassM.add(BOX, place(mx + nxo * 0.05, y0 + 1.5, mz + nzo * 0.05, L * 0.92, 2.2, 0.1, -ang), rgb(0x2a323a));
          glow.add(BOX, place(mx + nxo * 0.12, y0 + 1.5, mz + nzo * 0.12, L * 0.82, 1.7, 0.04, -ang), rgb(0xffd28a));
          // upper storeys: shutters + painted band, balcony rail
          for (let f = 1; f < fl; f++){ const wy = y0 + f * 3.2 + 1.6, cnt = Math.max(1, Math.floor(L / 2.6)); for (let w = 0; w < cnt; w++){ const t = (w + 0.5) / cnt, wx = ax + (bx - ax) * t + nxo * 0.12, wz = az + (bz - az) * t + nzo * 0.12; bodies.add(BOX, place(wx, wy, wz, 0.95, 1.5, 0.12, -ang), rgb(R_() < 0.5 ? 0x5a7a52 : 0x8a5a3a)); if (Math.hypot(b.x - this.center[0], b.z - this.center[1]) < 70) glassM.add(BOX, place(wx + nxo * 0.04, wy, wz + nzo * 0.04, 0.6, 1.1, 0.08, -ang), rgb(0x1c2630)); } bodies.add(BOX, place(mx + nxo * 0.2, y0 + f * 3.2 + 0.3, mz + nzo * 0.2, L, 0.08, 0.3, -ang), rgb(0xcfc7b6)); }
          bodies.add(BOX, place(mx + nxo * 0.06, y0 + h * 0.5, mz + nzo * 0.06, L, h, 0.12, -ang), rgb(col));
          // signboard above the five-foot way
          if (L > 6) signs.push({ x: mx + nxo * 0.4, y: y0 + 3.95, z: mz + nzo * 0.4, ang: -ang, w: Math.min(L * 0.8, 5.2), idx: Math.floor(hash(b.id * 7) * NAMES.length) });
          awn.add(BOX, place(mx + nxo * 1.0, y0 + 2.7, mz + nzo * 1.0, L * 0.6, 0.06, 0.9, -ang), rgb(PASTEL[Math.floor(hash(b.id * 3) * PASTEL.length)]));
        } else if (k === 'apartments' && L >= 8 && h > 12){
          const fl = Math.min(40, Math.round(h / 3.2)), cnt = Math.max(2, Math.floor(L / 4.5));
          for (let f = 2; f < fl; f += 2){ for (let w = 0; w < cnt; w++){ const t = (w + 0.5) / cnt, bxp = ax + (bx - ax) * t + nxo * 0.7, bzp = az + (bz - az) * t + nzo * 0.7, by = y0 + f * 3.2 + 0.5;
            if (R_() < 0.7) bodies.add(BOX, place(bxp, by, bzp, 2.4, 0.9, 1.3, -ang), rgb(0xcac4b6));                       // balcony slab + rail
            if (R_() < 0.35) bodies.add(BOX, place(bxp + (R_() - 0.5) * 1.2, by + 0.9, bzp + nzo * 0.35, 0.7, 0.55, 0.45, -ang), rgb(0xe8e8e8)); } }              // AC condenser
          if (R_() < 0.4 && fl > 4){ const f = 2 + Math.floor(R_() * (fl - 3)), by = y0 + f * 3.2 + 1.7, t = R_(); bodies.add(CYL, place(ax + (bx - ax) * t + nxo * 1.6, by, az + (bz - az) * t + nzo * 1.6, 0.03, 4.6, 0.03), rgb(0x666666)); }  // laundry pole
        } else if (k === 'mall' && isFront){ glow.add(BOX, place(mx + nxo * 0.2, y0 + Math.min(h, 14) * 0.6, mz + nzo * 0.2, L * 0.7, Math.min(h, 14) * 0.5, 0.2, -ang), rgb(0x6fb4ff)); }   // feature screen
      }
      // ---- roofs and rooftop equipment
      const rt = roofTop;
      if (k === 'shophouse' || k === 'house' || k === 'other'){
        const pitched = k === 'house' || b.rf === 'gabled' || b.rf === 'hipped' || (k === 'shophouse' && R_() < 0.55), minx = Math.min(...ring.map(p => p[0])), maxx = Math.max(...ring.map(p => p[0])), minz = Math.min(...ring.map(p => p[1])), maxz = Math.max(...ring.map(p => p[1]));
        if (pitched && b.a < 900){ const w = maxx - minx, d = maxz - minz, rh = Math.min(w, d) * 0.32 + 0.6, cx = (minx + maxx) / 2, cz = (minz + maxz) / 2; roofs.add(CONE, place(cx, rt + rh / 2, cz, Math.max(w, 2) * 0.74, rh, Math.max(d, 2) * 0.74, Math.PI / 4), rgb(k === 'house' ? 0xa4452f : 0x8c4a38)); }
      }
      if (k !== 'house' && h > 8 && b.a > 150){
        const minx = Math.min(...ring.map(p => p[0])), maxx = Math.max(...ring.map(p => p[0])), minz = Math.min(...ring.map(p => p[1])), maxz = Math.max(...ring.map(p => p[1])), cx = (minx + maxx) / 2, cz = (minz + maxz) / 2;
        if (b.a > 300 && R_() < 0.6){ roofs.add(BOX, place(cx - (maxx - minx) * 0.2, rt + 1.3, cz, 3, 2.6, 3), rgb(0xb8b4aa)); }                                     // lift motor room
        if (R_() < 0.55){ const tx = cx + (maxx - minx) * 0.2, tz = cz + (maxz - minz) * 0.15; roofs.add(CYL, place(tx, rt + 1.1, tz, 1.4, 2.2, 1.4), rgb(0x2f6fb0)); for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) roofs.add(BOX, place(tx + lx, rt + 0.3, tz + lz, 0.15, 0.6, 0.15), rgb(0x666666)); }   // water tank on legs
        for (let a = 0; a < Math.min(5, Math.floor(b.a / 600) + 1); a++) roofs.add(BOX, place(cx + (R_() - 0.5) * (maxx - minx) * 0.6, rt + 0.5, cz + (R_() - 0.5) * (maxz - minz) * 0.6, 1.6, 1.0, 1.2), rgb(0xd8d8d4));       // AC condensers
        if (k === 'apartments' && h > 40 && R_() < 0.5) roofs.add(BOX, place(cx, rt + 0.2, cz, (maxx - minx) * 0.3, 0.35, (maxz - minz) * 0.25), rgb(0x5aa9d6));                     // rooftop pool
      }
      if (k === 'mosque' || (b.rf === 'dome') || b.rf === 'onion'){
        const minx = Math.min(...ring.map(p => p[0])), maxx = Math.max(...ring.map(p => p[0])), minz = Math.min(...ring.map(p => p[1])), maxz = Math.max(...ring.map(p => p[1])), cx = (minx + maxx) / 2, cz = (minz + maxz) / 2, r = Math.max(2.5, Math.min(maxx - minx, maxz - minz) * 0.32);
        roofs.add(SPH, place(cx, rt, cz, r, r * 0.95, r), rgb(k === 'mosque' ? 0x2f8f6a : 0xcdb26a)); roofs.add(CYL, place(cx, rt + r * 1.0, cz, 0.12, r * 0.7, 0.12), rgb(0xe8cf6a));
        if (k === 'mosque'){ const mh = Math.max(h + 8, 18), mxp = maxx - 1.5, mzp = maxz - 1.5; roofs.add(CYL, place(mxp, y0 + mh / 2, mzp, 0.9, mh, 0.9), rgb(0xf1ede2)); roofs.add(SPH, place(mxp, y0 + mh, mzp, 1.15, 1.2, 1.15), rgb(0x2f8f6a)); roofs.add(CYL, place(mxp, y0 + mh + 1.1, mzp, 0.06, 1.6, 0.06), rgb(0xe8cf6a)); }
      }
      if (k === 'temple'){ const minx = Math.min(...ring.map(p => p[0])), maxx = Math.max(...ring.map(p => p[0])), minz = Math.min(...ring.map(p => p[1])), maxz = Math.max(...ring.map(p => p[1])), w = maxx - minx, d = maxz - minz; roofs.add(CONE, place((minx + maxx) / 2, rt + 1.5, (minz + maxz) / 2, w * 0.78, 3.2, d * 0.78, Math.PI / 4), rgb(0xb8392b)); roofs.add(BOX, place((minx + maxx) / 2, rt + 0.2, (minz + maxz) / 2, w + 1.2, 0.4, d + 1.2), rgb(0xd6a73c)); }
      if (k === 'church'){ const cx = b.x, cz = b.z; roofs.add(CONE, place(cx, rt + 4, cz, 1.8, 8, 1.8, Math.PI / 4), rgb(0x8d8a84)); }
    }
    const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...extra });
    const add = (mesh, name) => { if (mesh){ mesh.name = name; this.group.add(mesh); this.cur.push(mesh); } };
    add(bodies.mesh(mat()), 'facade'); add(roofs.mesh(mat()), 'roofs'); add(awn.mesh(mat()), 'awnings');
    add(glassM.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.5 })), 'glass');
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.0 }); const gm = glow.mesh(this.glowMat); if (gm){ gm.castShadow = false; add(gm, 'shopglow'); }
    this.applyNight();
    // signboards: instanced planes, one texture per sign style (cached)
    const byIdx = new Map(); for (const s of signs){ (byIdx.get(s.idx) ?? byIdx.set(s.idx, []).get(s.idx)).push(s); }
    for (const [idx, list] of byIdx){ const [nm, zh] = NAMES[idx], key = idx; let tex = this.signTex.get(key); if (!tex){ tex = signTexture(nm, zh, ['#7a1e1e', '#1d4a2f', '#1b2f5a', '#5a3b12'][idx % 4], '#fff2c8'); this.signTex.set(key, tex); }
      const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.32), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), list.length), M = new THREE.Matrix4();
      list.forEach((s, i) => { _q.setFromAxisAngle(_Y, s.ang); im.setMatrixAt(i, M.compose(_p.set(s.x, s.y, s.z), _q, _s.set(s.w, s.w, 1))); }); im.frustumCulled = false; im.userData.noDrape = true; this.group.add(im); this.cur.push(im); }
    this.stats = { near: near.length, kinds: counts, signs: signs.length, tris: [bodies, roofs, glassM, glow, awn].reduce((a, m) => a + m.n, 0), ms: Math.round(performance.now() - t0), radius: R };
    console.log('[detail]', JSON.stringify(this.stats));
  }
  clear(){ for (const m of this.cur){ this.group.remove(m); m.geometry?.dispose(); if (m.material?.map === undefined) m.material?.dispose?.(); else m.material?.dispose?.(); } this.cur = []; }
  applyNight(){ if (this.glowMat) this.glowMat.opacity = this.kl.getState().night ? 0.95 : 0.0; }
  tick(){ const n = !!this.kl.getState().night; if (n !== this.nightOn){ this.nightOn = n; this.applyNight(); } }
}

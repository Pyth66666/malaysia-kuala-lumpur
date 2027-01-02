// Street layer (pass C): traffic lights at real highway=traffic_signals nodes with phases AI cars obey,
// zebra crossings (highway=crossing), bus stops, street-name signs. Everything is instanced: 6 draw calls total.
import { ANIME } from '../render/anime.js';
import { BOXES } from '../render/streets.js';
import * as THREE from 'three';
import { mergeGeometries as merge } from 'three/addons/utils/BufferGeometryUtils.js';
import { faceUp, Grow } from '../render/util.js';
import { InstCull } from './chunks.js';

const GREEN = 12, AMBER = 2.5, ALLRED = 1.5, CYCLE = 2 * (GREEN + AMBER + ALLRED);     // two axes share one cycle
// phase of axis a (0/1) at time t for a junction with offset off: 'g' | 'y' | 'r'
export function phaseAt(axis, t, off = 0){
  let u = ((t + off) % CYCLE + CYCLE) % CYCLE; if (axis === 1) u = (u + CYCLE / 2) % CYCLE;
  if (u < GREEN) return 'g'; if (u < GREEN + AMBER) return 'y'; return 'r';
}
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

export class Street {
  constructor(game){
    this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'StreetLayer'; this.group.userData.noDrape = true; this.kl.scene.add(this.group);
    this.heads = []; this.grid = new Map(); this.lastLamp = ''; this.signSet = new Map(); this.signCenter = [1e9, 1e9]; this.stats = {};
  }
  roadAt(x, z){                                   // nearest drive-graph node + the direction/width of a road leaving it
    const G = this.g.graph, i = G.nearest(x, z, 60); if (i < 0) return null; const n = G.nodes[i], e = G.adj[i][0]; if (!e) return null;
    const m = G.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, L = Math.hypot(dx, dz) || 1; return { n, i, dx: dx / L, dz: dz / L, w: e.w.w || 8, name: e.w.n };
  }
  build(){
    const places = this.g.places, G = this.g.graph, gnd = this.kl.groundAt;
    const sig = places.filter(p => p.k === 'signal'), cross = places.filter(p => p.k === 'crossing'), bus = places.filter(p => p.k === 'busstop');
    // ---------- traffic lights: one pole+head per approach, grouped into two axes
    // f: the way the traffic goes that a head is for. It stands on the left, at the stop line, or the nearest spot that is not a carriageway.
    const heads = [], paint = new Grow(), into = new Map(), sigN = []; for (const p of sig){ const gi = G.nearest(p.x, p.z, 40); if (gi >= 0 && !into.has(gi)){ into.set(gi, []); sigN.push([gi, p]); } }
    G.adj.forEach((l, i) => { for (const e of l) into.get(e.to)?.push([i, e.w]); });
    const near = new Map(), taken = (x, z, fx, fz) => { const k = Math.floor(x / 14) + ',' + Math.floor(z / 14); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of near.get((Math.floor(x / 14) + a) + ',' + (Math.floor(z / 14) + b)) ?? []) if (o[2] * fx + o[3] * fz > .7 && Math.hypot(o[0] - x, o[1] - z) < 13) return true; (near.get(k) ?? near.set(k, []).get(k)).push([x, z, fx, fz]); return false; };
    // the crossing on this arm of the junction: the traffic stops before it
    const X2 = this.g.streets?.cross.filter(c => c.k) ?? [], zebras = (n, d, W) => X2.filter(c => Math.abs(c.ax - n.x) < 60 && Math.abs(c.az - n.z) < 60).map(c => { const x = (c.ax + c.bx) / 2 - n.x, z = (c.az + c.bz) / 2 - n.z; return [-(x * d.dx + z * d.dz), Math.abs(z * d.dx - x * d.dz), Math.abs((c.bx - c.ax) * d.dx + (c.bz - c.az) * d.dz) / c.len, c.len]; }).filter(([u, v, k, L]) => u > -2 && u < 26 && v < L / 2 + 2 && k < .5).map(([u]) => u + 2.9);
    for (const [gi, p] of sigN){
      const n = G.nodes[gi], dirs = [], off = hash(p.id) * CYCLE, cross = G.adj[gi].length + into.get(gi).length > 4 || into.get(gi).length > 2;
      for (const [i, w] of into.get(gi)){ const m = G.nodes[i], dx = n.x - m.x, dz = n.z - m.z, L = Math.hypot(dx, dz) || 1, a = Math.atan2(dz, dx); if (L > .5 && !dirs.some(d => Math.abs(Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a))) < .5)) dirs.push({ a, dx: dx / L, dz: dz / L, L, w }); }
      for (const d of dirs){
        const axis = Math.abs(Math.cos(d.a)) > Math.abs(Math.sin(d.a)) ? 0 : 1, W = d.w.w || 8, back = Math.max(cross ? 7 + W * .15 : 1.5, ...zebras(n, d, W)), y0 = n.y || 0, X = n.x - d.dx * back, Z = n.z - d.dz * back, h = { x: 0, z: 0, y: 0, fx: d.dx, fz: d.dz, axis, off, jx: n.x, jz: n.z, pole: false, back }; heads.push(h);
        if (taken(X, Z, d.dx, d.dz)) continue;
        for (const [q, e] of [[1, .8], [1, 1.8], [1, 3], [-1, .8], [-1, 1.8]]){ if (q < 0 && !d.w.o) break; const x = X + d.dz * q * (W / 2 + e), z = Z - d.dx * q * (W / 2 + e); if (this.kl.onRoad(x, z, y0)) continue; Object.assign(h, { x, z, y: gnd(x, z) + y0, pole: true, side: q }); break; }
        // the stop line, and an arrow in every lane
        if (y0 > .6 || W < 5 || d.L < 4 && !cross) continue; const lanes = Math.max(1, Math.round((W - 1) / 3.5)), lw = (W - 1) / lanes, one = !!d.w.o, right = [-d.dz, d.dx], at = (u, v) => { const x = X + d.dx * u + right[0] * v, z = Z + d.dz * u + right[1] * v; return [x, gnd(x, z) + .137, z]; }, v0 = -W / 2 + .5, v1 = one ? W / 2 - .5 : -.2;
        for (let v = v0; v < v1 - .1; v += 2){ const e = Math.min(v1, v + 2); paint.quad(at(-.4, v), at(-.4, e), at(0, e), at(0, v)); }
        const all = one ? lanes : Math.floor(lanes / 2); if (!cross && lanes < 2 || d.L < 13) continue;
        for (let k = 0; k < all; k++){ const c = -W / 2 + .5 + lw * (k + .5), turn = all > 1 ? (k === 0 ? -1 : k === all - 1 && all > 2 ? 1 : 0) : 0, u = -11, tri = (a, b, e) => paint.tri(a, b, e);
          if (!turn){ paint.quad(at(u, c - .09), at(u, c + .09), at(u + 2.6, c + .09), at(u + 2.6, c - .09)); tri(at(u + 2.6, c - .42), at(u + 2.6, c + .42), at(u + 4.2, c)); }
          else { const t = turn; paint.quad(at(u, c - .09), at(u, c + .09), at(u + 2.2, c + .09), at(u + 2.2, c - .09)); paint.quad(at(u + 2.2, c - .09 * t), at(u + 2.0, c + .09 * t), at(u + 2.6, c + .5 * t), at(u + 3.0, c + .5 * t)); tri(at(u + 1.9, c + .5 * t), at(u + 3.7, c + .5 * t), at(u + 2.8, c + 1.15 * t)); } }
      }
    }
    // at a red motorcycle box the cars wait behind it and the motorcycles in it
    if (ANIME && X2.some(c => c.own)) for (const h of heads) for (const [ox, oz, rx, rz] of BOXES) if (Math.hypot(h.jx - ox, h.jz - oz) < 16 && h.fx * rz - h.fz * rx > .9){ const u = (h.jx - ox) * h.fx + (h.jz - oz) * h.fz; h.carBack = u + 8.5; h.bikeBack = u + 3.7; }
    this.heads = heads; this.nSignals = sig.length; const drawn = heads.filter(h => h.pole), nd = Math.max(1, drawn.length);
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(paint.done(), 3)); const m = new THREE.Mesh(faceUp(g), new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: .8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.name = 'Stop lines'; m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); }
    // a galvanised pole with an arm over the lanes; two sets of lamps with a black board behind and a hood over each lamp
    const steel = new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: .5, metalness: .55 }), black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .6 }), ARM = 3.9, UP = 1.75, two = g => merge(g.map(x => x.clone()).concat(g.map(x => x.clone().translate(ARM, UP, 0))));
    const pole = new THREE.InstancedMesh(merge([new THREE.CylinderGeometry(.075, .11, 6.3, 10).translate(0, 3.15, 0), new THREE.CylinderGeometry(.05, .07, ARM + .3, 8).rotateZ(Math.PI / 2).translate(ARM / 2, 6.05, 0), new THREE.CylinderGeometry(.19, .19, .12, 10).translate(0, .1, 0)]), steel, nd);
    const hoods = [4.62, 4.3, 3.98].map(y => new THREE.CylinderGeometry(.135, .135, .2, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, y, .33)), dark = [4.62, 4.3, 3.98].map(y => new THREE.CircleGeometry(.11, 12).translate(0, y, .235));
    const box = new THREE.InstancedMesh(two([new THREE.BoxGeometry(.32, 1.0, .2).translate(0, 4.3, .13), new THREE.BoxGeometry(.62, 1.3, .03).translate(0, 4.3, .06), ...hoods, ...dark]), black, nd); black.side = THREE.DoubleSide;
    const lampGeo = two([new THREE.CircleGeometry(.105, 14)]), mkL = c => new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6) }), Math.max(1, heads.length)); pole.castShadow = box.castShadow = true;
    this.lamps = { r: mkL(0xff2a1a), y: mkL(0xffb21a), g: mkL(0x2aff6a) }; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    this.lampM = heads.map(h => { Q.setFromAxisAngle(Y, Math.atan2(-h.fx, -h.fz)); const base = new THREE.Matrix4().compose(P.set(h.x, h.y, h.z), Q, S); return base; });
    let at = 0; heads.forEach((h, i) => { if (h.pole){ pole.setMatrixAt(at, this.lampM[i]); box.setMatrixAt(at++, this.lampM[i]); } });
    pole.count = box.count = at; pole.frustumCulled = box.frustumCulled = false;
    this.group.add(pole, box, this.lamps.r, this.lamps.y, this.lamps.g); for (const l of Object.values(this.lamps)) l.frustumCulled = false;
    // spatial grid for stop queries
    for (const h of heads){ const k = Math.floor(h.jx / 40) + ',' + Math.floor(h.jz / 40); (this.grid.get(k) ?? this.grid.set(k, []).get(k)).push(h); }
    this.updateLamps(0, true);

    // ---------- zebra crossings: stripes run along the road, side by side across it
    const stripes = []; let nc = 0;
    if (this.g.streets) for (const c of X2){ nc++; if (c.own) continue; const ux = (c.bx - c.ax) / c.len, uz = (c.bz - c.az) / c.len, a = Math.atan2(-uz, ux); for (let s = 1.75; s < c.len - 1.7; s += 1.05){ const x = c.ax + ux * s, z = c.az + uz * s; if (this.g.streets.on(x, z, 'green') || this.g.streets.on(x, z)) continue; stripes.push([x, z, gnd(x, z) + this.g.streets.up(x, z) + .135, a]); } }
    else for (const p of cross){
      if (p.tags.crossing === 'unmarked' || p.tags.crossing === 'no') continue; const r = this.roadAt(p.x, p.z); if (!r || r.w > 22) continue;
      nc++; const wx = -r.dz, wz = r.dx, n = Math.max(3, Math.floor(r.w / 0.9));
      for (let k = 0; k < n; k++){ const s = (k - (n - 1) / 2) * (r.w / n) * 0.98; const x = p.x + wx * s, z = p.z + wz * s; stripes.push([x, z, gnd(x, z) + (r.n.y || 0) + 0.13, Math.atan2(r.dx, r.dz)]); }
    }
    this.far = [pole, box];
    const zeb = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 3.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: .8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), Math.max(1, stripes.length));
    stripes.forEach(([x, z, y, a], i) => { Q.setFromAxisAngle(Y, a); zeb.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S)); }); zeb.count = stripes.length; zeb.frustumCulled = false; this.group.add(zeb); this.far.push(zeb); this.far = this.far.map(m => new InstCull(m, 620)); this.nCross = nc;

    // ---------- bus stops: shelter roof + posts + a blue sign
    const bs = []; for (const p of bus){ const r = this.roadAt(p.x, p.z); if (!r) continue; const lx = r.dz, lz = -r.dx, off = r.w / 2 + 2.2; const x = p.x + (Math.hypot(p.x - r.n.x, p.z - r.n.z) < off ? lx * off : 0), z = p.z + (Math.hypot(p.x - r.n.x, p.z - r.n.z) < off ? lz * off : 0); bs.push([x, z, gnd(x, z) + (r.n.y || 0), Math.atan2(r.dx, r.dz)]); }
    const shelter = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.12, 1.4).translate(0, 2.5, 0), new THREE.MeshStandardMaterial({ color: 0x2a6fdb, roughness: 0.5 }), Math.max(1, bs.length));
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 2.5, 0.08).translate(1.5, 1.25, 0.6), new THREE.MeshStandardMaterial({ color: 0x555a60 }), Math.max(1, bs.length));
    const sign = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.05).translate(-2.0, 2.9, 0), new THREE.MeshBasicMaterial({ color: 0x1f5fd8 }), Math.max(1, bs.length));
    const bench = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.08, 0.4).translate(0, 0.5, 0.55), new THREE.MeshStandardMaterial({ color: 0x7a5a3a }), Math.max(1, bs.length));
    bs.forEach(([x, z, y, a], i) => { Q.setFromAxisAngle(Y, a); M.compose(P.set(x, y, z), Q, S); for (const m of [shelter, posts, sign, bench]) m.setMatrixAt(i, M); });
    for (const m of [shelter, posts, sign, bench]){ m.count = bs.length; m.frustumCulled = false; this.group.add(m); } this.nBus = bs.length; this.stops = bs; this.shelter = [shelter, posts, sign, bench];
    this.stats = { signals: this.nSignals, heads: heads.length, crossings: nc, stripes: stripes.length, busStops: bs.length };
    console.log('[street]', this.stats); return this.stats;
  }
  // ---- phases: which lamp shows on each head
  state(h, t){ return phaseAt(h.axis, t, h.off); }
  updateLamps(t, force){
    if (!this.heads.length) return; const key = this.heads.length + ':' + Math.floor(t * 2); if (!force && key === this.lastKey) return; this.lastKey = key;
    const cnt = { r: 0, y: 0, g: 0 }, M = new THREE.Matrix4(), T = new THREE.Matrix4();
    const place = { r: 4.62, y: 4.3, g: 3.98 };
    this.heads.forEach((h, i) => { if (!h.pole) return; const s = phaseAt(h.axis, t, h.off), L = this.lamps[s]; T.makeTranslation(0, place[s], .24); M.multiplyMatrices(this.lampM[i], T); L.setMatrixAt(cnt[s]++, M); });
    for (const k of ['r', 'y', 'g']){ this.lamps[k].count = cnt[k]; this.lamps[k].instanceMatrix.needsUpdate = true; }
  }
  // true if a vehicle at (x,z) travelling in direction (dx,dz) faces a red/amber light within `reach` metres ahead
  mustStop(x, z, dx, dz, t, reach = 45, bike = false){      // metres to the junction with a red light, or 0
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const h of this.grid.get((gx + i) + ',' + (gz + j)) ?? []){
      if (dx * h.fx + dz * h.fz < 0.8) continue;                                  // only the head that faces this direction of travel
      const ax = h.jx - x, az = h.jz - z, ahead = ax * dx + az * dz, lat = Math.abs(-ax * dz + az * dx);
      const back = (bike ? h.bikeBack : h.carBack) ?? h.back; if (ahead > back - 2 && ahead < reach && lat < 9){ const s = phaseAt(h.axis, t, h.off); if (s === 'r' || (s === 'y' && ahead > 9 + back)) return Math.max(.1, ahead - back + 8.4); }
    }
    return 0;
  }
  // ---------- street-name signs near the player (rebuilt when the player has moved 90 m)
  updateSigns(x, z){
    if (Math.hypot(x - this.signCenter[0], z - this.signCenter[1]) < 90) return; this.signCenter = [x, z];
    for (const [, s] of this.signSet){ this.group.remove(s.grp); s.grp.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); } this.signSet.clear();
    const G = this.g.graph, seen = new Set(), cands = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (const i of G.cell.get((Math.floor(x / 100) + dx) + ',' + (Math.floor(z / 100) + dz)) ?? []){
      const adj = G.adj[i]; if (adj.length < 3) continue; const names = [...new Set(adj.map(e => e.w.n).filter(Boolean))]; if (names.length < 2) continue;
      const n = G.nodes[i], d = Math.hypot(n.x - x, n.z - z); if (d < 220) cands.push({ n, d, names });
    }
    cands.sort((a, b) => a.d - b.d); let used = 0;
    for (const c of cands){ if (used >= 24) break; const key = c.names.join('|'); if (seen.has(key)) continue; seen.add(key); used++;
      const e = G.adj[G.map.get(Math.round(c.n.x * 2) + ',' + Math.round(c.n.z * 2))]?.[0]; const w = e?.w.w || 8; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g2 = cv.getContext('2d');
      g2.fillStyle = '#0d6b3a'; g2.fillRect(0, 0, 512, 128); g2.strokeStyle = '#fff'; g2.lineWidth = 6; g2.strokeRect(5, 5, 502, 118); g2.fillStyle = '#fff'; g2.textAlign = 'center'; g2.font = 'bold 34px system-ui';
      c.names.slice(0, 2).forEach((nm, k) => g2.fillText(nm.length > 24 ? nm.slice(0, 23) + '…' : nm, 256, 55 + k * 44));
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
      const sx = c.n.x + w / 2 + 1.5, sz = c.n.z + w / 2 + 1.5, y = this.kl.groundAt(sx, sz) + (c.n.y || 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 6).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: 0x777b80 })); mesh.position.set(0, 3.1, 0); const grp = new THREE.Group(); grp.add(post, mesh); grp.position.set(sx, y, sz); grp.rotation.y = Math.atan2(x - sx, z - sz);
      grp.userData.noDrape = true; this.group.add(grp); this.signSet.set(key, { mesh: grp.children[1], grp });
    }
  }
  update(t, px, pz){ for (const c of this.far ?? []) c.update(px, pz); this.updateLamps(t); this.updateSigns(px, pz); }
}

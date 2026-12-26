// Ground layer (roads + land): detailed procedural textures with world-space colour variation (no visible tiling),
// pavements + kerbs along every ground road (cut away at junctions and where another street runs, sharing narrow medians), edge lines, street trees.
// All geometry is merged: 3 road meshes + 1 instanced tree mesh. Authored from kl_roads.json; heights = groundAt + way height.
import * as THREE from 'three';
import { pavingMaterial } from '../render/ground.js';
import { faceUp, finish, flatNormals, Grow } from '../render/util.js';

const SW = { motorway: 0, trunk: 3, primary: 3.2, secondary: 3, tertiary: 2.6, residential: 2.1, unclassified: 2.0, living_street: 2.2, trunk_link: 0, primary_link: 0, secondary_link: 0, tertiary_link: 0, motorway_link: 0 };
const KEY = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);

export class GroundLayer {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'GroundLayer'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.stats = {}; }
  dispose(){ for (const m of [...this.group.children]){ this.group.remove(m); m.geometry?.dispose(); m.material?.dispose?.(); } }
  build(){ return finish(this.steps()); }
  *steps(){
    const t0 = performance.now(), kl = this.kl, gnd = kl.groundAt, low = (this.g.quality === 'low');
    // ---------- road furniture from the road data
    const ways = this.g.roadsForMap.filter(w => !w.t && SW[w.h] !== undefined && (w.w || 6) >= 5 && (w.p.length >= 4) && Math.max(...(w.y ?? [0])) < 0.6 && w.h !== 'service');
    // junctions: vertices shared by 3+ distinct neighbours, over ALL drivable ways (so service roads cut pavements too)
    const nb = new Map(), jr = new Map();
    for (const w of this.g.roadsForMap){ if (w.t || SW[w.h] === undefined && w.h !== 'service') continue; const p = w.p, n = p.length / 2;
      for (let i = 0; i < n; i++){ const k = KEY(p[2 * i], p[2 * i + 1]); let s = nb.get(k); if (!s){ s = { nei: new Set(), x: p[2 * i], z: p[2 * i + 1], r: 0 }; nb.set(k, s); } if (i > 0) s.nei.add(KEY(p[2 * i - 2], p[2 * i - 1])); if (i < n - 1) s.nei.add(KEY(p[2 * i + 2], p[2 * i + 3])); s.r = Math.max(s.r, (w.w || 6) / 2); } }
    const jgrid = new Map(); let nj = 0;
    for (const s of nb.values()){ if (s.nei.size < 3) continue; nj++; const r = Math.min(15, Math.max(4.5, s.r + 2.2)), k = Math.floor(s.x / 24) + ',' + Math.floor(s.z / 24); (jgrid.get(k) ?? jgrid.set(k, []).get(k)).push([s.x, s.z, r * r]); }
    const inJ = (x, z) => { const gx = Math.floor(x / 24), gz = Math.floor(z / 24); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of jgrid.get((gx + a) + ',' + (gz + b)) ?? []) if ((x - j[0]) ** 2 + (z - j[1]) ** 2 < j[2]) return true; return false; };

    // room between the edge of a street and the nearest other carriageway on that side (99 = plenty, 0 = inside one)
    const CG = 24, cg = new Map(); let id = 0;
    for (const w of this.g.roadsForMap){ id++; if (w.t || SW[w.h] === undefined && w.h !== 'service') continue; const p = w.p, h = (w.w || 6) / 2, R = h + 7, walk = !!SW[w.h] && (w.w || 6) >= 5 && w.h !== 'service';
      for (let i = 0; i + 3 < p.length; i += 2){ if (w.y && Math.max(w.y[i / 2], w.y[i / 2 + 1]) > .6) continue; const o = [id, p[i], p[i + 1], p[i + 2] - p[i], p[i + 3] - p[i + 1], h, walk];
        for (let a = Math.floor((Math.min(p[i], p[i + 2]) - R) / CG); a <= Math.floor((Math.max(p[i], p[i + 2]) + R) / CG); a++) for (let b = Math.floor((Math.min(p[i + 1], p[i + 3]) - R) / CG); b <= Math.floor((Math.max(p[i + 1], p[i + 3]) + R) / CG); b++){ const k = a * 65536 + b, l = cg.get(k); l ? l.push(o) : cg.set(k, [o]); } } }
    const room = (me, x, z, ox, oz) => { let c = 99; for (const [w, ax, az, dx, dz, h, walk] of cg.get(Math.floor(x / CG) * 65536 + Math.floor(z / CG)) ?? []){ if (w === me) continue; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), qx = ax + dx * t - x, qz = az + dz * t - z, d = Math.hypot(qx, qz), side = qx * ox + qz * oz;
      if (d < h - 1.5) return 0; if (side > d * .35) c = Math.min(c, (d - h) / (walk ? 2 : 1)); } return c; };      // two streets with pavements share the gap
    const wayId = new Map(this.g.roadsForMap.map((w, i) => [w, i + 1]));

    const sw = { p: new Grow() }, kb = { p: new Grow() }, ln = { p: new Grow() }, treeAt = [];
    const quad = (o, a, b, c, d) => o.p.quad(a, b, c, d);
    let sAcc, segs = 0, turn = 0; yield;
    for (const w of ways){
      if (++turn % 8 === 0) yield;
      const P = w.p, n = P.length / 2, half = (w.w || 6) / 2, Y = w.y ?? null, swd = SW[w.h] || 2, me = wayId.get(w);
      const nx = new Float32Array(n), nz = new Float32Array(n), segN = [];
      for (let i = 0; i < n - 1; i++){ const dx = P[2 * i + 2] - P[2 * i], dz = P[2 * i + 3] - P[2 * i + 1], L = Math.hypot(dx, dz) || 1; segN.push([-dz / L, dx / L]); }
      for (let i = 0; i < n; i++){ const a = segN[Math.max(0, i - 1)], b = segN[Math.min(n - 2, i)]; let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const c = Math.max(0.5, x * b[0] + z * b[1]); nx[i] = x / c; nz[i] = z / c; }
      sAcc = 0;
      for (let i = 0; i < n - 1; i++){
        const ax = P[2 * i], az = P[2 * i + 1], bx = P[2 * i + 2], bz = P[2 * i + 3], L = Math.hypot(bx - ax, bz - az); if (L < 0.5){ continue; }
        const ay = (Y ? Y[i] : 0), by = (Y ? Y[i + 1] : 0);
        const K = Math.max(1, Math.ceil(L / 2)), G = [], J = []; for (let k = 0; k <= K; k++){ const x = ax + (bx - ax) * k / K, z = az + (bz - az) * k / K; G.push(gnd(x, z)); J.push(inJ(x, z)); }
        const at = (t, side, off) => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t, mx = nx[i] + (nx[i + 1] - nx[i]) * t, mz = nz[i] + (nz[i + 1] - nz[i]) * t, y = gnd(x, z) + ay + (by - ay) * t; return [x + mx * off * side, y, z + mz * off * side]; };
        for (const side of [1, -1]){
          // width of the pavement at each sample, then long pieces wherever width and ground are even
          const ox = (nx[i] + nx[i + 1]) / 2 * side, oz = (nz[i] + nz[i + 1]) / 2 * side, W = J.map((j, k) => { if (j) return 0; const v = Math.min(swd, room(me, ax + (bx - ax) * k / K + ox * half, az + (bz - az) * k / K + oz * half, ox, oz)); return v < .45 ? 0 : v; });
          for (let a = 0; a < K; a++){ if (!W[a] || !W[a + 1]) continue; let b = a + 1;
            while (b < K && W[b + 1]){ const c = b + 1; let ok = true; for (let q = a + 1; q < c && ok; q++){ const f = (q - a) / (c - a); ok = Math.abs(W[a] + (W[c] - W[a]) * f - W[q]) < .1 && Math.abs(G[a] + (G[c] - G[a]) * f - G[q]) < .05; } if (!ok) break; b = c; }
            const t0 = a / K, t1 = b / K, w0 = W[a], w1 = W[b], first = !(a && W[a - 1]) && (J[a - 1] || a === 0 && i === 0), last = !(b < K && W[b + 1]) && (J[b + 1] || b === K && i === n - 2);
            const e0 = at(t0, side, half), e1 = at(t1, side, half), o0 = at(t0, side, half + w0), o1 = at(t1, side, half + w1);
            const r0 = [e0[0], e0[1] + 0.1, e0[2]], r1 = [e1[0], e1[1] + 0.1, e1[2]], T = 0.17, top = v => [v[0], v[1] + T, v[2]], low3 = v => [v[0], v[1] - .06, v[2]];
            const A = top(e0), B = top(e1), C = top(o1), D = top(o0); sw.p.quad(A, B, C, D);
            quad(kb, r0, r1, B, A);                    // kerb face, from the road up to the pavement
            // the back of the pavement ramps down into the ground (a straight drop where another street is close); open ends get a dropped kerb
            if (w0 === swd && w1 === swd) sw.p.quad(D, C, low3(at(t1, side, half + swd + .8)), low3(at(t0, side, half + swd + .8))); else quad(kb, D, C, low3(o1), low3(o0));
            for (const [t, p, q, on, k, w] of [[t0, A, D, first, -1, w0], [t1, B, C, last, 1, w1]]) if (on){ const s1 = t + k * .7 / L; sw.p.quad(p, q, low3(at(s1, side, half + w)), low3(at(s1, side, half))); }
            // edge line on the carriageway
            if ((w.w || 6) >= 8) quad(ln, ...[[t0, .35], [t1, .35], [t1, .5], [t0, .5]].map(([t, d]) => { const v = at(t, side, half - d); v[1] += .135; return v; }));
            // street trees every ~17 m along the pavement, on alternate sides
            if (!low && swd >= 2.4 && (w.w || 6) >= 6) for (let d = Math.ceil((sAcc + t0 * L) / 17) * 17; d < sAcc + t1 * L; d += 17){ const tt = (d - sAcc) / L; if ((((d / 17 | 0) & 1) ? 1 : -1) !== side || w0 + (w1 - w0) * (tt - t0) / (t1 - t0) < 2.2) continue; const q = at(tt, side, half + swd * 0.55), hsh = Math.abs(Math.sin(d * 12.9898 + i * 78.233)) * 43758.5453 % 1; if (hsh < 0.62) treeAt.push([q[0], q[1] + 0.17, q[2], hsh]); }
            a = b - 1;
          }
        }
        sAcc += L; segs++;
      }
    }
    const nTri = [sw, kb, ln].map(o => o.p.length / 9), geoOf = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o.p.done(), 3)); return g; };
    const paveGeo = faceUp(geoOf(sw)); kl.onPavement?.(paveGeo.attributes.position.array);      // the cat walks on it (kaiju/play.js)
    yield; const pav = new THREE.Mesh(paveGeo, pavingMaterial(0xf4efe6));
    yield; const kerb = new THREE.Mesh(flatNormals(geoOf(kb)), new THREE.MeshStandardMaterial({ color: 0x9d9a92, roughness: 0.95, side: THREE.DoubleSide }));
    const lines = new THREE.Mesh(faceUp(geoOf(ln)), new THREE.MeshStandardMaterial({ color: 0xeeeee6, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    for (const m of [pav, kerb, lines]){ m.receiveShadow = true; m.userData.noDrape = true; m.frustumCulled = false; m.userData.whole = true; m.visible = !this.g.lod; this.group.add(m); yield; }

    // ---------- street trees: rain trees mostly, short runs of royal palms
    const bh = kl.buildingHeightAt, ok = treeAt.filter(t => [[0, 0], [3.2, 0], [-3.2, 0], [0, 3.2], [0, -3.2]].every(([a, b]) => bh(t[0] + a, t[2] + b) < 2.2) && !inJ(t[0], t[2])).slice(0, low ? 1500 : 5000), nt = ok.length;
    kl.foliage?.setStreet(ok.filter(t => !(kl.noTrees || []).some(([a, b, r]) => Math.hypot(t[0] - a, t[2] - b) < r)).map(t => [t[0], t[1], t[2], Math.sin(t[0] * .011) * Math.cos(t[2] * .013) > .62 ? 'palm' : 'rain', .55 + t[3] * .75]));
    if (this.g.lod) yield* this.g.lod.addGround();
    this.stats = { waysWithPavement: ways.length, junctions: nj, pavementTris: nTri[0], kerbTris: nTri[1], lineTris: nTri[2], streetTrees: nt, ms: Math.round(performance.now() - t0) };
    console.log('[ground]', this.stats); return this.stats;
  }
}

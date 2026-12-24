// Ground layer (roads + land): detailed procedural textures with world-space colour variation (no visible tiling),
// pavements + kerbs along every ground road (cut away at junctions), edge lines + lane dashes, street trees.
// All geometry is merged: 3 road meshes + 1 instanced tree mesh. Authored from kl_roads.json; heights = groundAt + way height.
import * as THREE from 'three';
import { pavingMaterial } from '../render/ground.js';
import { faceUp } from '../render/util.js';

const SW = { motorway: 0, trunk: 3, primary: 3.2, secondary: 3, tertiary: 2.6, residential: 2.1, unclassified: 2.0, living_street: 2.2, trunk_link: 0, primary_link: 0, secondary_link: 0, tertiary_link: 0, motorway_link: 0 };
const KEY = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);

export class GroundLayer {
  constructor(game){ this.g = game; this.kl = game.kl; this.group = new THREE.Group(); this.group.name = 'GroundLayer'; this.group.userData.noDrape = true; this.kl.scene.add(this.group); this.stats = {}; }
  dispose(){ for (const m of [...this.group.children]){ this.group.remove(m); m.geometry?.dispose(); m.material?.dispose?.(); } }
  build(){
    const t0 = performance.now(), kl = this.kl, gnd = kl.groundAt, low = (this.g.state.s.settings.quality === 'low');
    // ---------- road furniture from the road data
    const ways = this.g.roadsForMap.filter(w => !w.t && SW[w.h] !== undefined && (w.w || 6) >= 5 && (w.p.length >= 4) && Math.max(...(w.y ?? [0])) < 0.6 && w.h !== 'service');
    // junctions: vertices shared by 3+ distinct neighbours, over ALL drivable ways (so service roads cut pavements too)
    const nb = new Map(), jr = new Map();
    for (const w of this.g.roadsForMap){ if (w.t || SW[w.h] === undefined && w.h !== 'service') continue; const p = w.p, n = p.length / 2;
      for (let i = 0; i < n; i++){ const k = KEY(p[2 * i], p[2 * i + 1]); let s = nb.get(k); if (!s){ s = { nei: new Set(), x: p[2 * i], z: p[2 * i + 1], r: 0 }; nb.set(k, s); } if (i > 0) s.nei.add(KEY(p[2 * i - 2], p[2 * i - 1])); if (i < n - 1) s.nei.add(KEY(p[2 * i + 2], p[2 * i + 3])); s.r = Math.max(s.r, (w.w || 6) / 2); } }
    const jgrid = new Map(); let nj = 0;
    for (const s of nb.values()){ if (s.nei.size < 3) continue; nj++; const r = Math.min(15, Math.max(4.5, s.r + 2.2)), k = Math.floor(s.x / 24) + ',' + Math.floor(s.z / 24); (jgrid.get(k) ?? jgrid.set(k, []).get(k)).push([s.x, s.z, r * r]); }
    const inJ = (x, z) => { const gx = Math.floor(x / 24), gz = Math.floor(z / 24); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of jgrid.get((gx + a) + ',' + (gz + b)) ?? []) if ((x - j[0]) ** 2 + (z - j[1]) ** 2 < j[2]) return true; return false; };

    const sw = { p: [], uv: [] }, kb = { p: [] }, ln = { p: [] }, treeAt = [];
    const quad = (o, a, b, c, d) => o.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    let sAcc, segs = 0;
    for (const w of ways){
      const P = w.p, n = P.length / 2, half = (w.w || 6) / 2, Y = w.y ?? null, swd = SW[w.h] || 2, big = w.h === 'primary' || w.h === 'secondary' || w.h === 'trunk' || w.h === 'tertiary';
      const nx = new Float32Array(n), nz = new Float32Array(n), segN = [];
      for (let i = 0; i < n - 1; i++){ const dx = P[2 * i + 2] - P[2 * i], dz = P[2 * i + 3] - P[2 * i + 1], L = Math.hypot(dx, dz) || 1; segN.push([-dz / L, dx / L]); }
      for (let i = 0; i < n; i++){ const a = segN[Math.max(0, i - 1)], b = segN[Math.min(n - 2, i)]; let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const c = Math.max(0.5, x * b[0] + z * b[1]); nx[i] = x / c; nz[i] = z / c; }
      sAcc = 0;
      for (let i = 0; i < n - 1; i++){
        const ax = P[2 * i], az = P[2 * i + 1], bx = P[2 * i + 2], bz = P[2 * i + 3], L = Math.hypot(bx - ax, bz - az); if (L < 0.5){ continue; }
        const ay = (Y ? Y[i] : 0), by = (Y ? Y[i + 1] : 0);
        // keep-intervals of this segment outside junction discs (sample every ~1.5 m)
        const K = Math.max(2, Math.ceil(L / 1.5)), keep = []; let st = -1;
        for (let k = 0; k <= K; k++){ const t = k / K, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ok = !inJ(x, z); if (ok && st < 0) st = t; if ((!ok || k === K) && st >= 0){ const en = ok ? t : (k - 1) / K; if (en - st > 0.5 / L){ const G = t => gnd(ax + (bx - ax) * t, az + (bz - az) * t), g0 = G(st), g1 = G(en), N = Math.ceil((en - st) * L / 6); let m = 1; for (let q = 1; q < N; q++) if (Math.abs(G(st + (en - st) * q / N) - g0 - (g1 - g0) * q / N) > .05){ m = N; break; } for (let q = 0; q < m; q++) keep.push([st + (en - st) * q / m, st + (en - st) * (q + 1) / m, q === 0, q === m - 1]); } st = -1; } }   // short pieces, so they follow the terrain
        const at = (t, side, off) => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t, mx = nx[i] + (nx[i + 1] - nx[i]) * t, mz = nz[i] + (nz[i + 1] - nz[i]) * t, y = gnd(x, z) + ay + (by - ay) * t; return [x + mx * off * side, y, z + mz * off * side]; };
        for (const [t0, t1, first, last] of keep){
          for (const side of [1, -1]){
            const e0 = at(t0, side, half), e1 = at(t1, side, half), o0 = at(t0, side, half + swd), o1 = at(t1, side, half + swd);
            const r0 = [e0[0], e0[1] + 0.1, e0[2]], r1 = [e1[0], e1[1] + 0.1, e1[2]], T = 0.17;
            const top = v => [v[0], v[1] + T, v[2]];
            // pavement top (uv: along road / across road in 3 m tiles)
            const u0 = (sAcc + t0 * L) / 3, u1 = (sAcc + t1 * L) / 3, vv = swd / 3; const A = top(e0), B = top(e1), C = top(o1), D = top(o0);
            sw.p.push(...A, ...B, ...C, ...A, ...C, ...D); const flip = side > 0 ? 1 : 0;
            sw.uv.push(u0, 0, u1, 0, u1, vv, u0, 0, u1, vv, u0, vv);
            // kerb face (road edge up to pavement) + a thin kerb-stone top strip
            quad(kb, r0, r1, B, A);
            // the back of the pavement ramps down into the ground; open ends at junctions get a dropped kerb
            const g0 = at(t0, side, half + swd + .8), g1 = at(t1, side, half + swd + .8), low3 = v => [v[0], v[1] - .06, v[2]], W = .8 / 3;
            sw.p.push(...D, ...C, ...low3(g1), ...D, ...low3(g1), ...low3(g0)); sw.uv.push(u0, vv, u1, vv, u1, vv + W, u0, vv, u1, vv + W, u0, vv + W);
            for (const [t, a, b, on, k] of [[t0, A, D, first, -1], [t1, B, C, last, 1]]) if (on){ const s1 = t + k * .7 / L, e = low3(at(s1, side, half)), o = low3(at(s1, side, half + swd)); sw.p.push(...a, ...b, ...o, ...a, ...o, ...e); sw.uv.push(u0, 0, u0, vv, u0 + .2, vv, u0, 0, u0 + .2, vv, u0 + .2, 0); }
            // edge line on the carriageway
            if ((w.w || 6) >= 8){ const l0 = at(t0, side, half - 0.35), l1 = at(t1, side, half - 0.35), m0 = at(t0, side, half - 0.5), m1 = at(t1, side, half - 0.5); const up = 0.135; quad(ln, [l0[0], l0[1] + up, l0[2]], [l1[0], l1[1] + up, l1[2]], [m1[0], m1[1] + up, m1[2]], [m0[0], m0[1] + up, m0[2]]); }
          }
          // lane dividers (3 m dashes every 9 m) on wide roads
          if (!low && (w.w || 6) >= 12 && big){
            for (let d = Math.ceil((sAcc + t0 * L) / 9) * 9; d < sAcc + t1 * L; d += 9){ const ta = (d - sAcc) / L, tb = Math.min(t1, (d + 3 - sAcc) / L); if (ta < t0 || tb <= ta) continue; for (const off of [-(half / 2), half / 2]){ const a0 = at(ta, 1, off - 0.07), a1 = at(tb, 1, off - 0.07), b0 = at(ta, 1, off + 0.07), b1 = at(tb, 1, off + 0.07); quad(ln, [a0[0], a0[1] + 0.135, a0[2]], [a1[0], a1[1] + 0.135, a1[2]], [b1[0], b1[1] + 0.135, b1[2]], [b0[0], b0[1] + 0.135, b0[2]]); } }
          }
          // street trees every ~17 m along the pavement
          if (!low && swd >= 2.4 && (w.w || 6) >= 6){ for (let d = Math.ceil((sAcc + t0 * L) / 17) * 17; d < sAcc + t1 * L; d += 17){ const tt = (d - sAcc) / L, side = ((d / 17 | 0) & 1) ? 1 : -1, q = at(tt, side, half + swd * 0.55); const hsh = Math.abs(Math.sin(d * 12.9898 + i * 78.233)) * 43758.5453 % 1; if (hsh < 0.62) treeAt.push([q[0], q[1] + 0.17, q[2], hsh]); } }
        }
        sAcc += L; segs++;
      }
    }
    const geoOf = (o, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
    const pav = new THREE.Mesh(faceUp(geoOf(sw, sw.uv)), pavingMaterial(0xf4efe6));
    const kerb = new THREE.Mesh(geoOf(kb), new THREE.MeshStandardMaterial({ color: 0x9d9a92, roughness: 0.95, side: THREE.DoubleSide }));
    const lines = new THREE.Mesh(faceUp(geoOf(ln)), new THREE.MeshStandardMaterial({ color: 0xeeeee6, roughness: 0.75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    for (const m of [pav, kerb, lines]){ m.receiveShadow = true; m.userData.noDrape = true; m.frustumCulled = false; this.group.add(m); }

    // ---------- street trees: rain trees mostly, short runs of royal palms
    const bh = kl.buildingHeightAt, ok = treeAt.filter(t => [[0, 0], [3.2, 0], [-3.2, 0], [0, 3.2], [0, -3.2]].every(([a, b]) => bh(t[0] + a, t[2] + b) < 2.2) && !inJ(t[0], t[2])).slice(0, low ? 1500 : 5000), nt = ok.length;
    kl.foliage?.setStreet(ok.map(t => [t[0], t[1], t[2], Math.sin(t[0] * .011) * Math.cos(t[2] * .013) > .62 ? 'palm' : 'rain', .55 + t[3] * .75]));
    if (this.g.lod) this.g.lod.addGround();
    this.stats = { waysWithPavement: ways.length, junctions: nj, pavementTris: sw.p.length / 9, kerbTris: kb.p.length / 9, lineTris: ln.p.length / 9, streetTrees: nt, ms: Math.round(performance.now() - t0) };
    console.log('[ground]', this.stats); return this.stats;
  }
}

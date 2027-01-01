// Roads with real vertical structure, from data/kl_roads.json (tools/make_roads3d.py).
// Heights are metres above local ground: the page drapes every vertex onto the terrain afterwards,
// so a pier foot at y = 0 lands on the ground under it and a deck at y = h floats h metres above.
//
//  * road surface ribbons (asphalt, coloured by class) at h + 0.1, mitred at bends
//  * elevated decks: concrete slab with a soffit, side fascia and parapets on both edges
//  * ramps below 3 m sit on an embankment with retaining walls instead of piers
//  * piers every ~32 m: one column (two under wide decks) with a crosshead under the deck
//  * tunnels are not drawn
import * as THREE from 'three';
import { Grow } from '../render/util.js';

const ROAD_COL = { big: [1.0, 1.0, 1.02], small: [1.18, 1.17, 1.14], foot: [2.3, 2.16, 1.92] };   // tint of the scanned asphalt; footpaths are pale concrete
const FOOT = new Set(['footway', 'path', 'pedestrian', 'steps', 'cycleway', 'track', 'corridor']);
const MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link']);
const C_DECK = [0.60, 0.59, 0.56], C_SOFFIT = [0.36, 0.36, 0.35], C_PARAPET = [0.78, 0.77, 0.73], C_PIER = [0.55, 0.54, 0.51], C_WALL = [0.62, 0.58, 0.52];

const WHOLE = [[0, 1]];
// parts of a segment (starting `run` metres along its way) that are outside the stretches x = [from, to, from, to, ...]
export function gaps(x, run, len){
  const out = []; let at = 0;
  for (let k = 0; k < x.length && len > 0; k += 2){ const a = (x[k] - run) / len, b = (x[k + 1] - run) / len; if (b <= at || a >= 1) continue; if (a > at) out.push([at, a]); at = Math.max(at, b); }
  if (at < 1) out.push([at, 1]); return out;
}

// Lane lines at the real lane borders, running on through bends and OSM way ends, open at junctions.
// Two-way roads of four lanes and more get a double solid line in the middle; raised roads get edge lines (ground.js paints those at street level).
export function laneMarks(R){
  const out = new Grow(), key = (x, z) => Math.round(x * 2) * 65536 + Math.round(z * 2), node = new Map();
  const ways = R.ways.filter(w => !w.t && !w.own && w.w >= 5 && w.p.length > 3 && !FOOT.has(w.h) && w.h !== 'service');
  for (const w of ways){ const P = w.p, n = P.length / 2; for (let i = 0; i < n; i++){ const k = key(P[2 * i], P[2 * i + 1]), e = node.get(k) ?? node.set(k, [0, 0]).get(k); e[0] += i === 0 || i === n - 1 ? 1 : 2; e[1] = Math.max(e[1], w.w / 2); } }
  for (const w of ways){
    if (!(MAJOR.has(w.h) || w.h === 'tertiary')) continue;
    const P = w.p, n = P.length / 2, Y = w.y, fast = w.h === 'motorway' || w.h === 'trunk'; let lanes = Math.max(1, Math.round((w.w - (fast ? 2.5 : 1)) / 3.5)); if (!w.o && w.w === 10) lanes = 2;
    const lw = (w.w - (fast ? 2.5 : 1)) / lanes, S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(P[2 * i] - P[2 * i - 2], P[2 * i + 1] - P[2 * i - 1]));
    const total = S[n - 1], stop = []; for (let i = 0; i < n; i++){ const e = node.get(key(P[2 * i], P[2 * i + 1])); if (e[0] > 2) stop.push([S[i] - e[1] - 1.5, S[i] + e[1] + 1.5]); }
    const nx = [], nz = []; for (let i = 0; i < n; i++){ const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = P[2 * b] - P[2 * a], dz = P[2 * b + 1] - P[2 * a + 1], L = Math.hypot(dx, dz) || 1; nx.push(-dz / L); nz.push(dx / L); }
    let seg = 0; const at = (d, off) => { while (seg < n - 2 && S[seg + 1] < d) seg++; while (seg > 0 && S[seg] > d) seg--; const t = (d - S[seg]) / (S[seg + 1] - S[seg] || 1), j = seg + 1, m = (a, b) => a + (b - a) * t; return [m(P[2 * seg], P[2 * j]) + m(nx[seg], nx[j]) * off, .125 + (Y ? m(Y[seg], Y[j]) : 0), m(P[2 * seg + 1], P[2 * j + 1]) + m(nz[seg], nz[j]) * off]; };
    const line = (off, on, gap) => { for (let d = gap / 2; d < total - .5; d += on + gap){ const e = Math.min(total, d + on), c = (d + e) / 2; if (stop.some(([a, b]) => c > a && c < b)) continue; const A = at(d, off - .07), B = at(d, off + .07), C = at(e, off + .07), D = at(e, off - .07); out.quad(A, B, C, D); } };
    for (let k = 1; k < lanes; k++){ const off = (k - lanes / 2) * lw; if (!w.o && lanes > 3 && k * 2 === lanes){ line(off - .14, 6, 0); line(off + .14, 6, 0); } else line(off, 3, 6); }
    if (Y && Math.max(...Y) >= .6) for (const q of [-1, 1]) line(q * (w.w / 2 - .4), 6, 0);
  }
  return out.done();
}

export function buildRoads3D(R){
  const roads = new Grow(), roadsC = new Grow(), centers = [], centersH = [], centersInfo = [];
  const sPos = new Grow(), sCol = new Grow();
  const quad = (a, b, c, d, col) => { sPos.quad(a, b, c, d); sCol.rgb(col, 6); };

  let elevatedLen = 0, piers = 0;
  for (const w of R.ways){
    if (w.t) continue;                                   // tunnel
    const P = w.p, n = P.length / 2, Y = w.y || null, hw = w.h, half = w.w / 2;
    if (n < 2) continue;
    const H = i => Y ? Y[i] : 0;
    // mitred unit normals at each point
    const nx = new Float32Array(n), nz = new Float32Array(n);
    const segN = [];
    for (let i = 0; i < n - 1; i++){
      const dx = P[2 * i + 2] - P[2 * i], dz = P[2 * i + 3] - P[2 * i + 1], L = Math.hypot(dx, dz) || 1;
      segN.push([-dz / L, dx / L]);
    }
    for (let i = 0; i < n; i++){
      const a = segN[Math.max(0, i - 1)], b = segN[Math.min(n - 2, i)];
      let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
      const cos = Math.max(0.5, x * b[0] + z * b[1]);   // miter length, capped at 2x
      nx[i] = x / cos; nz[i] = z / cos;
    }
    const col = FOOT.has(hw) ? ROAD_COL.foot : (MAJOR.has(hw) || w.w >= 10) ? ROAD_COL.big : ROAD_COL.small;
    const Lp = i => [P[2 * i] + nx[i] * half, P[2 * i + 1] + nz[i] * half];
    const Rp = i => [P[2 * i] - nx[i] * half, P[2 * i + 1] - nz[i] * half];
    let run = 0;
    for (let i = 0; !w.own && i < n - 1; i++){      // own: a landmark model draws it, the line stays for the traffic
      const lift = FOOT.has(hw) && Math.max(H(i), H(i + 1)) < .3 ? .025 : .1, y0 = H(i) + lift, y1 = H(i + 1) + lift;      // paths lie under the paving, streets over it
      const [l0x, l0z] = Lp(i), [l1x, l1z] = Lp(i + 1), [r0x, r0z] = Rp(i), [r1x, r1z] = Rp(i + 1);
      const len = Math.hypot(P[2 * i + 2] - P[2 * i], P[2 * i + 3] - P[2 * i + 1]);
      for (const [a, b] of w.x ? gaps(w.x, run, len) : WHOLE){                  // a footpath stops at the edge of a street
        const m = (p, q, t) => p + (q - p) * t;
        const la = m(l0x, l1x, a), lza = m(l0z, l1z, a), lb = m(l0x, l1x, b), lzb = m(l0z, l1z, b), ra = m(r0x, r1x, a), rza = m(r0z, r1z, a), rb = m(r0x, r1x, b), rzb = m(r0z, r1z, b), ya = m(y0, y1, a), yb = m(y0, y1, b);
        roads.push(la, ya, lza, lb, yb, lzb, rb, yb, rzb, la, ya, lza, rb, yb, rzb, ra, ya, rza);
        roadsC.rgb(col, 6);
      }
      run += len;

      // ---- structure under / beside raised road -------------------------------------------------
      const h0 = H(i), h1 = H(i + 1);
      if (Math.max(h0, h1) < 0.6) continue;
      const segL = Math.hypot(P[2 * i + 2] - P[2 * i], P[2 * i + 3] - P[2 * i + 1]);
      if (Math.min(h0, h1) > 1.5) elevatedLen += segL;
      const T0 = Math.min(1.5, h0 + 0.1), T1 = Math.min(1.5, h1 + 0.1);         // slab depth
      const embank = Math.max(h0, h1) <= 3.2;
      const b0 = embank ? -0.5 : h0 + 0.1 - T0, b1 = embank ? -0.5 : h1 + 0.1 - T1;   // bottom of the side faces
      const pt = 0.35, ph = 1.0;                                                  // parapet thickness / height
      for (const side of [1, -1]){
        const e0 = [P[2 * i] + nx[i] * half * side, P[2 * i + 1] + nz[i] * half * side];
        const e1 = [P[2 * i + 2] + nx[i + 1] * half * side, P[2 * i + 3] + nz[i + 1] * half * side];
        const o0 = [e0[0] + nx[i] * pt * side, e0[1] + nz[i] * pt * side], o1 = [e1[0] + nx[i + 1] * pt * side, e1[1] + nz[i + 1] * pt * side];
        const top0 = h0 + 0.1 + ph, top1 = h1 + 0.1 + ph;
        const cut = side > 0 ? w.l : w.r, mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);      // no wall where another road joins at this height
        for (const [a, b] of cut ? gaps(cut, run - len, len) : WHOLE){
          const wall = (p0, q0, q1, p1, col) => quad(mix(p0, q0, a), mix(p0, q0, b), mix(p1, q1, b), mix(p1, q1, a), col);
          // outer fascia + parapet face (one face from the soffit / embankment foot to the parapet top)
          wall([o0[0], b0, o0[1]], [o1[0], b1, o1[1]], [o1[0], top1, o1[1]], [o0[0], top0, o0[1]], embank ? C_WALL : C_DECK);
          // inner parapet face, parapet cap
          wall([e0[0], h0 + 0.1, e0[1]], [e1[0], h1 + 0.1, e1[1]], [e1[0], top1, e1[1]], [e0[0], top0, e0[1]], C_PARAPET);
          wall([e0[0], top0, e0[1]], [e1[0], top1, e1[1]], [o1[0], top1, o1[1]], [o0[0], top0, o0[1]], C_PARAPET);
          // the ends are closed: nobody looks into a hollow wall
          for (const [t, end] of [[a, a > 0 || i === 0 || Math.max(H(i - 1), h0) < .6], [b, b < 1 || i === n - 2 || Math.max(h1, H(i + 2)) < .6]]) if (end){ const q = (p, r) => mix(p, r, t); quad(q([e0[0], b0, e0[1]], [e1[0], b1, e1[1]]), q([o0[0], b0, o0[1]], [o1[0], b1, o1[1]]), q([o0[0], top0, o0[1]], [o1[0], top1, o1[1]]), q([e0[0], top0, e0[1]], [e1[0], top1, e1[1]]), C_PARAPET); }
        }
      }
      if (!embank){
        // soffit (underside of the slab)
        const L0 = [P[2 * i] + nx[i] * (half + pt), P[2 * i + 1] + nz[i] * (half + pt)], L1 = [P[2 * i + 2] + nx[i + 1] * (half + pt), P[2 * i + 3] + nz[i + 1] * (half + pt)];
        const R0 = [P[2 * i] - nx[i] * (half + pt), P[2 * i + 1] - nz[i] * (half + pt)], R1 = [P[2 * i + 2] - nx[i + 1] * (half + pt), P[2 * i + 3] - nz[i + 1] * (half + pt)];
        quad([L0[0], b0, L0[1]], [R0[0], b0, R0[1]], [R1[0], b1, R1[1]], [L1[0], b1, L1[1]], C_SOFFIT);
      }
    }

    // ---- piers along the elevated stretches -----------------------------------------------------
    let acc = 16;
    for (let i = 0; Y && !w.own && i < n - 1; i++){
      const x0 = P[2 * i], z0 = P[2 * i + 1], x1 = P[2 * i + 2], z1 = P[2 * i + 3];
      const L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.01) continue;
      const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
      let d = 32 - acc;
      while (d <= L){
        const f = d / L, h = H(i) + (H(i + 1) - H(i)) * f;
        if (h > 3.2){
          const cx = x0 + ux * d, cz = z0 + uz * d, top = h + 0.1 - Math.min(1.5, h + 0.1);
          const cols = w.w > 15 ? [-w.w / 4, w.w / 4] : [0];
          for (const off of cols) column(cx - uz * off, cz + ux * off, top - 1.1, 0.85);
          // crosshead: a beam across the deck direction just under the slab
          const hw2 = Math.max(2.2, half * 0.8), dd = 1.0;
          const nxv = -uz, nzv = ux;
          box(cx, cz, nxv, nzv, ux, uz, hw2, dd, top - 1.1, top);
          piers++;
        }
        d += 32;
      }
      acc = (acc + L) % 32;
    }

    if ((MAJOR.has(hw) || hw === 'tertiary') && w.w >= 5){            // roads with lane lines, lamps and traffic
      const flat = []; for (let i = 0; i < n; i++) flat.push(P[2 * i], -P[2 * i + 1]);   // legacy format: (x, north)
      centers.push(flat); centersH.push(Y ? Array.from(Y) : null); centersInfo.push({ w: w.w, oneway: !!w.o, hw, own: !!w.own });
    }
  }

  function column(x, z, top, r){
    const N = 10, col = C_PIER;
    for (let k = 0; k < N; k++){
      const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      quad([p0[0], -1.5, p0[1]], [p1[0], -1.5, p1[1]], [p1[0], top, p1[1]], [p0[0], top, p0[1]], col);
    }
  }
  function box(cx, cz, ax, az, bx, bz, ha, hb, y0, y1){
    const c = (sa, sb, y) => [cx + ax * ha * sa + bx * hb * sb, y, cz + az * ha * sa + bz * hb * sb];
    const col = C_PIER;
    quad(c(-1, -1, y0), c(1, -1, y0), c(1, -1, y1), c(-1, -1, y1), col);
    quad(c(1, 1, y0), c(-1, 1, y0), c(-1, 1, y1), c(1, 1, y1), col);
    quad(c(1, -1, y0), c(1, 1, y0), c(1, 1, y1), c(1, -1, y1), col);
    quad(c(-1, 1, y0), c(-1, -1, y0), c(-1, -1, y1), c(-1, 1, y1), col);
    quad(c(-1, -1, y0), c(-1, 1, y0), c(1, 1, y0), c(1, -1, y0), col);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(sPos.done(), 3));
  g.setAttribute('color', new THREE.BufferAttribute(sCol.done(), 3));
  g.computeVertexNormals();
  const structure = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
  structure.name = 'RoadStructures';
  structure.castShadow = structure.receiveShadow = true;
  return { roads: roads.done(), roads_c: roadsC.done(), centers, centersH, centersInfo, structure,
           stats: { elevatedKm: +(elevatedLen / 1000).toFixed(1), piers } };
}

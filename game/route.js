// Road graph + A* over data/kl_roads.json. Pure logic; runs in Node and the browser.
// Drive mode honours one-way ('o'); walk mode uses footpaths and ignores one-way.
const DRIVE = new Set(['motorway','trunk','primary','secondary','tertiary','residential','unclassified','living_street','service','motorway_link','trunk_link','primary_link','secondary_link','tertiary_link']);
const WALK = new Set(['footway','path','pedestrian','cycleway','track','residential','unclassified','living_street','service','tertiary','secondary','primary','tertiary_link','secondary_link','primary_link','steps']);
const SPEED = { motorway: 27, trunk: 19, primary: 14, secondary: 12, tertiary: 10, residential: 8, unclassified: 8, service: 5, living_street: 5 };
const key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);          // 0.5 m snapping joins ways at shared nodes

export class RoadGraph {
  constructor(roads, mode = 'drive'){
    this.mode = mode; this.nodes = []; this.adj = []; this.map = new Map(); this.cell = new Map();
    const ok = mode === 'drive' ? DRIVE : WALK;
    for (const w of roads.ways ?? roads){
      if (!ok.has(w.h)) continue;
      const p = w.p, sp = SPEED[w.h] ?? 6;
      let prev = -1;
      for (let i = 0; i < p.length; i += 2){
        const id = this.node(p[i], p[i + 1], w.y?.[i / 2] ?? 0);
        if (prev >= 0 && prev !== id){
          const a = this.nodes[prev], b = this.nodes[id], d = Math.hypot(a.x - b.x, a.z - b.z);
          const oneway = mode === 'drive' ? w.o : 0;          // o: 1 = along the way, -1 = against, 0/undefined = both
          const t = d / (mode === 'drive' ? sp : 1.4);
          if (oneway !== -1 && oneway !== 'r') this.adj[prev].push({ to: id, d, t, w });
          if (!oneway || oneway === -1) this.adj[id].push({ to: prev, d, t, w });
        }
        prev = id;
      }
    }
    for (let i = 0; i < this.nodes.length; i++){ const n = this.nodes[i], c = Math.floor(n.x / 100) + ',' + Math.floor(n.z / 100); (this.cell.get(c) ?? this.cell.set(c, []).get(c)).push(i); }
  }
  node(x, z, y){ const k = key(x, z); let id = this.map.get(k); if (id === undefined){ id = this.nodes.length; this.nodes.push({ x, z, y }); this.adj.push([]); this.map.set(k, id); } return id; }
  nearest(x, z, maxR = 400){
    let best = -1, bd = 1e18;
    for (let r = 0; r <= maxR / 100 + 1 && best < 0; r++){
      const cx = Math.floor(x / 100), cz = Math.floor(z / 100);
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++){
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        for (const i of this.cell.get((cx + dx) + ',' + (cz + dz)) ?? []){ if (!this.adj[i].length) continue; const n = this.nodes[i], d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd){ bd = d; best = i; } }
      }
    }
    return best;
  }
  // A* between two world points. Returns {pts:[[x,z,y]...], dist, eta, streets} or null.
  route(x0, z0, x1, z1){
    const s = this.nearest(x0, z0), g = this.nearest(x1, z1); if (s < 0 || g < 0) return null;
    const N = this.nodes, gs = N[g], vmax = this.mode === 'drive' ? 27 : 1.4;
    const gScore = new Map([[s, 0]]), from = new Map(), open = new Heap(), closed = new Set();
    open.push(s, Math.hypot(N[s].x - gs.x, N[s].z - gs.z) / vmax);
    let it = 0;
    while (open.size && it++ < 600000){
      const cur = open.pop(); if (closed.has(cur)) continue; closed.add(cur);
      if (cur === g) break;
      for (const e of this.adj[cur]){
        const ng = gScore.get(cur) + e.t;
        if (ng < (gScore.get(e.to) ?? 1e18)){ gScore.set(e.to, ng); from.set(e.to, { n: cur, e }); open.push(e.to, ng + Math.hypot(N[e.to].x - gs.x, N[e.to].z - gs.z) / vmax); }
      }
    }
    if (!from.has(g) && s !== g) return null;
    const pts = [], names = []; let dist = 0, c = g;
    for (;;){ const n = N[c]; pts.push([n.x, n.z, n.y]); if (c === s) break; const f = from.get(c); dist += f.e.d; if (f.e.w.n && names[names.length - 1] !== f.e.w.n) names.push(f.e.w.n); c = f.n; }
    pts.reverse(); names.reverse();
    return { pts, dist, eta: gScore.get(g) ?? 0, streets: names };
  }
}
class Heap {
  constructor(){ this.a = []; } get size(){ return this.a.length; }
  push(v, p){ const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0){ const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop(){ const a = this.a, top = a[0][1], last = a.pop(); if (a.length){ a[0] = last; let i = 0; for (;;){ const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } } return top; }
}

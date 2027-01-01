// The strip beside the streets: a quick way to find spots on the pavement near somewhere. Used by the animals and by the litter.
import { LITE } from '../render/util.js';

const C = 80, HW = /^(primary|secondary|tertiary|residential|unclassified|living_street|service|pedestrian)$/;
export const hash = (a, b = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
export class Kerbside {
  constructor(kl, ways){ this.kl = kl; this.cells = new Map(); this.id = 0;
    for (const w of ways){ if (w.t || !HW.test(w.h)) continue; const p = w.p; for (let i = 0; i + 3 < p.length; i += 2){ if (w.y && (Math.abs(w.y[i / 2]) > .4 || Math.abs(w.y[i / 2 + 1]) > .4)) continue; const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz); if (L < 5) continue; const s = { id: ++this.id, x: p[i], z: p[i + 1], dx: dx / L, dz: dz / L, L, half: (w.w || 6) / 2, lane: w.h === 'service', walk: w.h === 'pedestrian', n: w.n }, k = this.key(p[i] + dx / 2, p[i + 1] + dz / 2), l = this.cells.get(k); l ? l.push(s) : this.cells.set(k, [s]); } } }
  key(x, z){ return Math.floor(x / C) * 65536 + Math.floor(z / C); }
  near(x, z, r){ const o = []; for (let a = Math.floor((x - r) / C); a <= Math.floor((x + r) / C); a++) for (let b = Math.floor((z - r) / C); b <= Math.floor((z + r) / C); b++) o.push(...this.cells.get(a * 65536 + b) ?? []); return o; }
  // `t` metres along, `off` metres outside the edge of the road on that side; null where another road or a wall is in the way
  at(s, t, side, off){ const o = (s.walk ? off - s.half : s.half + off) * side, x = s.x + s.dx * t - s.dz * o, z = s.z + s.dz * t + s.dx * o; return this.free(x, z) || s.walk && this.kl.buildingHeightAt(x, z) < .5 ? [x, z] : null; }
  free(x, z){ return !this.kl.onRoad(x, z, 0, .15) && this.kl.buildingHeightAt(x, z) < .5; }
}
// how lived-in a spot is, 0 (swept twice a day) to 1 (behind a wet market)
const CLEAN = [[190, 190, 560], [-1960, 1060, 170], [775, 1775, 330], [-1224, 1789, 210], [-5339, -407, 700], [-3595, 900, 330], [-80, 1190, 130], [-4575, -1583, 330], [-2440, 1840, 260], [-2830, 2560, 210]];
export function dirtMap(places){ const M = places.filter(p => p.k === 'market'), F = new Map(), k = (x, z) => Math.floor(x / 60) * 65536 + Math.floor(z / 60); for (const p of places) if (p.k === 'food' || p.k === 'shop'){ const q = k(p.x, p.z); F.set(q, (F.get(q) ?? 0) + (p.k === 'food' ? 1 : .4)); }
  return (x, z, lane) => { for (const [a, b, r] of CLEAN) if (Math.hypot(x - a, z - b) < r) return .02; let d = lane ? .34 : .13; d += Math.min(.4, (F.get(k(x, z)) ?? 0) * .07); for (const m of M){ const q = Math.hypot(x - m.x, z - m.z); if (q < 150) d = Math.max(d, 1 - q / 260); } return Math.min(1, d); }; }
export { LITE };

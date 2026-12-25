// Kuala Lumpur's other famous buildings: which plain OSM blocks they replace, the walls you cannot walk through, and their models.
import { FRAME, OUT } from './famous_data.js';
import { rect } from './arch.js';
import { seeSites } from './parts.js';
import { buildIstac } from './istac.js';
import { buildNegara, buildWilayah, buildIslamicMuseum } from './mosques.js';

const W = (s, [x, z]) => { const [ox, oz, a] = FRAME[s], c = Math.cos(a), n = Math.sin(a); return [ox + x * c - z * n, oz + x * n + z * c]; };
const Z = (s, ...P) => P.map(p => ({ poly: p.map(q => W(s, q)), minY: -99 }));
// [x0, x1, z0, z1, height] boxes in a site's frame
const solid = (s, ...B) => B.map(([x0, x1, z0, z1, h]) => { const [x, z] = W(s, [(x0 + x1) / 2, (z0 + z1) / 2]); return { x, z, w: x1 - x0, d: z1 - z0, ry: -FRAME[s][2], h }; });
// discs without the scattered trees, covering a box in a site's frame
const clear = (s, x0, x1, z0, z1) => { const w = x1 - x0, d = z1 - z0, r = Math.max(8, Math.min(w, d) / 2), out = [], nx = Math.max(1, Math.ceil(w / (r * 1.3))), nz = Math.max(1, Math.ceil(d / (r * 1.3))); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([...W(s, [x0 + (i + .5) * w / nx, z0 + (j + .5) * d / nz]), Math.hypot(w / nx, d / nz) / 2 + 2]); return out; };

export const FAMOUS_ZONES = [
  ...Z('istac', rect(-138, 23, -68, 4), rect(-138, -96, -120, -60)),
  ...Z('negara', rect(-62, 93, -174, 4.5), rect(-5, 23, -28, 24), rect(-113, -60, -56, -12)), ...Z('wilayah', OUT.wilayah.all, rect(-60, 138, -92, 86)), ...Z('islamic', OUT.islamic.all, rect(-46, 57, -48, 36)),
];
export const FAMOUS_SOLIDS = [
  ...solid('istac', [-97, -57, -20, 0, 14], [-56.5, -38.5, -29, .6, 18], [-39, 3.5, -18, 0, 14], [5.4, 20.4, -18, 0, 14], [-119, -101, -93, -29, 14], [-133.5, -110, -116.5, -96, 14], [-101, -86, -57, -39, 14], [-119, -99, -26, -6, 14]),
  ...solid('negara', [-15, 37, -116, -64, 18], [35, 44, -52, -39, 40], [-3, 21, -26, 22, 14], [-101, -78, -45, -23, 10]),
  ...solid('wilayah', [-40, 26, -36, 43, 18], [-58, -40, -45, 48, 9], [-23, 26, 43, 62, 10], [-25, 26, -56, -36, 10], [55, 85, 34, 48, 9], [54, 85, -40, -27, 9]),
  ...solid('islamic', [-43, 1, -34, 10, 13], [1, 45, -34, 4, 13], [-9, 23, 2, 80, 13]),
];
export const FAMOUS_CLEAR = [
  ...clear('istac', -136, 22, -66, 3), ...clear('istac', -136, -98, -118, -66), ...clear('negara', -62, 92, -173, 24), ...clear('negara', -112, -62, -56, -12), ...clear('wilayah', -84, 152, -92, 100), ...clear('islamic', -56, 57, -50, 88),
];
const BUILD = [buildIstac, buildNegara, buildWilayah, buildIslamicMuseum];
export function buildFamous(groundAt){
  const sites = BUILD.flatMap(f => f(groundAt));
  return { sites, update: (t, p) => seeSites(sites, p), setNight: on => { for (const s of sites) s.userData.night?.(on); } };
}

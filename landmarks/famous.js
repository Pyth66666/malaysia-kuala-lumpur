// Kuala Lumpur's other famous buildings: which plain OSM blocks they replace, the walls you cannot walk through, and their models.
import { FRAME, OUT } from './famous_data.js';
import { rect } from './arch.js';
import { seeSites } from './parts.js';
import { buildIstac } from './istac.js';
import { buildNegara, buildWilayah, buildIslamicMuseum } from './mosques.js';
import { buildStation, buildKTM, buildDayabumi } from './station.js';
import { buildTugu, buildMuzium, buildParliament, buildPalace, buildGate, buildBudaya } from './civic.js';
import { buildMarket, buildMariamman, buildTheanHou } from './oldtown.js';
import { ICONS, ICON_ZONES, ICON_SOLIDS } from './icons.js';
import { PRECINCT118, P118_ZONES, P118_SOLIDS, P118_CLEAR } from './precinct118.js';
import { KLCC, KLCC_ZONES, KLCC_SOLIDS, KLCC_CLEAR } from './klcc.js';
import { NEXT, NEXT_AT, NEXT_REACH, NEXT_ZONES, NEXT_SOLIDS, NEXT_CLEAR } from './neighbours.js';
import { TRX, TRX_ZONES, TRX_SOLIDS, TRX_CLEAR } from './trx.js';

const W = (s, [x, z]) => { const [ox, oz, a] = FRAME[s], c = Math.cos(a), n = Math.sin(a); return [ox + x * c - z * n, oz + x * n + z * c]; };
const Z = (s, ...P) => P.map(p => ({ poly: p.map(q => W(s, q)), minY: -99 }));
// [x0, x1, z0, z1, height] boxes in a site's frame
const solid = (s, ...B) => B.map(([x0, x1, z0, z1, h]) => { const [x, z] = W(s, [(x0 + x1) / 2, (z0 + z1) / 2]); return { x, z, w: x1 - x0, d: z1 - z0, ry: -FRAME[s][2], h }; });
// discs without the scattered trees, covering a box in a site's frame
const clear = (s, x0, x1, z0, z1) => { const w = x1 - x0, d = z1 - z0, r = Math.max(8, Math.min(w, d) / 2), out = [], nx = Math.max(1, Math.ceil(w / (r * 1.3))), nz = Math.max(1, Math.ceil(d / (r * 1.3))); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([...W(s, [x0 + (i + .5) * w / nx, z0 + (j + .5) * d / nz]), Math.hypot(w / nx, d / nz) / 2 + 2]); return out; };

export const FAMOUS_ZONES = [
  ...ICON_ZONES, ...P118_ZONES, ...TRX_ZONES, ...KLCC_ZONES, ...NEXT_ZONES,
  ...Z('istac', rect(-138, 23, -68, 4), rect(-138, -96, -120, -60)),
  ...Z('negara', rect(-62, 93, -174, 4.5), rect(-5, 23, -28, 24), rect(-113, -60, -56, -12)), ...Z('wilayah', OUT.wilayah.all, rect(-60, 138, -92, 86)), ...Z('islamic', OUT.islamic.all, rect(-46, 57, -48, 36)),
  ...Z('station', OUT.station.front, OUT.station.east, OUT.station.shed), ...Z('ktm', OUT.ktm.hq), ...Z('dayabumi', OUT.dayabumi.tower, OUT.dayabumi.podium, OUT.dayabumi.shops),
  ...Z('tugu', OUT.tugu.roof, rect(-8, 8, -7, 7)), ...Z('muzium', OUT.muzium.hall), ...Z('parlimen', OUT.parlimen.main, OUT.parlimen.low, OUT.parlimen.tower, OUT.parlimen.all), ...Z('istana', OUT.istana.palace, rect(82, 96, -2, 13)), ...Z('gate', OUT.gate.gate),
  ...Z('budaya', OUT.budaya.back, rect(-106, 52, -53, 66)), ...Z('market', OUT.market.hall), ...Z('gopuram', OUT.gopuram.all, OUT.gopuram.temple), ...Z('thean', OUT.thean.temple),
];
export const FAMOUS_SOLIDS = [
  ...ICON_SOLIDS, ...P118_SOLIDS, ...TRX_SOLIDS, ...KLCC_SOLIDS, ...NEXT_SOLIDS,
  ...solid('istac', [-97, -57, -20, 0, 14], [-56.5, -38.5, -29, .6, 18], [-39, 3.5, -18, 0, 14], [5.4, 20.4, -18, 0, 14], [-119, -101, -93, -29, 14], [-133.5, -110, -116.5, -96, 14], [-101, -86, -57, -39, 14], [-119, -99, -26, -6, 14]),
  ...solid('negara', [-15, 37, -116, -64, 18], [35, 44, -52, -39, 40], [-3, 21, -26, 22, 14], [-101, -78, -45, -23, 10]),
  ...solid('wilayah', [-40, 26, -36, 43, 18], [-58, -40, -45, 48, 9], [-23, 26, 43, 62, 10], [-25, 26, -56, -36, 10], [55, 85, 34, 48, 9], [54, 85, -40, -27, 9]),
  ...solid('islamic', [-43, 1, -34, 10, 13], [1, 45, -34, 4, 13], [-9, 23, 2, 80, 13]),
  ...solid('tugu', [-6, 6, -5, 5, 8]), ...solid('muzium', [-50, 50, -12, 10, 12]), ...solid('parlimen', [-7, 25, 6, 37, 60]), ...solid('istana', [-119, 27, -26, 42, 14], [27, 58, -12, 17, 14], [-76, 63, -64, -31, 14], [-58, 63, 62, 108, 14], [-100, 34, -146, -76, 14]),
  ...solid('budaya', [-57, 45, -45, 28, 20]), ...solid('market', [-28, 28, -62, 50, 9]), ...solid('gopuram', [-33, 1, -9, 8, 6]), ...solid('thean', [-20, 28, -30, 32, 12]), ...solid('dayabumi', [-30, 30, -30, 30, 60]),
];
export const FAMOUS_CLEAR = [
  ...P118_CLEAR, ...TRX_CLEAR, ...KLCC_CLEAR, ...NEXT_CLEAR,
  ...clear('istac', -136, 22, -66, 3), ...clear('istac', -136, -98, -118, -66), ...clear('negara', -62, 92, -173, 24), ...clear('negara', -112, -62, -56, -12), ...clear('wilayah', -84, 152, -92, 100), ...clear('islamic', -56, 57, -50, 88), ...clear('tugu', -28, 26, -60, 46), ...clear('muzium', -56, 56, -17, 30), ...clear('parlimen', -70, 45, -45, 50), ...clear('istana', -125, 150, -70, 115), ...clear('istana', -105, 45, -176, -70), ...clear('istana', -65, 50, 110, 198), ...clear('gate', -10, 26, -20, 20),
  ...clear('budaya', -138, 54, -54, 98), ...clear('thean', -25, 30, -50, 35), ...clear('market', -38, 40, -70, 62), ...clear('gopuram', -38, 18, -24, 20), ...clear('ktm', -66, 68, -54, 50),
];
// builder, its frame (or place), and how far away it is drawn (the `reach` its Site has)
const BUILD = [
  [buildIstac, 'istac', 2400], [buildNegara, 'negara', 3600], [buildWilayah, 'wilayah', 4200], [buildIslamicMuseum, 'islamic', 2200], [buildStation, 'station', 2600], [buildKTM, 'ktm', 2400], [buildDayabumi, 'dayabumi', 9000], [buildTugu, 'tugu', 1800],
  [buildMuzium, 'muzium', 2200], [buildParliament, 'parlimen', 4600], [buildPalace, 'istana', 4200], [buildGate, 'gate', 2000], [buildBudaya, 'budaya', 3200], [buildMarket, 'market', 1600], [buildMariamman, 'gopuram', 1500], [buildTheanHou, 'thean', 2400],
  ...ICONS.map((f, i) => [f, ['maybank', 'fourseasons', 'maxis', 'times', 'planet', 'stadneg'][i], [9000, 9000, 7000, 8000, 2400, 3000][i]]),
  ...NEXT.map((f, i) => [f, NEXT_AT[i], NEXT_REACH[i]]), ...KLCC.map((f, i) => [f, [40, 20], [5200, 9000][i]]), ...PRECINCT118.map((f, i) => [f, [-1219, 1850], [5000, 6000, 6000, 1800][i]]), ...TRX.map((f, i) => [f, [775, 1775], [6000, 12000][i]]),
];
export function buildFamous(groundAt){
  const sites = [], later = BUILD.map(([f, at, reach]) => { const [x, z] = Array.isArray(at) ? at : FRAME[at]; return { x, z, reach, make: function* (){ const g = [f(groundAt)].flat(); sites.push(...g); return { groups: g, setNight: on => { for (const s of g) s.userData.night?.(on); } }; } }; });
  return { later, update: (t, p) => seeSites(sites, p), setNight: on => { for (const s of sites) s.userData.night?.(on); } };
}

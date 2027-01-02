// Kuala Lumpur's detailed landmark models, and the plain OSM blocks they replace.
import { buildPetronas } from './petronas.js';
import { PADANG_CLEAR, PADANG_LAMPS, PADANG_SOLIDS, PADANG_ZONES } from './padang.js';
import { PETRONAS_OUTLINE } from './petronas_data.js';
import { merdekaSteps } from './merdeka.js';
import { SOLIDS } from './bsas.js';
import { SAS_OUTLINE, TREES } from './merdeka_data.js';
import { buildKLTower, KLTOWER } from './kltower.js';
import { buildMerdeka118 } from './merdeka118.js';
import { buildJamek, JAMEK } from './jamek.js';
import { buildX106, X106 } from './x106.js';
import { P118_TREES } from './precinct118.js';
import { TRX_TREES } from './trx.js';
import { FAMOUS_ZONES, FAMOUS_SOLIDS, FAMOUS_CLEAR, buildFamous } from './famous.js';
import { buildPark, deckAt, ownShore, PARK_CLEAR, PARK_LAMPS, PARK_SOLIDS, PARK_TREES, PARK_ZONES } from './klccpark.js';
import { UTM_PLACES, UTM_STARTS, utmLabels } from './utm_places.js';
import { UTM_CLEAR, UTM_SOLIDS, UTM_TREES, UTM_ZONES, utmLater, utmNight, utmUpdate } from './utm.js';
export { deckAt, ownShore };
export const lamps = [...PARK_LAMPS, ...PADANG_LAMPS];      // lamp posts that a landmark brings itself: [x, z]

const MERDEKA118 = [-1224, 1789];
export const zones = [
  { poly: PETRONAS_OUTLINE, minY: 0 },
  { poly: SAS_OUTLINE, minY: 0 },
  { circle: [MERDEKA118[0], MERDEKA118[1], 58], minY: 120 },
  { circle: [KLTOWER.pos[0], KLTOWER.pos[1], KLTOWER.baseR + 2], minY: 0 },   // OSM tower parts + round base
  { poly: X106.outline, minY: 0 }, ...FAMOUS_ZONES, ...UTM_ZONES, ...PARK_ZONES, ...PADANG_ZONES,
  ...JAMEK.buildings.map(b => ({ poly: b.ring, minY: 0 })),
  ...JAMEK.clear.map(r => ({ poly: r, minY: 0 })),
  ...JAMEK.domes.map(d => ({ circle: [d.x, d.z, d.r * 1.3], minY: 0 })),
  ...JAMEK.minarets.map(m => ({ circle: [m.x, m.z, m.r * 1.6], minY: 0 })),   // OSM 678.9 m prism → detailed model
];
export const trees = [...TREES.map(([x, z]) => x > -1980 && z < 1090 ? [x, z, 'palm', .8 + Math.abs(x * 7 % 1) * .15] : [x, z]), ...P118_TREES, ...TRX_TREES, ...UTM_TREES, ...PARK_TREES];                         // Dataran Merdeka's trees, mapped one by one in OSM
export const noTrees = [...FAMOUS_CLEAR, ...UTM_CLEAR, ...PARK_CLEAR, ...PADANG_CLEAR], solids = [...SOLIDS, ...FAMOUS_SOLIDS, ...UTM_SOLIDS, ...PARK_SOLIDS, ...PADANG_SOLIDS];
// named places with a card of their own, where their directions can start, and their labels in the air
export const places = UTM_PLACES, starts = UTM_STARTS, labels = utmLabels;
// real positions from OSM, origin = KLCC. cutToGround: fits a flat mesh to the terrain
// `later`: models built one at a time once the visitor is within `reach` metres (index.html, landmark queue), nearest first
export function build({ cutToGround, groundAt }){
  const famous = buildFamous(groundAt), one = (x, z, reach, f) => ({ x, z, reach, make: function* (){ const r = f(), rig = r.next ? yield* r : r; return { groups: [rig.group], rig, setNight: rig.setNight }; } });
  return { rigs: [famous, { update: utmUpdate, setNight: utmNight }], groups: [], later: [
    one(0, 0, 1e9, buildPetronas), one(KLTOWER.pos[0], KLTOWER.pos[1], 1e9, buildKLTower), one(...MERDEKA118, 1e9, () => buildMerdeka118(groundAt)), one(...X106.pos, 1e9, () => buildX106(groundAt)), one(-1780, 989, 4000, buildJamek),
    one(-1926, 1011, 4000, function* (){ const m = yield* merdekaSteps(groundAt); m.group.traverse(o => { if (o.userData.followGround) cutToGround(o); }); return m; }),   // the field and square
    one(330, 240, 2600, () => { const m = buildPark(groundAt); m.group.traverse(o => { if (o.userData.followGround) cutToGround(o); }); return m; }),
    ...famous.later, ...utmLater(groundAt) ] };
}

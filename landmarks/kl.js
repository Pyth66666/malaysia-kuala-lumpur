// Kuala Lumpur's detailed landmark models, and the plain OSM blocks they replace.
import { buildPetronas } from './petronas.js';
import { PETRONAS_OUTLINE } from './petronas_data.js';
import { buildMerdeka } from './merdeka.js';
import { SOLIDS } from './bsas.js';
import { SAS_OUTLINE, TREES } from './merdeka_data.js';
import { buildKLTower, KLTOWER } from './kltower.js';
import { buildMerdeka118 } from './merdeka118.js';
import { buildJamek, JAMEK } from './jamek.js';
import { buildX106, X106 } from './x106.js';
import { P118_TREES } from './precinct118.js';
import { TRX_TREES } from './trx.js';
import { FAMOUS_ZONES, FAMOUS_SOLIDS, FAMOUS_CLEAR, buildFamous } from './famous.js';

const MERDEKA118 = [-1224, 1789];
export const zones = [
  { poly: PETRONAS_OUTLINE, minY: 0 },
  { poly: SAS_OUTLINE, minY: 0 },
  { circle: [MERDEKA118[0], MERDEKA118[1], 58], minY: 120 },
  { circle: [KLTOWER.pos[0], KLTOWER.pos[1], KLTOWER.baseR + 2], minY: 0 },   // OSM tower parts + round base
  { poly: X106.outline, minY: 0 }, ...FAMOUS_ZONES,
  ...JAMEK.buildings.map(b => ({ poly: b.ring, minY: 0 })),
  ...JAMEK.clear.map(r => ({ poly: r, minY: 0 })),
  ...JAMEK.domes.map(d => ({ circle: [d.x, d.z, d.r * 1.3], minY: 0 })),
  ...JAMEK.minarets.map(m => ({ circle: [m.x, m.z, m.r * 1.6], minY: 0 })),   // OSM 678.9 m prism → detailed model
];
export const trees = [...TREES, ...P118_TREES, ...TRX_TREES];                         // Dataran Merdeka's trees, mapped one by one in OSM
export const noTrees = FAMOUS_CLEAR, solids = [...SOLIDS, ...FAMOUS_SOLIDS];
// real positions from OSM, origin = KLCC. cutToGround: fits a flat mesh to the terrain
export function build({ cutToGround, groundAt }){
  const petronas = buildPetronas(), merdeka = buildMerdeka();
  merdeka.group.traverse(o => { if (o.userData.followGround) cutToGround(o); });   // the field and square
  const tower = buildKLTower(), m118 = buildMerdeka118(groundAt), jamek = buildJamek(), x106 = buildX106(groundAt), famous = buildFamous(groundAt);
  return { rigs: [petronas, merdeka, tower, m118, jamek, x106, famous], groups: [petronas.group, m118.group, tower.group, merdeka.group, jamek.group, x106.group, ...famous.sites] };
}

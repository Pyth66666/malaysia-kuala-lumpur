// Node test for game/route.js. Run: node tools/test_route.mjs
import fs from 'node:fs';
import { RoadGraph } from '../game/route.js';
let ok = true; const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n, i); if (!c) ok = false; };
// ---- route
const roads = JSON.parse(fs.readFileSync(new URL('../data/kl_roads.json', import.meta.url)));
let t0 = Date.now(); const G = new RoadGraph(roads, 'drive'); console.log(`graph: ${G.nodes.length} nodes built in ${Date.now() - t0} ms`);
const P = { sentral: [-2887, 2949], klcc: [-160, 210], jamek: [-1930, 1325], bb: [350, 1200] };
for (const [a, b] of [['sentral', 'klcc'], ['klcc', 'jamek'], ['jamek', 'bb'], ['sentral', 'bb']]){
  t0 = Date.now(); const rt = G.route(...P[a], ...P[b]);
  check(`route ${a} to ${b}`, !!rt && rt.dist > 800 && rt.dist < 20000, rt ? `${(rt.dist / 1000).toFixed(2)} km, eta ${(rt.eta / 60).toFixed(1)} min, ${rt.pts.length} pts, ${Date.now() - t0} ms, via ${rt.streets.slice(0, 4).join(' > ')}` : 'none');
}
const rt = G.route(...P.sentral, ...P.klcc); let bad = 0; const idOf = p => G.map.get(Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2));
for (let i = 1; i < rt.pts.length; i++) if (!G.adj[idOf(rt.pts[i - 1])].some(e => e.to === idOf(rt.pts[i]))) bad++;
check('route only uses legal (one-way safe) edges', bad === 0, `${bad} illegal of ${rt.pts.length}`);
console.log(ok ? '\nALL PASS' : '\nSOME FAILED'); process.exit(ok ? 0 : 1);

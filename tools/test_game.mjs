// Node tests for game/state.js and game/route.js. Run: node tools/test_game.mjs
import fs from 'node:fs';
import { GameState, levelFromXp, SAVE_KEY } from '../game/state.js';
import { RoadGraph } from '../game/route.js';
let ok = true; const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n, i); if (!c) ok = false; };
const mem = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, m }; };

// ---- state
const st = mem(); const g = new GameState(st);
check('starts with RM 50', g.money === 50);
const r = g.finishShift('test', { pay: 20.5, tips: 4, xp: 100, stars: 3 }, 'Test');
check('pay + tips added', Math.abs(g.money - 74.5) < 1e-9 && r.gained === 24.5, `money=${g.money}`);
check('level up (100 xp, 60 needed)', g.level('test') === 2 && r.levelUp === 2, JSON.stringify(levelFromXp(100)));
check('achievements', r.newAch.includes('First shift') && r.newAch.includes('Perfect shift (3 stars)'), r.newAch.join());
check('overspend refused', g.spend(1000) === false && g.money === 74.5);
check('save persists', JSON.parse(st.m[SAVE_KEY]).money === 74.5);
const g2 = new GameState(st); check('reload', g2.money === 74.5 && g2.level('test') === 2);
check('export/import', (() => { const t = g2.exportJSON(); const g3 = new GameState(mem()); g3.importJSON(t); return g3.money === 74.5; })());
check('rejects junk import', (() => { try { new GameState(mem()).importJSON('{"hello":1}'); return false; } catch { return true; } })());
st.setItem(SAVE_KEY, JSON.stringify({ v: 1, money: 9, jobs: {}, stats: { shifts: 0, earned: 0, spent: 0, best3: 0 }, history: [], achievements: [], owned: {} }));
check('migrates v1 to v2', new GameState(st).s.v === 2 && new GameState(st).money === 9);
st.setItem(SAVE_KEY, '{broken'); check('corrupt save gives fresh profile', new GameState(st).money === 50);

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

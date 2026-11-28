// Node tests for jobs/doctor logic + case data. Run: node tools/test_doctor.mjs
import fs from 'node:fs';
import { pickCases, stitchScore, needleScore, cprScore, patientScore, shiftResult, shiftPlan, TOOLS, GIVE, DISPO } from '../jobs/doctor/logic.js';
const cases = JSON.parse(fs.readFileSync(new URL('../jobs/doctor/cases.json', import.meta.url)));
let ok = true; const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n, i); if (!c) ok = false; };
check('at least 20 cases', cases.length >= 20, cases.length);
const ids = new Set(cases.map(c => c.id)); check('unique ids', ids.size === cases.length);
let bad = [];
for (const c of cases){
  const okc = c.options?.length >= 3 && c.options.length <= 4 && c.answer >= 0 && c.answer < c.options.length && new Set(c.options).size === c.options.length && ['red', 'yellow', 'green'].includes(c.urgency)
    && c.vitals && TOOLS.every(t => typeof c.clues?.[t.id] === 'string') && DISPO.some(d => d.id === c.dispo) && ['stitches', 'injection', 'cpr', 'medicine'].includes(c.treat?.type) && (c.treat.type !== 'medicine' || GIVE[c.treat.give]) && c.tip;
  if (!okc) bad.push(c.id);
}
check('every case well formed', !bad.length, bad.join());
const mix = {}; for (const c of cases) mix[c.urgency] = (mix[c.urgency] || 0) + 1; console.log('urgency mix', mix, 'treat mix', cases.reduce((m, c) => (m[c.treat.type] = (m[c.treat.type] || 0) + 1, m), {}));
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let lvl = 1; lvl <= 8; lvl++){ const p = shiftPlan(lvl), pk = pickCases(cases, p.patients, rng); if (pk.length !== p.patients || new Set(pk.map(c => c.id)).size !== pk.length || (p.patients >= 4 && !pk.some(c => c.urgency === 'red'))) check('pickCases level ' + lvl, false); }
check('pickCases mixes urgency', true, JSON.stringify([1, 4, 8].map(l => shiftPlan(l).patients)));
// treatment scoring
const line = Array.from({ length: 40 }, (_, i) => [80 + i * 10, 300 + Math.sin(i / 4) * 30]);
check('stitch perfect', stitchScore(line, line) >= 95, stitchScore(line, line));
check('stitch sloppy', stitchScore(line, line.map(p => [p[0], p[1] + 28])) < 35, stitchScore(line, line.map(p => [p[0], p[1] + 28])));
check('stitch partial', stitchScore(line, line.slice(0, 20)) > 20 && stitchScore(line, line.slice(0, 20)) < 60, stitchScore(line, line.slice(0, 20)));
check('needle centre vs miss', needleScore(0.5, 0.5, 0.1) === 100 && needleScore(0.95, 0.5, 0.1) === 0, `${needleScore(0.5, 0.5, 0.1)} / ${needleScore(0.95, 0.5, 0.1)}`);
const beat = n => Array.from({ length: n }, (_, i) => i * 0.545);
check('CPR 110/min', cprScore(beat(10)) >= 95, cprScore(beat(10)));
check('CPR too slow', cprScore(Array.from({ length: 10 }, (_, i) => i * 1.0)) < 25, cprScore(Array.from({ length: 10 }, (_, i) => i * 1.0)));
check('CPR too few taps', cprScore(beat(3)) < 40, cprScore(beat(3)));
// whole shifts: perfect vs terrible
const play = (good) => {
  seed = 11; const plan = shiftPlan(2), pk = pickCases(cases, plan.patients, rng), scores = pk.map(c => patientScore(c, good ? { diag: c.answer, treat: 100, dispo: c.dispo, secs: 30, par: 60 } : { diag: (c.answer + 1) % c.options.length, treat: 20, dispo: c.dispo === 'home' ? 'ward' : 'home', secs: 200, par: 60 }));
  return shiftResult({ scores, planned: plan.patients, orderFaults: good ? 0 : 2, deteriorated: good ? 0 : 1, level: 2 });
};
const g = play(true), b = play(false); console.log(' good shift', g, '\n bad shift', b);
check('good play = 3 stars', g.stars === 3 && g.pay > b.pay);
check('bad play = 1 star, no crash', b.stars === 1 && b.pay >= 0 && b.tips === 0);
check('nobody treated = 0 stars', shiftResult({ scores: [], planned: 5, orderFaults: 0, deteriorated: 0, level: 1 }).stars === 0);
check('red sent home loses dispo points', patientScore(cases.find(c => c.urgency === 'red'), { diag: cases.find(c => c.urgency === 'red').answer, treat: 100, dispo: 'home', secs: 1, par: 60 }) <= 80);
console.log(ok ? '\nALL PASS' : '\nSOME FAILED'); process.exit(ok ? 0 : 1);

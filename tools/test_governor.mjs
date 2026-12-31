// The frame-rate governor: steps down when slow, recovers, and leaves the picture alone when a step does not help.
globalThis.document = { hidden: false }; globalThis.innerWidth = globalThis.innerHeight = 100;
const { Governor } = await import('../render/governor.js');
let bad = 0; const ok = (c, n) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) bad++; };
const make = () => new Governor({ renderer: { shadowMap: {}, setPixelRatio(){}, setSize(){} }, sun: {}, maxRatio: 1.25 });
const run = (g, cost, windows) => { for (let i = 0; i < 45 * windows; i++) g.tick(cost(g), 0, 0); };
let g = make(); run(g, () => 20, 30); ok(g.ratio === 1.25 && g.reach === 1, 'fast device keeps full quality');
g = make(); run(g, g => 20 + 40 * g.ratio * g.ratio, 40); ok(g.ratio < 1 && 20 + 40 * g.ratio ** 2 < 40, `slow fill rate: sharpness drops to ${g.ratio.toFixed(2)}`);
g = make(); run(g, () => 45, 200); ok(g.ratio > 1.05 && g.reach === 1, 'processor-bound: picture is not blurred for nothing');
g = make(); run(g, () => 33.4, 200); ok(g.ratio === 1.25, '30 fps cap (battery saver) is left alone');
g = make(); run(g, g => 20 + 40 * g.ratio * g.ratio, 40); const low = g.ratio; run(g, () => 12, 120); ok(g.ratio > low, 'recovers when there is time to spare');
g = make(); for (let i = 0; i < 500; i++) g.tick(900, 0, 0); ok(g.ratio === 1.25, 'background pauses are ignored');
const lit = () => { const g = make(); g.look = { full: true, rest: false }; return g; };
g = lit(); run(g, () => 20, 30); ok(!g.look.rest, 'fast device keeps the light effects');
g = lit(); for (let i = 0; i < 20; i++) g.tick(400, 0, 0); ok(g.look.rest && g.ratio === g.min, 'no graphics card: light effects go at once');
g = lit(); run(g, g => 15 + 20 * g.ratio + (g.look.rest ? 0 : 25), 60); ok(g.look.rest, 'light effects go when sharpness was not enough');
g = lit(); run(g, () => 60, 200); ok(!g.look.rest, 'processor-bound: light effects come back');
console.log(bad ? 'FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);

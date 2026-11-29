import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json')); const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 900, height: 600 } })).newPage();
await p.goto('http://localhost:8787/?play=1'); await p.waitForFunction(() => window.__game?.ready && __game.mode === 'walk', null, { timeout: 300000 });
await p.evaluate(() => { const d = __game.interact.doors.find(d => d.job.meta.id === 'driver'); __game.acceptJob(d.job); __game.player.place(d.door.x, d.door.z, 0); }); await sleep(1500);
await p.keyboard.press('KeyE'); await sleep(3000); await p.evaluate(() => { __job.accept(); const W = __job.world, orig = W.walls; W.dbg = null; W.walls = (x, z) => { const r = orig(x, z); if (r && !W.dbg) W.dbg = { x, z, r, bh: W.bh(x, z), refY: W.refY, v: __job.S.speedKmh, hasTraffic: !!W.traffic, hit: W.hitTraffic ? { wx: W.hitTraffic.wx, wz: W.hitTraffic.wz } : null }; return r; }; });
for (let i = 0; i < 120; i++){ const r = await p.evaluate(() => { __job.advance(2); return { c: __job.S.crashes, d: __job.world.dbg, ph: __job.S.phase }; }); if (r.d || r.ph === 'done'){ console.log(i * 2, JSON.stringify(r)); break; } }
await b.close();

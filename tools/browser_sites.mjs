// Screenshots of the three dressed entrances and streets (day + night). node tools/browser_sites.mjs
import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path';
const BASE = process.argv.find(a => a.startsWith('http')) ?? 'http://localhost:8787/';      // another copy of the site: give its address
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json')); const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage(); const errs = [], logs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if (/^\[sites\]/.test(t)) logs.push(t); if (m.type() === 'error' && !/404|favicon/.test(t)) errs.push(t.slice(0, 300)); if (/\[sites\]/.test(t) && m.type() === 'warning') errs.push(t); });
await p.goto(BASE + '?style=classic', { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction(() => window.__life?.sites, null, { timeout: 400000 });
for (const [name, night] of [['hospital', false], ['hospital', true], ['sentral', false], ['alor', false], ['alor', true]]){
  await p.evaluate(([n, nt]) => { __kl.setNight(nt); const g = __life; let x, z, yaw;
    if (n === 'alor'){ const r = g.roadsForMap.find(w => w.n === 'Jalan Alor' && w.p.length >= 6), m = (r.p.length / 4 | 0) * 2; x = r.p[m]; z = r.p[m + 1]; yaw = Math.atan2(r.p[m + 2] - r.p[m], r.p[m + 3] - r.p[m + 1]) + Math.PI; }
    else { const d = g.doors[n === 'hospital' ? 'hospital' : 'taxi']; x = d.x + d.nx * 14 + d.nz * 6; z = d.z + d.nz * 14 - d.nx * 6; yaw = Math.atan2(d.nx, d.nz); }
    __kl.setView(x, __kl.groundAt(x, z) + 1.7, z, yaw, 0); }, [name, night]); await sleep(5500);
  await p.screenshot({ path: path.join(OUT, `site_${name}${night ? '_night' : ''}.png`), timeout: 180000 }); console.log('shot', name, night);
}
console.log(logs.join('\n')); console.log('errors:', errs.length ? errs.slice(0, 5) : 'none'); await b.close();

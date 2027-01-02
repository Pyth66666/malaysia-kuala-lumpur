import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const BASE = process.argv.find(a => a.startsWith('http')) ?? 'http://localhost:8787/';      // another copy of the site: give its address
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json')); const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|favicon/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.goto(BASE + '?style=classic', { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction(() => window.__life?.street, null, { timeout: 400000 });
await p.evaluate(() => { const r = __life.roadsForMap.find(w => w.n === 'Jalan Stesen Sentral 5'); __kl.setView(r.p[0], __kl.groundAt(r.p[0], r.p[1]) + 1.7, r.p[1], 0.6, 0); }); await sleep(3000);
for (const [n, mode, night] of [['clear', 'clear', false], ['rain', 'rain', false], ['rain_night', 'rain', true], ['dusk', 'dusk', false]]){
  await p.evaluate(([m, nt]) => { __life.weather.setMode('clear'); __kl.setNight(nt); __life.weather.setMode(m); __life.weather.k = m === 'rain' ? 1 : 0; }, [mode, night]); await sleep(4500);
  await p.screenshot({ path: path.join(OUT, `wx_${n}.png`), timeout: 180000 }); console.log('shot', n, JSON.stringify(await p.evaluate(() => ({ wet: __life.weather.uWet.value, rain: __life.weather.rain.visible, calls: __kl.renderer.info.render.calls }))));
}
console.log('errors:', errs.length ? errs.slice(0, 5) : 'none'); await b.close();

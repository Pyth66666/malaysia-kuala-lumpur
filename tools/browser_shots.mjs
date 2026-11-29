// Street-level screenshots at fixed spots + renderer stats. node tools/browser_shots.mjs <tag> [phone] [night]
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = process.argv[2] || 'x', phone = process.argv.includes('phone'), night = process.argv.includes('night');
const SPOTS = [['ampang', -160, 210, 0.2], ['bukitbintang', -78, 1214, 1.0], ['petaling', null, null, null, 'Jalan Petaling'], ['alor', null, null, null, 'Jalan Alor'], ['sentral', null, null, null, 'Jalan Stesen Sentral 5'], ['hangtuah', null, null, null, 'Jalan Hang Tuah']];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 800, height: 500 }, hasTouch: phone, isMobile: phone });
const p = await ctx.newPage(); const errors = [], logs = [];
p.on('console', m => { const t = m.text(); if (/^\[(ground|street|buildings|detail)\]/.test(t)) logs.push(t); if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver|CONTEXT_LOST|favicon|404/.test(t)) errors.push(t); });
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
await p.goto('http://localhost:8787/?play=1', { waitUntil: 'commit', timeout: 120000 });
await p.waitForFunction(() => window.__game?.ready && __game.mode === 'walk', null, { timeout: 400000 }); await sleep(2000);
if (night) await p.evaluate(() => __kl.setNight(true));
for (let [n, x, z, yaw, street] of SPOTS){
  if (street){ const r = await p.evaluate(st => { const w = __game.roadsForMap.find(w => w.n === st && w.p.length >= 6); if (!w) return null; const m = (w.p.length / 4 | 0) * 2; const dx = w.p[m + 2] - w.p[m], dz = w.p[m + 3] - w.p[m + 1]; return [w.p[m], w.p[m + 1], Math.atan2(dx, dz)]; }, street); if (!r){ console.log('no street', street); continue; } [x, z, yaw] = [r[0], r[1], r[2] + Math.PI]; }
  await p.evaluate(([x, z, yaw]) => { __game.player.place(x, z, 0); __game.player.camYaw = yaw; __game.player.camPitch = 0.2; }, [x, z, yaw]); await sleep(6000);
  const f = path.join(OUT, `${tag}_${n}${phone ? '_phone' : ''}${night ? '_night' : ''}.png`); await p.screenshot({ path: f, timeout: 180000 }); console.log('shot', f);
}
console.log(JSON.stringify(await p.evaluate(() => { const i = __kl.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, fps: __kl.getState().fps }; })));
console.log(logs.join('\n')); console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 8).join('\n') : 'none'); await b.close();

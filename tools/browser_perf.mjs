// Triangle + draw-call counts per quality tier at fixed street spots (the machine's own fps is too low to judge, so counts are the metric).
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const BASE = process.argv.find(a => a.startsWith('http')) ?? 'http://localhost:8787/';      // another copy of the site: give its address
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phone = process.argv.includes('phone');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 800, height: 500 }, hasTouch: phone, isMobile: phone });
const p = await ctx.newPage(); const errors = [];
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|favicon/.test(m.text())) errors.push(m.text()); });
await p.goto(BASE + '?style=classic', { waitUntil: 'commit', timeout: 120000 });
await p.waitForFunction(() => window.__life?.street, null, { timeout: 400000 }); await sleep(2000);
const SPOTS = { ampang: [-160, 210], bukitbintang: [-78, 1214], chinatown: [-1700, 1500], sentral: [-2800, 2560] };
const rows = [];
for (const q of ['low', 'medium', 'high']){
  await p.evaluate(q => __life.setQuality(q), q); await sleep(1500);
  for (const [n, [x, z]] of Object.entries(SPOTS)){
    await p.evaluate(([x, z]) => { __kl.setView(x, __kl.groundAt(x, z) + 1.7, z, 0, 0); }, [x, z]); await sleep(5000);
    const r = await p.evaluate(() => { const i = __kl.renderer.info; return { calls: i.render.calls, tris: i.render.triangles, geoms: i.memory.geometries, tex: i.memory.textures, lod: __life.lod.stats() }; });
    rows.push({ q, spot: n, ...r }); console.log(q.padEnd(7), n.padEnd(13), 'draw calls', String(r.calls).padStart(4), ' triangles', String(r.tris).padStart(8), ' textures', r.tex, JSON.stringify(r.lod));
  }
  if (q === 'low') await p.screenshot({ path: path.join(OUT, `perf_low${phone ? '_phone' : ''}.png`), timeout: 180000 });
}
console.log('first-load size (gzip) of data files:'); for (const f of ['kl_scene.bin', 'kl_terrain.bin', 'kl_roads.json', 'kl_places.json', 'kl_buildings.json', 'kl_scene_meta.json']){ const zlib = await import('node:zlib'); const buf = fs.readFileSync(new URL('../data/' + f, import.meta.url)); console.log(' ', f.padEnd(22), (buf.length / 1048576).toFixed(2) + ' MB raw', (zlib.gzipSync(buf).length / 1048576).toFixed(2) + ' MB gzip'); }
console.log('errors:', errors.length ? errors.slice(0, 6) : 'none'); await b.close();

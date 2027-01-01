// Which meshes cost the most triangles right now (instanced meshes counted x instances). node tools/browser_tris.mjs [low|medium|high]
import { createRequire } from 'node:module'; import os from 'node:os'; import path from 'node:path';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json')); const { chromium } = require('playwright');
const q = process.argv[2] || 'low', sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 600, height: 400 } })).newPage();
await p.goto('http://localhost:8787/?style=classic', { waitUntil: 'commit', timeout: 120000 }); await p.waitForFunction(() => window.__life?.street, null, { timeout: 400000 });
await p.evaluate(q => __life.setQuality(q), q); await p.evaluate(() => __kl.setView(-160, __kl.groundAt(-160, 210) + 1.7, 210, 0, 0)); await sleep(5000);
const r = await p.evaluate(() => { const rows = new Map(); let total = 0; __kl.scene.traverse(o => { if (!o.isMesh || !o.visible) return; let v = true, par = o; while (par){ if (!par.visible) v = false; par = par.parent; } if (!v) return; const g = o.geometry, n = (g.index ? g.index.count : g.getAttribute('position').count) / 3 * (o.isInstancedMesh ? o.count : 1); let path = [], q = o; while (q){ if (q.name) path.push(q.name); q = q.parent; } const key = (path[0] || o.type) + (o.isInstancedMesh ? ' [instanced]' : ''); rows.set(key, (rows.get(key) || 0) + n); total += n; }); return { total: Math.round(total), top: [...rows.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ': ' + Math.round(v)), rendererTris: __kl.renderer.info.render.triangles, shadows: __kl.renderer.shadowMap.enabled }; });
console.log(q, JSON.stringify(r, null, 1)); await b.close();

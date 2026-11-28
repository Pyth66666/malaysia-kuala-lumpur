// Map + accept-teleports test, with screenshots. node tools/browser_map.mjs [phone]
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phone = process.argv.includes('phone');
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 1100, height: 760 }, hasTouch: phone, isMobile: phone });
const p = await ctx.newPage(); const errors = [];
p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver|CONTEXT_LOST|favicon/.test(m.text())) errors.push(m.text()); });
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
const shot = async n => { const f = path.join(OUT, 'map_' + n + (phone ? '_phone' : '') + '.png'); await p.screenshot({ path: f }); console.log('shot', f); };
await p.goto('http://localhost:8787/?play=1', { waitUntil: 'commit', timeout: 120000 });
await p.waitForFunction(() => window.__game?.ready && __game.mode === 'walk', null, { timeout: 300000 }); await sleep(1500);
const st = () => p.evaluate(() => ({ pos: __game.player.pos.toArray().map(v => +v.toFixed(1)), active: __game.activeJob?.meta.id, busy: __game.busy, phoneOpen: __game.phone.open, prompt: document.getElementById('gPrompt').style.display }));
console.log('start', await st());
await p.keyboard.press('KeyP'); await sleep(500); await p.keyboard.press('Digit2'); await sleep(900); await shot('1_map_start');
// tap the doctor icon via the list, then accept & teleport from the map card
const row = await p.$('#gMap .g-row span'); console.log('list rows:', (await p.$$('#gMap .g-row')).length);
await (await p.$$('#gMap .g-row'))[0].click(); await sleep(700); await shot('2_job_selected');
const before = await st();
await p.click('#gMap .g-card .g-go:not(.sec)'); await sleep(2500);
const after = await st(); const door = await p.evaluate(() => { const d = __game.interact.doors.find(d => d.job === __game.activeJob).door; return [+d.x.toFixed(1), +d.z.toFixed(1)]; });
console.log('before', before.pos, '-> after', after.pos, 'door', door, 'dist to door', +Math.hypot(after.pos[0] - door[0], after.pos[2] - door[1]).toFixed(1), 'prompt', after.prompt, 'phone closed', !after.phoneOpen);
await sleep(1500); await shot('3_after_teleport');
await p.keyboard.press('KeyP'); await sleep(500); await p.keyboard.press('Digit2'); await sleep(900); await shot('4_map_at_job');
// zoom + pan
await p.click('#gMap button[title="Zoom out"]'); await p.click('#gMap button[title="Zoom out"]'); await sleep(500); await shot('5_zoomed_out');
await p.click('#gMap button[title="Show all jobs"]'); await sleep(500); await shot('6_all_jobs');
const cv = await (await p.$('#gMap canvas')).boundingBox(); await p.mouse.click(cv.x + cv.width * 0.3, cv.y + cv.height * 0.3); await sleep(600);
console.log('waypoint set:', await p.evaluate(() => !!__game.waypoint && !!__game.routeInfo)); await shot('7_waypoint');
console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 10).join('\n') : 'none'); await b.close();

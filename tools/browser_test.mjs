// Browser test for the game layer. Usage: node tools/browser_test.mjs [p1|shots]   (server must run on :8787)
// Uses Playwright from the teardown skill install.
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mode = process.argv[2] || 'p1';
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const phoneSize = process.argv.includes('phone');
const ctx = await browser.newContext({ viewport: phoneSize ? { width: 375, height: 812 } : { width: 1100, height: 700 }, hasTouch: phoneSize, isMobile: phoneSize });
const page = await ctx.newPage(); const errors = [];
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver|CONTEXT_LOST/.test(m.text())) errors.push(m.type() + ': ' + m.text()); });
page.on('response', r => { if (r.status() >= 400) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
const shot = async n => { const f = path.join(OUT, n + (phoneSize ? '_phone' : '') + '.png'); await page.screenshot({ path: f }); console.log('shot', f); };
await page.goto('http://localhost:8787/?play=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__game.ready && window.__game.mode === 'walk', null, { timeout: 240000 });
await sleep(4000);
const st = () => page.evaluate(() => ({ mode: __game.mode, pos: __game.player.pos.toArray().map(v => +v.toFixed(1)), money: __game.state.money, fps: __kl.getState().fps, route: !!__game.routeInfo, active: __game.activeJob?.meta.id, prompt: document.getElementById('gPrompt').style.display }));
console.log('start', await st()); await shot('1_street');
// phone
await page.keyboard.press('KeyP'); await sleep(600); await shot('2_phone_jobs');
const open = await page.evaluate(() => __game.phone.open); console.log('phone open:', open);
await page.click('#gPhone .screen button.g-go'); await sleep(800); await shot('3_accepted'); console.log('after accept', await st());
await page.keyboard.press('Digit2'); await sleep(500); await shot('4_map');
await page.keyboard.press('Escape'); await sleep(400);
// walk to the door by script: teleport next to it then walk in
const door = await page.evaluate(() => { const d = __game.interact.doors[0].door; __game.player.place(d.x + d.nx * 8, d.z + d.nz * 8, 0); return d; });
await sleep(2500); await page.evaluate(() => { const d = __game.interact.doors[0].door, p = __game.player; p.camYaw = Math.atan2(p.pos.x - d.x, p.pos.z - d.z) + 0.0; p.camPitch = 0.5; }); await sleep(2500); await shot('5_near_door'); console.log('near door', await st());
await page.evaluate(() => { const d = __game.interact.doors[0].door; __game.player.place(d.x, d.z, 0); }); await sleep(1500); console.log('at door', await st());
await page.keyboard.press('KeyE'); await sleep(1800); console.log('after E', await st()); await shot('6_job2d');
for (let i = 0; i < 40; i++){ await page.evaluate(() => window.__job && window.__job.press()); await sleep(250); if (!(await page.evaluate(() => !!window.__job))) break; }
await page.waitForSelector('#gResult .g-card', { state: 'visible', timeout: 60000 }); await sleep(800); await shot('7_results');
const before = await page.evaluate(() => __game.state.money); await page.click('#gResult button'); await sleep(2500);
console.log('after job', await st(), 'money before continue', before); await shot('8_back_on_street');
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kllife.save')).money); console.log('saved money', saved);
console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 15).join('\n') : 'none');
await browser.close();

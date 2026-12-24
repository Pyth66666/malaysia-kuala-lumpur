// Browser test: doctor job played twice (good = 3 stars, bad = 1 star). node tools/browser_doctor.mjs [phone]
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const OUT = path.join(os.tmpdir(), 'kl_shots'); fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const phone = process.argv.includes('phone');
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: process.env.GPU ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 1100, height: 700 }, hasTouch: phone, isMobile: phone });
const page = await ctx.newPage(); const errors = [];
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver|CONTEXT_LOST|favicon/.test(m.text())) errors.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push('HTTP ' + r.status() + ' ' + r.url()); });
const tag = phone ? '_phone' : '';
const shot = async n => { const f = path.join(OUT, 'doc_' + n + tag + '.png'); await page.screenshot({ path: f }); console.log('shot', f); };
await page.goto('http://localhost:8787/?play=1' + (process.env.CITY ? '&city=' + process.env.CITY : ''), { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__game && window.__game.ready && window.__game.mode === 'walk', null, { timeout: 300000 });
await sleep(1500);
console.log('doctor door OSM:', await page.evaluate(() => { const d = __game.interact.doors.find(d => d.job.meta.id === 'doctor'); return { osm: d.job.meta.place.osmId, site: [d.job.meta.place.x, d.job.meta.place.z], door: [+d.door.x.toFixed(1), +d.door.z.toFixed(1)], snappedToOutline: d.door.snap }; }));

async function shift(good, n){
  await page.evaluate(() => { const d = __game.interact.doors.find(d => d.job.meta.id === 'doctor'); __game.acceptJob(d.job); __game.player.place(d.door.x, d.door.z, 0); });
  await sleep(1500); await shot(n + '_0door'); await page.keyboard.press('KeyE'); await sleep(2500); await shot(n + '_1title');
  await page.click('#dStart'); await sleep(800); await shot(n + '_2queue');
  for (let guard = 0; guard < 300; guard++){
    const st = await page.evaluate(() => window.__job && window.__job.state()); if (!st || st.over) break;
    if (st.cur){
      const cur = st.cur;
      if (good){ for (const t of ['thermometer', 'stethoscope']) if (!cur.clues.includes(t)){ const b = await page.$(`.dtool[data-tool=${t}]`); if (b && await b.isEnabled()){ await b.click(); await sleep(3500); } } }
      const view = await page.evaluate(() => ({ diag: !!document.querySelector('.ddiag'), give: !!document.querySelector('.dgive'), disp: !!document.querySelector('.ddispo'), next: !!document.querySelector('#dNext') }));
      if (view.diag){ const i = good ? cur.answer : (cur.answer + 1) % 4; if (guard < 6) await shot(n + '_3exam'); await page.click(`.ddiag[data-i="${i}"]`); await sleep(500); continue; }
      const mg = await page.evaluate(() => window.__job.state().mg);
      if (view.give){ await page.click(good ? `.dgive[data-give=${cur.treat.give}]` : '.dgive[data-give=icepack]'); await sleep(400); continue; }
      if (mg === 'stitches'){
        const box = await page.evaluate(() => { const m = window.__job.S.mg, r = m.canvas.getBoundingClientRect(); return { path: m.path, r: [r.left, r.top, r.width, r.height], W: m.W, H: m.H }; });
        const pt = q => [box.r[0] + q[0] / box.W * box.r[2], box.r[1] + q[1] / box.H * box.r[3]];
        if (guard < 10) await shot(n + '_4stitch'); const pts = good ? box.path : box.path.slice(0, 6).map(q => [q[0], q[1] + 90]);
        await page.mouse.move(...pt(pts[0])); await page.mouse.down(); for (const q of pts) await page.mouse.move(...pt(q)); await page.mouse.up(); await sleep(600); continue;
      }
      if (mg === 'injection'){ if (good){ for (let k = 0; k < 600; k++){ const near = await page.evaluate(() => { const m = window.__job.S.mg; return m && Math.abs(m.pos() - m.c) < m.hw * 0.4; }); if (near){ await page.keyboard.press('Space'); break; } await sleep(8); } } else await page.keyboard.press('Space'); await sleep(900); continue; }
      if (mg === 'cpr'){ for (let k = 0; k < 10; k++){ await page.keyboard.press('Space'); await sleep(good ? 545 : 1300); } await sleep(900); continue; }
      if (view.disp){ await page.click(good ? `.ddispo[data-d=${cur.dispo}]` : `.ddispo[data-d=${cur.dispo === 'home' ? 'ward' : 'home'}]`); await sleep(400); await shot(n + '_5after'); continue; }
      if (view.next){ await page.click('#dNext'); await sleep(300); continue; }
    }
    const list = await page.$$('.dpat'); if (list.length){ if (!good && list.length > 1) await list[list.length - 1].click(); else await list[0].click(); await sleep(400); continue; }
    const nx = await page.$('#dNext'); if (nx){ await nx.click(); continue; }
    await sleep(1000);
  }
  await page.waitForSelector('#gResult .g-card', { state: 'visible', timeout: 120000 }); await sleep(600); await shot(n + '_6results');
  console.log(n, 'result:', (await page.textContent('#gResult .g-card')).replace(/\s+/g, ' ')); await page.click('#gResult button'); await sleep(2500);
  console.log(n, 'after:', await page.evaluate(() => ({ mode: __game.mode, money: __game.state.money, doc: __game.state.s.jobs.doctor })));
}
if (!process.argv.includes('bad')) await shift(true, 'good'); if (!process.argv.includes('good')) await shift(false, 'bad');
console.log('saved:', await page.evaluate(() => JSON.parse(localStorage.getItem('kllife.save')).stats));
console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 12).join('\n') : 'none');
await browser.close();

// On-foot controls test. Steps game.input + player.update with a fixed dt so it does not depend on the slow headless fps.
import { createRequire } from 'node:module';
import os from 'node:os'; import path from 'node:path';
const require = createRequire(path.join(os.homedir(), '.claude/skills/teardown/package.json'));
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
await p.goto('http://localhost:8787/?play=1', { waitUntil: 'commit', timeout: 120000 });
await p.waitForFunction(() => window.__game?.ready && __game.mode === 'walk', null, { timeout: 300000 }); await sleep(1500);
const out = await p.evaluate(() => {
  const g = __game, pl = g.player, inp = g.input, res = {};
  const fwd = () => [-Math.sin(pl.camYaw), -Math.cos(pl.camYaw)];
  const run = (keys, secs) => { for (const k of keys) inp.held.add(k); const a = { x: pl.pos.x, z: pl.pos.z, yaw: pl.camYaw, pitch: pl.camPitch, f: fwd() };
    for (let i = 0; i < secs * 60; i++){ inp.poll(); pl.update(1 / 60); } for (const k of keys) inp.held.delete(k); inp.poll();
    const d = [pl.pos.x - a.x, pl.pos.z - a.z]; return { moved: +Math.hypot(...d).toFixed(2), alongForward: +(d[0] * a.f[0] + d[1] * a.f[1]).toFixed(2), dYaw: +(pl.camYaw - a.yaw).toFixed(2), dPitch: +(pl.camPitch - a.pitch).toFixed(2), heading: +pl.heading.toFixed(2), wantHeading: +Math.atan2(d[0], d[1]).toFixed(2) }; };
  // find a clear direction (no buildings): the street near spawn
  let best = null; for (const yaw of [0, 1.57, 3.14, -1.57, 0.8, 2.4, -0.8, -2.4]){ pl.place(-160, 210, 0); pl.camYaw = yaw; const r = run(['KeyW'], 1.2); if (!best || r.moved > best.r.moved) best = { yaw, r }; }
  const setup = () => { pl.place(-160, 210, 0); pl.camYaw = best.yaw; pl.camPitch = 0.28; };
  setup(); res.clearHeadingYaw = best.yaw;
  setup(); res.W_walk = run(['KeyW'], 1.5);
  setup(); res.S_back = run(['KeyS'], 1.5);
  setup(); res.W_shiftRun = run(['KeyW', 'ShiftLeft'], 1.5);
  setup(); res.D_strafeRight = run(['KeyD'], 1);
  setup(); res.A_strafeLeft = run(['KeyA'], 1);
  setup(); res.ArrowRight_turn = run(['ArrowRight'], 0.8);
  setup(); res.ArrowLeft_turn = run(['ArrowLeft'], 0.8);
  setup(); res.ArrowUp_pitch = run(['ArrowUp'], 0.5);
  setup(); res.Q_turn = run(['KeyQ'], 0.5);
  setup(); res.E_turn = run(['KeyE'], 0.5);
  return res;
});
console.log(JSON.stringify(out, null, 1));
// real mouse drag on the canvas
const d = await p.evaluate(() => ({ y: __game.player.camYaw, p: __game.player.camPitch }));
await p.mouse.move(500, 300); await p.mouse.down(); await p.mouse.move(650, 300, { steps: 8 }); await p.mouse.move(650, 380, { steps: 8 }); await p.mouse.up(); await sleep(300);
const e = await p.evaluate(() => ({ y: __game.player.camYaw, p: __game.player.camPitch }));
console.log('mouse drag right 150px, down 80px ->', { dYaw: +(e.y - d.y).toFixed(2), dPitch: +(e.p - d.p).toFixed(2) });
await b.close();

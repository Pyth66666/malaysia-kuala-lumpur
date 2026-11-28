// Placeholder 2D job used to prove the loop (phone -> route -> door -> fade -> 2D -> results -> save).
// Tap (or press Space/Enter) on the coins as they pop up. 3 stars = 8+ of 10 caught.
export const meta = { id: 'test', title: 'Coin Catcher (test)', icon: '🪙', difficulty: 1, minLevel: 1, payRange: [5, 15],
  place: { name: 'Persiaran Petronas test booth', x: -91.2, z: 312.4, osmId: null } };

export async function play(ctx){
  const { root, level, rng, audio, input } = ctx;
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); root.append(cv);
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = root.clientWidth * d; cv.height = root.clientHeight * d; }; fit(); addEventListener('resize', fit);
  const total = 10, life = Math.max(0.9, 1.8 - level * 0.12); let caught = 0, spawned = 0, coin = null, wait = 0.6, t = 0, paused = false, done = false;
  const press = px => { if (paused || done || !coin) return; const d = Math.hypot(px[0] - coin.x, px[1] - coin.y); if (d < coin.r * 1.6){ caught++; coin = null; audio.coin(); wait = 0.35; } else audio.bad(); };
  const pd = e => { const r = cv.getBoundingClientRect(); press([(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]); };
  const kd = e => { if (e.code === 'Escape') paused = !paused; if (e.code === 'Space' || e.code === 'Enter') if (coin) press([coin.x, coin.y]); };
  cv.addEventListener('pointerdown', pd); addEventListener('keydown', kd);
  ctx.__test = { press: () => coin && press([coin.x, coin.y]), state: () => ({ caught, spawned, coin: !!coin }) };    // lets scripted tests play it
  window.__job = ctx.__test;
  await new Promise(res => {
    let last = performance.now();
    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!paused) t += dt;
      x.fillStyle = '#1b2b3d'; x.fillRect(0, 0, cv.width, cv.height);
      if (!paused && !done){
        if (coin){ coin.age += dt; if (coin.age > life){ coin = null; wait = 0.35; audio.bad(); } }
        else { wait -= dt; if (wait <= 0){ if (spawned >= total){ done = true; setTimeout(res, 600); } else { spawned++; coin = { x: cv.width * (0.15 + rng() * 0.7), y: cv.height * (0.25 + rng() * 0.55), r: Math.min(cv.width, cv.height) * 0.07, age: 0 }; } } }
      }
      if (coin){ const k = 1 - coin.age / life; x.fillStyle = '#ffc233'; x.strokeStyle = '#6b4a00'; x.lineWidth = 6; x.beginPath(); x.arc(coin.x, coin.y, coin.r * (0.7 + 0.3 * k), 0, 7); x.fill(); x.stroke(); x.fillStyle = '#6b4a00'; x.font = `bold ${coin.r}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RM', coin.x, coin.y); }
      x.fillStyle = '#f4f1e8'; x.font = `bold ${Math.round(cv.height * 0.04)}px system-ui`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(`Caught ${caught}/${total}`, 20, 20);
      x.textAlign = 'center'; x.fillText(paused ? 'PAUSED (Esc)' : 'Tap the coins! (Space also works)', cv.width / 2, cv.height - cv.height * 0.07);
      if (!done || t < 1e9) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  removeEventListener('keydown', kd); removeEventListener('resize', fit); window.__job = null;
  const stars = caught >= 8 ? 3 : caught >= 5 ? 2 : caught >= 1 ? 1 : 0;
  return { pay: caught * (1 + level * 0.2), tips: stars === 3 ? 3 : 0, xp: 20 + caught * 5, stars, notes: caught < total ? 'Watch the shrinking ring: coins vanish faster at higher levels.' : 'Flawless!' };
}

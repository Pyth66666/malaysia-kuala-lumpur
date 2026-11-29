// Doctor job: pure game logic (no DOM) so scoring and case selection are testable in Node.
export const URG = { red: 0, yellow: 1, green: 2 };
export const TOOLS = [
  { id: 'thermometer', label: 'Thermometer', secs: 4, icon: '🌡' }, { id: 'stethoscope', label: 'Stethoscope', secs: 6, icon: '🩺' },
  { id: 'xray', label: 'X-ray', secs: 10, icon: '🩻' }, { id: 'blood', label: 'Blood test', secs: 12, icon: '🧪' },
];
export const GIVE = { bandage: 'Bandage', drip: 'Drip', medicine: 'Medicine', cast: 'Cast', icepack: 'Ice pack' };
export const DISPO = [{ id: 'home', label: 'Send home' }, { id: 'ward', label: 'Admit to ward' }, { id: 'surgery', label: 'Surgery' }];

export function shiftPlan(level){ return { patients: Math.min(8, 4 + Math.floor(level / 2) + (level > 1 ? 1 : 0)), arriveEvery: Math.max(14, 26 - level * 2), limit: 300 + level * 10, redPatience: Math.max(45, 80 - level * 5) }; }

// choose n distinct cases with at least one red (if n >= 4) and one green; rng() in [0,1)
export function pickCases(cases, n, rng){
  const pool = cases.slice(), out = [];
  const take = pred => { const c = pool.filter(pred); if (!c.length) return; const k = c[Math.floor(rng() * c.length)]; pool.splice(pool.indexOf(k), 1); out.push(k); };
  if (n >= 4){ take(c => c.urgency === 'red'); take(c => c.urgency === 'green'); }
  while (out.length < n && pool.length) take(() => true);
  for (let i = out.length - 1; i > 0; i--){ const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// ----- treatment mini-game scores (0..100)
// stitches: path = [[x,y]...] (even spacing), trace = pointer samples. Score = coverage of the path x accuracy.
export function stitchScore(path, trace, radius = 20){
  if (!path.length || !trace.length) return 0;
  let covered = 0, dev = 0, dn = 0;
  for (const p of path){ let d = 1e9; for (const t of trace) d = Math.min(d, Math.hypot(p[0] - t[0], p[1] - t[1])); if (d <= radius) covered++; }
  for (const t of trace){ let d = 1e9; for (const p of path) d = Math.min(d, Math.hypot(p[0] - t[0], p[1] - t[1])); dev += Math.min(d, radius * 2); dn++; }
  const cov = covered / path.length, acc = 1 - Math.min(1, dev / dn / (radius * 1.5));
  return Math.round(100 * cov * (0.4 + 0.6 * acc));
}
// injection: needle position 0..1, green zone centre c and half-width hw
export function needleScore(pos, c, hw){ const d = Math.abs(pos - c); return d <= hw ? Math.round(100 - 25 * d / hw) : Math.max(0, Math.round(60 - (d - hw) * 300)); }
// CPR: tap times in seconds. Good interval is 0.5-0.6 s (100-120 per minute).
export function cprScore(taps, need = 10){
  if (taps.length < 2) return 0; let good = 0;
  for (let i = 1; i < taps.length; i++){ const d = taps[i] - taps[i - 1]; if (d >= 0.45 && d <= 0.65) good++; }
  const rate = (taps.length - 1) / (taps[taps.length - 1] - taps[0]) * 60, done = Math.min(1, taps.length / need);
  return Math.round(100 * (good / (need - 1)) * 0.8 * done + (rate >= 100 && rate <= 120 ? 20 * done : 0));
}
export function giveScore(c, item){ return c.treat.give === item ? 100 : 25; }

// ----- patient + shift scoring
export function patientScore(c, r){      // r = {diag, treat (0..100), dispo, secs, par}
  const d = r.diag === c.answer ? 40 : 0, t = Math.round((r.treat ?? 0) * 0.3), p = r.dispo === c.dispo ? 20 : (c.urgency === 'red' && r.dispo === 'home' ? 0 : 6);
  const sp = r.secs <= r.par ? 10 : r.secs <= r.par * 1.6 ? 5 : 0;
  return Math.min(100, d + t + p + sp);
}
export function shiftResult({ scores, planned, orderFaults, deteriorated, level }){
  const done = scores.length, sum = scores.reduce((a, b) => a + b, 0), avg = planned ? sum / planned : 0;   // untreated patients count as 0
  const adj = Math.max(0, avg - orderFaults * 6 - deteriorated * 8), stars = !done ? 0 : adj >= 78 ? 3 : adj >= 50 ? 2 : 1;
  const pay = Math.round(done * (4 + level * 0.6) * (0.4 + adj / 100) * 10) / 10, tips = stars === 3 ? Math.round(done * 1.2 * 10) / 10 : 0;
  let notes = 'Great triage. Keep reading the vitals first.';
  if (deteriorated) notes = 'A red patient waited too long. See the red (urgent) patients first.';
  else if (orderFaults) notes = 'You saw a less urgent patient while a red one was waiting.';
  else if (done < planned) notes = 'Some patients were not seen. Use fewer tests when the waiting room is full.';
  else if (avg < 70) notes = 'Check the clues before diagnosing: the X-ray and blood test settle close calls.';
  return { score: Math.round(adj), stars, pay, tips, xp: Math.round(30 + done * 14 + stars * 15), notes };
}

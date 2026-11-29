// Profile, money, XP, levels, stats, save/load with versioning + migration. Pure logic (no DOM) so it runs in Node tests.
export const SAVE_KEY = 'kllife.save', VERSION = 2;
export const JOB_IDS = ['driver', 'doctor', 'pizza', 'hawker', 'lrt', 'test'];
export const xpForLevel = L => Math.round(60 * Math.pow(L, 1.6));       // XP needed to go from level L to L+1
export function levelFromXp(xp){ let L = 1, rest = xp; while (rest >= xpForLevel(L)){ rest -= xpForLevel(L); L++; } return { level: L, into: rest, need: xpForLevel(L) }; }
export const ACHIEVEMENTS = [
  { id: 'first', title: 'First shift', test: s => s.stats.shifts >= 1 },
  { id: 'five', title: 'Five shifts', test: s => s.stats.shifts >= 5 },
  { id: 'rm500', title: 'Earned RM 500', test: s => s.stats.earned >= 500 },
  { id: 'star3', title: 'Perfect shift (3 stars)', test: s => s.stats.best3 >= 1 },
  { id: 'lvl3', title: 'Reach level 3 in any job', test: s => Object.values(s.jobs).some(j => levelFromXp(j.xp).level >= 3) },
];
const fresh = () => ({
  v: VERSION, money: 50, created: Date.now(), name: 'Player', home: null, spawn: { x: -160, z: 210 },
  jobs: Object.fromEntries(JOB_IDS.map(id => [id, { xp: 0, shifts: 0, stars: 0, rated: 0 }])),
  stats: { shifts: 0, earned: 0, spent: 0, best3: 0 }, history: [], achievements: [],
  owned: { clothes: ['default'], vehicles: [], upgrades: [], apartment: false }, look: { shirt: '#e0603a', pants: '#2b3a55' },
  settings: { quality: 'medium', lang: 'en', volume: 0.7 }, tutorial: false,
});
const MIGRATE = {
  1: s => { s.settings ??= { quality: 'medium', lang: 'en', volume: 0.7 }; s.tutorial ??= false; s.look ??= { shirt: '#e0603a', pants: '#2b3a55' }; s.v = 2; return s; },
};
export function migrate(s){
  if (!s || typeof s !== 'object' || typeof s.v !== 'number') return fresh();
  let n = 0; while (s.v < VERSION && MIGRATE[s.v] && n++ < 20) s = MIGRATE[s.v](s);
  if (s.v !== VERSION) return fresh();
  const f = fresh(); for (const k in f) if (!(k in s)) s[k] = f[k];            // fill any missing top-level fields
  for (const id of JOB_IDS) s.jobs[id] ??= { xp: 0, shifts: 0, stars: 0, rated: 0 };
  return s;
}
export class GameState {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)){ this.storage = storage; this.listeners = []; this.s = this.load(); }
  on(fn){ this.listeners.push(fn); }
  emit(){ for (const f of this.listeners) f(this.s); }
  load(){ try { const raw = this.storage?.getItem(SAVE_KEY); return raw ? migrate(JSON.parse(raw)) : fresh(); } catch { return fresh(); } }
  save(){ try { this.storage?.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch {} this.emit(); }
  get money(){ return this.s.money; }
  level(job){ return levelFromXp(this.s.jobs[job]?.xp ?? 0).level; }
  spend(n, why = ''){ if (n > this.s.money) return false; this.s.money = Math.round((this.s.money - n) * 100) / 100; this.s.stats.spent += n; this.s.history.unshift({ t: Date.now(), d: -n, why }); this.trim(); this.save(); return true; }
  // result = { pay, tips, xp, stars, notes } from a job. Returns {gained, levelUp, newAch}.
  finishShift(job, result, title = job){
    const pay = Math.max(0, Math.round((result.pay || 0) * 100) / 100), tips = Math.max(0, Math.round((result.tips || 0) * 100) / 100);
    const before = this.level(job), J = this.s.jobs[job] ??= { xp: 0, shifts: 0, stars: 0, rated: 0 };
    J.xp += Math.max(0, Math.round(result.xp || 0)); J.shifts++; if (result.stars){ J.stars += result.stars; J.rated++; }
    this.s.money = Math.round((this.s.money + pay + tips) * 100) / 100;
    this.s.stats.shifts++; this.s.stats.earned += pay + tips; if (result.stars === 3) this.s.stats.best3++;
    this.s.history.unshift({ t: Date.now(), d: pay + tips, why: title }); this.trim();
    const newAch = []; for (const a of ACHIEVEMENTS) if (!this.s.achievements.includes(a.id) && a.test(this.s)){ this.s.achievements.push(a.id); newAch.push(a.title); }
    this.save();
    return { gained: pay + tips, levelUp: this.level(job) > before ? this.level(job) : 0, newAch };
  }
  trim(){ if (this.s.history.length > 60) this.s.history.length = 60; }
  rating(job){ const J = this.s.jobs[job]; return J && J.rated ? J.stars / J.rated : 0; }
  exportJSON(){ return JSON.stringify(this.s, null, 1); }
  importJSON(text){ const o = JSON.parse(text); if (!o || typeof o.v !== 'number' || typeof o.money !== 'number') throw new Error('Not a KL Life save'); this.s = migrate(o); this.save(); }
  reset(){ this.s = fresh(); this.save(); }
}

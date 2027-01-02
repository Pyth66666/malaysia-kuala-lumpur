// The Places panel: type a name or tap a group, then go there at once or follow a line along the streets.
import { CITY } from './cities.js';
import { KINDS } from '../render/names.js';

const fold = s => /^[\x20-\x7e]*$/.test(s) ? s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ') : s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N} ]/gu, ' ');
// Malay and English words people type for a kind of place
const WORDS = { hospital: 'hospital kecemasan emergency', clinic: 'klinik clinic doktor doctor', police: 'balai polis police station ipd', fire: 'bomba fire station', shop: 'kedai shop', food: 'makan food restoran restaurant', bank: 'bank atm', fuel: 'petrol minyak stesen fuel', school: 'sekolah school', worship: 'masjid surau tokong gereja mosque temple church', gov: 'pejabat office', market: 'pasar market' };
export const fmt = d => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m';

export function placeItems(places, spots){
  const out = spots.map(s => ({ name: s.name, ...(Math.hypot((s.tx ?? s.x) - s.x, (s.tz ?? s.z) - s.z) > 250 ? { x: s.x, z: s.z } : { x: s.tx ?? s.x, z: s.tz ?? s.z }), spot: s, group: s.group ?? '', words: s.words ?? '' })), seen = new Map(); for (const i of out){ const f = fold(i.name); seen.has(f) ? seen.get(f).push(i) : seen.set(f, [i]); }
  for (const p of places){ if (!p.name || !KINDS[p.k]) continue; const f = fold(p.name); const same = seen.get(f); if (same?.some(i => Math.hypot(i.x - p.x, i.z - p.z) < 120)) continue; const sup = /supermarket|convenience/.test(p.tags?.shop ?? ''); out.push({ name: p.name, k: p.k, x: p.x, z: p.z, face: p.face, info: p.info, group: KINDS[p.k][0], words: (p.words ? p.words + ' ' : '') + (WORDS[p.k] ?? '') + (sup ? ' supermarket pasaraya kedai runcit' : '') + ' ' + (p.tags?.shop ?? '') + ' ' + (p.tags?.cuisine ?? '') }); const o = out[out.length - 1]; same ? same.push(o) : seen.set(f, [o]); }
  for (const i of out) i.key = fold(i.name + ' ' + i.words + ' ' + i.group); return out;
}
export function search(items, q, group, at){
  const w = fold(q).split(' ').filter(Boolean), near = i => Math.hypot(i.x - at.x, i.z - at.z);
  const score = i => { const n = fold(i.name); let s = 0; for (const k of w){ if (!i.key.includes(k)) return -1; s += n.startsWith(k) ? 3 : n.includes(' ' + k) ? 2 : n.includes(k) ? 1 : 0; } return s + (s && i.spot ? 2 : s && i.k === 'hospital' ? 1.5 : 0); };
  return items.map(i => [score(i), near(i), i]).filter(r => r[0] >= 0 && (!group || r[2].group === group)).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(r => r[2]);
}

export function mountFinder({ places, spots, pos, go, way, close }){
  const box = document.getElementById('tpList'), input = document.getElementById('tpFind'), chips = document.getElementById('tpChips'); let items = placeItems([], spots), group = '';
  const btn = (t, f, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = cls; b.onclick = f; return b; };
  const draw = () => {
    const q = input.value.trim(), at = pos(), list = q || group ? search(items, q, group, at).slice(0, 40) : items.filter(i => i.spot); box.replaceChildren();
    for (const i of list){ const r = document.createElement('div'); r.className = 'tpRow'; const main = btn('', () => { go(i); main.blur(); close(); }, 'tpGo'), n = document.createElement('b'), d = document.createElement('small'); n.textContent = i.name; d.textContent = [i.info ? i.info.what : i.group, fmt(Math.hypot(i.x - at.x, i.z - at.z))].filter(Boolean).join(' · '); main.append(n, d); main.setAttribute('aria-label', 'Go to ' + i.name);
      const w = btn('Show way', () => { way(i); close(); }, 'tpWay'); w.setAttribute('aria-label', 'Show the way to ' + i.name); r.append(main, w); box.append(r); }
    if (!list.length){ const e = document.createElement('div'); e.className = 'tpNone'; e.textContent = 'No place with that name in ' + CITY.name + '. Try a shorter word, or tap a group.'; box.append(e); }
    for (const c of chips.children) c.setAttribute('aria-pressed', c.dataset.g === group);
  };
  const setChips = () => { const n = new Map(); for (const i of items) if (i.group) n.set(i.group, (n.get(i.group) ?? 0) + 1); chips.replaceChildren(...[...n].sort((a, b) => Object.values(KINDS).findIndex(k => k[0] === a[0]) - Object.values(KINDS).findIndex(k => k[0] === b[0])).map(([g]) => { const b = btn(g, () => { group = group === g ? '' : g; draw(); }); b.dataset.g = g; return b; })); };
  input.oninput = draw; for (const e of ['keydown', 'keyup', 'keypress']) input.addEventListener(e, v => { v.stopPropagation(); if (e === 'keydown' && v.key === 'Enter'){ box.querySelector('.tpGo')?.click(); input.blur(); } if (e === 'keydown' && v.key === 'Escape'){ if (input.value){ input.value = ''; draw(); } else close(); } });
  if (!CITY.flat) input.placeholder = 'KLCC, hospital, bank…';
  places.then(p => { items = placeItems(p, spots); setChips(); draw(); }).catch(() => {}); draw();
  return { refresh: draw, find: q => search(items, q, '', pos()) };
}

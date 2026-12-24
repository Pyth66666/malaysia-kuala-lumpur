// Phone map: pan + zoom, street names, stations, landmarks, job markers with labels, arrows for off-screen jobs,
// route line, waypoint, scale bar. Tap a job for details and "Accept & teleport"; tap empty map to set a waypoint.
import { el } from './ui.js';
import { CITY } from './cities.js';
import { KINDS } from '../render/names.js';

const LANDMARKS = CITY.labels;
// drawing order (low to high) with colour and base pixel width
const ORDER = ['footway', 'path', 'cycleway', 'steps', 'track', 'pedestrian', 'service', 'living_street', 'unclassified', 'residential', 'tertiary_link', 'tertiary', 'secondary_link', 'secondary', 'primary_link', 'primary', 'trunk_link', 'trunk', 'motorway_link', 'motorway'];
const STY = { footway: ['#3f5a4a', 1], path: ['#3f5a4a', 1], cycleway: ['#3f5a4a', 1], steps: ['#3f5a4a', 1], track: ['#3f5a4a', 1], pedestrian: ['#4f6a58', 1.8], service: ['#4d6078', 1.6], living_street: ['#6f839c', 2.4], unclassified: ['#6f839c', 2.5], residential: ['#6f839c', 2.5],
  tertiary_link: ['#a9b6c6', 2.5], tertiary: ['#a9b6c6', 3.5], secondary_link: ['#cfd6e0', 3], secondary: ['#cfd6e0', 4.5], primary_link: ['#e8e0c8', 3.5], primary: ['#e8e0c8', 5.5], trunk_link: ['#f2b84b', 4], trunk: ['#f2b84b', 6], motorway_link: ['#f2b84b', 4], motorway: ['#f2b84b', 7] };
const MINK = { footway: 0.7, path: 0.7, cycleway: 0.7, steps: 0.8, track: 0.7, pedestrian: 0.45, service: 0.38 };            // zoom needed before a class is drawn
const LABK = { motorway: 0.12, trunk: 0.12, primary: 0.16, secondary: 0.2, tertiary: 0.4, residential: 0.9 };
const CASED = new Set(['tertiary', 'secondary', 'primary', 'trunk', 'motorway']);
const clamp = (v, a = 0.05, b = 2.5) => Math.max(a, Math.min(b, v));
const fmt = d => d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m';
const cleanStation = n => { let s = (n || '').replace(/\s*\(.*?\)/g, ''); while (/^[A-Z]{1,3}\d+\s+/.test(s)) s = s.replace(/^[A-Z]{1,3}\d+\s+/, ''); return s.trim(); };

function layers(g){
  if (g._mapLayers) return g._mapLayers;
  const L = {}; for (const c of ORDER) L[c] = [];
  for (const w of g.roadsForMap){ const l = L[w.h]; if (!l) continue; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < w.p.length; i += 2){ a = Math.min(a, w.p[i]); c = Math.max(c, w.p[i]); b = Math.min(b, w.p[i + 1]); d = Math.max(d, w.p[i + 1]); } w._b = [a, b, c, d]; l.push(w); }
  return g._mapLayers = L;
}
function stations(g){
  if (g._mapStations) return g._mapStations; const m = new Map();
  for (const p of g.places ?? []){ if (p.k !== 'station' || !p.name || /Departure|Arrival|Entrance|Exit|Pintu/i.test(p.name)) continue; const n = cleanStation(p.name); if (n && !m.has(n)) m.set(n, { n, x: p.x, z: p.z }); }
  return g._mapStations = [...m.values()];
}

export function buildMap(g){
  const w = el('div', { id: 'gMap' }), cv = el('canvas', { style: 'width:100%;height:min(420px,48vh);display:block;touch-action:none;cursor:grab;border-radius:14px;background:#0c1520' });
  const bar = el('div', { style: 'display:flex;gap:6px;margin:8px 0;flex-wrap:wrap' }), info = el('div', { class: 'g-card', style: 'margin:0' });
  w.append(cv, bar, info);
  const mv = { cx: g.player.pos.x, cz: g.player.pos.z, k: 0.22 }; let W = 300, H = 300, dpr = 1, sel = null, hits = [], sized = false;
  const pl = () => g.player.pos, doorOf = j => g.interact.doors.find(d => d.job === j)?.door ?? j.meta.place;
  const toS = (x, z) => [(x - mv.cx) * mv.k + W / 2, (z - mv.cz) * mv.k + H / 2], toW = (sx, sy) => [(sx - W / 2) / mv.k + mv.cx, (sy - H / 2) / mv.k + mv.cz];
  const fit = pts => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of pts){ a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } mv.cx = (a + c) / 2; mv.cz = (b + d) / 2; mv.k = clamp(Math.min(W / ((c - a) * 1.3 + 300), H / ((d - b) * 1.3 + 300)), 0.05, 1.2); };
  const me = () => { mv.cx = pl().x; mv.cz = pl().z; mv.k = Math.max(mv.k, 0.22); };
  const goJob = j => { const d = doorOf(j ?? g.activeJob ?? g.jobs[0]); fit([[d.x, d.z], [pl().x, pl().z]]); };
  const all = () => fit([[pl().x, pl().z], ...g.jobs.map(j => { const d = doorOf(j); return [d.x, d.z]; })]);
  const zoom = f => { mv.k = clamp(mv.k * f); redraw(); };
  const mk = (t, f, title) => el('button', { class: 'g-go sec', style: 'padding:6px 10px', title, onclick: () => { f(); redraw(); updateInfo(); } }, t);
  bar.append(mk('＋', () => zoom(1.5), 'Zoom in'), mk('－', () => zoom(1 / 1.5), 'Zoom out'), mk('📍 Me', me, 'Centre on me'), mk('🎯 Job', () => goJob(sel), 'Centre on the job'), mk('🗺 All', all, 'Show all jobs'));

  function updateInfo(){
    info.replaceChildren();
    if (sel){
      const d = doorOf(sel), dist = Math.hypot(d.x - pl().x, d.z - pl().z);
      info.append(el('div', { class: 'g-row' }, el('b', {}, `${sel.meta.icon} ${sel.meta.title}`), el('b', {}, `RM ${sel.meta.payRange[0]}–${sel.meta.payRange[1]}`)), el('small', {}, `${sel.meta.place.name} · ${fmt(dist)} away`),
        el('div', { class: 'g-row', style: 'margin-top:8px' }, el('button', { class: 'g-go sec', onclick: () => { sel = null; updateInfo(); redraw(); } }, 'Close'),
          el('button', { class: 'g-go', disabled: g.activeJob === sel, onclick: () => g.acceptJob(sel) }, g.activeJob === sel ? 'Accepted' : 'Accept & teleport')));
      return;
    }
    info.append(el('small', {}, 'Tap a job icon for details. Tap empty map to set a waypoint. Drag to move, pinch or wheel to zoom.'));
    for (const j of g.jobs){ const d = doorOf(j), dist = Math.hypot(d.x - pl().x, d.z - pl().z);
      info.append(el('div', { class: 'g-row', style: 'margin-top:6px;cursor:pointer', onclick: () => { sel = j; goJob(j); updateInfo(); redraw(); } }, el('span', {}, `${j.meta.icon} ${j.meta.title}${g.activeJob === j ? ' ✔' : ''}`), el('small', {}, fmt(dist)))); }
  }

  function draw(){
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#0c1520'; x.fillRect(0, 0, W, H); hits = [];
    const [x0, z0] = toW(-20, -20), [x1, z1] = toW(W + 20, H + 20), vis = b => b[2] >= x0 && b[0] <= x1 && b[3] >= z0 && b[1] <= z1, L = layers(g);
    x.lineCap = 'round'; x.lineJoin = 'round';
    for (const c of ORDER){
      if (mv.k < (MINK[c] ?? 0)) continue; const [col, bw] = STY[c], lw = bw * (0.6 + Math.min(1.4, mv.k * 2)), ways = L[c].filter(wy => vis(wy._b)); if (!ways.length) continue;
      const path = () => { x.beginPath(); for (const wy of ways){ const p = wy.p; for (let i = 0; i < p.length; i += 2){ const sx = (p[i] - mv.cx) * mv.k + W / 2, sy = (p[i + 1] - mv.cz) * mv.k + H / 2; i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); } } };
      if (CASED.has(c)){ path(); x.strokeStyle = '#05090e'; x.lineWidth = lw + 2.5; x.stroke(); }
      path(); x.strokeStyle = col; x.lineWidth = lw; x.stroke();
    }
    // street names along the road
    x.font = '600 11px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; const seen = new Set(); let n = 0;
    for (const c of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential']){
      if (mv.k < LABK[c]) continue;
      for (const wy of L[c]){ if (n > 70) break; if (!wy.n || !vis(wy._b)) continue; const m = Math.max(0, (wy.p.length / 2 >> 1) - 1), p = wy.p; if (p.length < m * 2 + 4) continue;
        const [ax, ay] = toS(p[m * 2], p[m * 2 + 1]), [bx, by] = toS(p[m * 2 + 2], p[m * 2 + 3]), mx = (ax + bx) / 2, my = (ay + by) / 2; if (mx < 10 || my < 10 || mx > W - 10 || my > H - 10) continue;
        const txt = wy.n.length > 26 ? wy.n.slice(0, 25) + '…' : wy.n, span = Math.hypot(wy._b[2] - wy._b[0], wy._b[3] - wy._b[1]) * mv.k; if (span < x.measureText(txt).width + 16) continue;
        const key = wy.n + ':' + Math.round(mx / 150) + ',' + Math.round(my / 80); if (seen.has(key)) continue; seen.add(key); n++;
        let ang = Math.atan2(by - ay, bx - ax); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI;
        x.save(); x.translate(mx, my); x.rotate(ang); x.lineWidth = 3; x.strokeStyle = '#0c1520'; x.strokeText(txt, 0, 0); x.fillStyle = '#dfe7f1'; x.fillText(txt, 0, 0); x.restore(); }
    }
    // stations and landmarks
    x.font = '600 11px system-ui'; x.textAlign = 'center'; x.lineWidth = 3;
    if (mv.k >= 0.12) for (const s of stations(g)){ const [sx, sy] = toS(s.x, s.z); if (sx < 8 || sy < 8 || sx > W - 8 || sy > H - 8) continue; x.fillStyle = '#2a6fdb'; x.strokeStyle = '#fff'; x.beginPath(); x.arc(sx, sy, 6, 0, 7); x.fill(); x.lineWidth = 1.5; x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 8px system-ui'; x.fillText('M', sx, sy + 0.5);
      if (mv.k >= 0.2){ x.font = '600 10px system-ui'; x.lineWidth = 3; x.strokeStyle = '#0c1520'; x.strokeText(s.n, sx, sy + 15); x.fillStyle = '#9cc4ff'; x.fillText(s.n, sx, sy + 15); } }
    for (const l of LANDMARKS){ const [sx, sy] = toS(l.x, l.z); if (sx < 8 || sy < 8 || sx > W - 8 || sy > H - 8) continue; x.font = '12px system-ui'; x.fillStyle = '#ffd966'; x.fillText('★', sx, sy); x.font = '600 11px system-ui'; x.lineWidth = 3; x.strokeStyle = '#0c1520'; x.strokeText(l.n, sx, sy + 13); x.fillStyle = '#ffe9a8'; x.fillText(l.n, sx, sy + 13); }
    // names of shops, banks, clinics ... once zoomed in; the first one wins where they would overlap
    if (CITY.flat && mv.k >= 0.45){ const put = []; x.font = '600 10px system-ui'; for (const p of g.places ?? []){ const c = KINDS[p.k]; if (!c || !p.name) continue; const [sx, sy] = toS(p.x, p.z); if (sx < 8 || sy < 8 || sx > W - 8 || sy > H - 8) continue; x.fillStyle = c[1]; x.strokeStyle = '#fff'; x.lineWidth = 1.2; x.beginPath(); x.arc(sx, sy, 4, 0, 7); x.fill(); x.stroke();
      const w = x.measureText(p.name).width / 2 + 3; if (put.some(q => Math.abs(q[0] - sx) < q[2] + w && Math.abs(q[1] - sy) < 13)) continue; put.push([sx, sy, w]); x.lineWidth = 3; x.strokeStyle = '#0c1520'; x.strokeText(p.name, sx, sy + 11); x.fillStyle = '#e8edf5'; x.fillText(p.name, sx, sy + 11); } }
    // route and waypoint
    if (g.routeInfo?.pts?.length > 1){ const line = () => { x.beginPath(); g.routeInfo.pts.forEach((p, i) => { const [sx, sy] = toS(p[0], p[1]); i ? x.lineTo(sx, sy) : x.moveTo(sx, sy); }); }; line(); x.strokeStyle = '#05090e'; x.lineWidth = 9; x.stroke(); line(); x.strokeStyle = '#ffc233'; x.lineWidth = 5; x.stroke(); }
    if (g.waypoint){ const [sx, sy] = toS(g.waypoint.x, g.waypoint.z); x.fillStyle = '#ff6b5e'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(sx, sy - 10, 7, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx - 4, sy - 5); x.lineTo(sx + 4, sy - 5); x.fill(); }
    // jobs: marker + label, or an edge arrow with distance when off screen
    for (const j of g.jobs){
      const d = doorOf(j), [sx, sy] = toS(d.x, d.z), active = g.activeJob === j || sel === j, dist = Math.hypot(d.x - pl().x, d.z - pl().z), col = g.activeJob === j ? '#ffc233' : '#4fd18b';
      const inside = sx > 14 && sy > 14 && sx < W - 14 && sy < H - 14; let ex = sx, ey = sy;
      if (!inside){ const dx = sx - W / 2, dy = sy - H / 2, t = Math.min((W / 2 - 24) / Math.abs(dx || 1e-9), (H / 2 - 24) / Math.abs(dy || 1e-9)); ex = W / 2 + dx * t; ey = H / 2 + dy * t; }
      const r = inside ? (active ? 17 : 14) : 13; if (active && inside){ x.strokeStyle = col; x.globalAlpha = 0.5; x.lineWidth = 3; x.beginPath(); x.arc(ex, ey, r + 6 + 2 * Math.sin(performance.now() / 250), 0, 7); x.stroke(); x.globalAlpha = 1; }
      x.fillStyle = col; x.strokeStyle = '#05090e'; x.lineWidth = 3; x.beginPath(); x.arc(ex, ey, r, 0, 7); x.fill(); x.stroke(); x.font = (r + 2) + 'px system-ui'; x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(j.meta.icon, ex, ey + 1);
      x.font = '700 11px system-ui'; x.lineWidth = 3.5; x.strokeStyle = '#05090e'; const lab = inside ? j.meta.title : fmt(dist); x.strokeText(lab, ex, ey + r + 11); x.fillStyle = '#fff'; x.fillText(lab, ex, ey + r + 11);
      hits.push({ x: ex, y: ey, r: r + 8, j, inside, d });
    }
    // me (arrow showing the way I face)
    { const [sx, sy] = toS(pl().x, pl().z); x.save(); x.translate(sx, sy); x.rotate(Math.PI - g.player.heading); x.fillStyle = '#4aa3ff'; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 9); x.lineTo(0, 4); x.lineTo(-9, 9); x.closePath(); x.fill(); x.stroke(); x.restore(); }
    // scale bar + north
    { const target = 80 / mv.k, pow = Math.pow(10, Math.floor(Math.log10(target))), m = [1, 2, 5, 10].map(v => v * pow).find(v => v >= target * 0.6) ?? pow * 10, px = m * mv.k;
      x.strokeStyle = '#05090e'; x.lineWidth = 5; x.beginPath(); x.moveTo(12, H - 14); x.lineTo(12 + px, H - 14); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); x.font = '700 11px system-ui'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.lineWidth = 3; x.strokeStyle = '#05090e'; x.strokeText(fmt(m), 12, H - 24); x.fillText(fmt(m), 12, H - 24);
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.strokeText('N ↑', W - 22, 16); x.fillText('N ↑', W - 22, 16); }
  }
  let q = false; const redraw = () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; draw(); }); };
  const resize = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (!sized){ sized = true; if (g.activeJob) goJob(g.activeJob); else me(); updateInfo(); } draw(); };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(cv); else setTimeout(resize, 30);

  // input: drag to pan, pinch / wheel to zoom, tap a job or the map
  const ptrs = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (ptrs.size === 1){ mv.cx -= dx / mv.k; mv.cz -= dy / mv.k; moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY; }
    else if (ptrs.size === 2){ p[0] = e.clientX; p[1] = e.clientY; const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) mv.k = clamp(mv.k * d / pinch); pinch = d; moved += 10; }
    redraw(); });
  const up = e => { const had = ptrs.delete(e.pointerId); pinch = 0; cv.style.cursor = 'grab'; if (had && ptrs.size === 0 && moved < 6 && e.type === 'pointerup') tap(e); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, [wx, wz] = toW(sx, sy); mv.k = clamp(mv.k * (e.deltaY < 0 ? 1.25 : 0.8)); mv.cx = wx - (sx - W / 2) / mv.k; mv.cz = wz - (sy - H / 2) / mv.k; redraw(); }, { passive: false });
  function tap(e){
    const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top; let best = null, bd = 1e9;
    for (const h of hits){ const d = Math.hypot(h.x - sx, h.y - sy); if (d < h.r && d < bd){ bd = d; best = h; } }
    if (best){ sel = best.j; if (!best.inside){ mv.cx = best.d.x; mv.cz = best.d.z; } updateInfo(); redraw(); return; }
    const [wx, wz] = toW(sx, sy); g.setWaypoint(wx, wz); sel = null; updateInfo(); redraw();
  }
  const anim = setInterval(() => { if (!w.isConnected) clearInterval(anim); else if (g.activeJob || sel) redraw(); }, 250);     // pulse the active job
  return w;
}

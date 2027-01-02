// The big map (Map button, small map or M): drag and zoom the whole city, tap a place or any point, then pin the way there or
// teleport. Drawn on a flat canvas from the same streets, buildings and places as the 3D city. While it is open the 3D view rests.
import { CITY } from './cities.js';
import { KINDS } from '../render/names.js';
import { placeItems, search, fmt } from './finder.js';

// white signs on a 24 x 24 grid
const SIGN = {
  Landmarks: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z', Health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', 'Police & fire': 'M12 2l8 3v6c0 5-3.2 8.8-8 11-4.8-2.2-8-6-8-11V5z',
  Shops: 'M5 8h14l1.2 13H3.8zM8 8a4 4 0 0 1 8 0h-1.8a2.2 2.2 0 0 0-4.4 0z', Food: 'M6 2h1.4v6h1.2V2H10v6.5a2.5 2.5 0 0 1-1.7 2.4V22H6.7V10.9A2.5 2.5 0 0 1 5 8.5V2zM14 2c3 0 4.5 3 4.5 6.5 0 2.5-1 4-2.3 4.6V22H14z',
  Banks: 'M12 3l9 5v2H3V8zM5 11.5h2.5V18H5zM10.75 11.5h2.5V18h-2.5zM16.5 11.5H19V18h-2.5zM3 19.5h18V22H3z', Petrol: 'M5 3h8v18H5zM14 9l3 2v7a1 1 0 0 0 2 0V8l-3-3 1-1 3.5 3.5V18a2.5 2.5 0 0 1-5 0v-6H14z', Schools: 'M12 4l11 5-11 5L1 9zM5.5 12.5L12 15.5l6.5-3V17c-2 2-4 3-6.5 3s-4.5-1-6.5-3z',
  Worship: 'M12 1.5l1 2.2c4 2 6 4.3 6 7.3H5c0-3 2-5.3 6-7.3zM5 12.5h14V21h-4.5v-3a2.5 2.5 0 0 0-5 0v3H5z', Offices: 'M5 3h14v18h-5v-4h-4v4H5zM8 6v2h2.5V6zM13.5 6v2H16V6zM8 10.5v2h2.5v-2zM13.5 10.5v2H16v-2z', 'Parks & hotels': 'M2 5h2.2v8H22v6h-2.2v-2.5H4.2V19H2zM11 8h7a4 4 0 0 1 4 4H11zM7.5 7.5a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z',
  Stations: 'M8 2h8a3.5 3.5 0 0 1 3.5 3.5V15a3 3 0 0 1-3 3l2 3.5H16L14.5 18h-5L8 21.5H5.5l2-3.5a3 3 0 0 1-3-3V5.5A3.5 3.5 0 0 1 8 2zM7 6v5h10V6zM8.5 13a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM15.5 13a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  'UTM KL': 'M12 4l11 5-11 5L1 9zM5.5 12.5L12 15.5l6.5-3V17c-2 2-4 3-6.5 3s-4.5-1-6.5-3z',
};
const COLOR = { Landmarks: '#8a5a00', 'Parks & hotels': '#6a4a7a' }; for (const [g, c] of Object.values(KINDS)) COLOR[g] ??= c;
// zoom (screen px per metre) from which a kind of place shows, and which goes first where two would overlap
const FROM = { hospital: [0, 1], station: [.07, 2], market: [.2, 3], police: [.12, 2], fire: [.2, 3], gov: [.2, 4], school: [.2, 5], worship: [.2, 4], fuel: [.3, 5], poi: [.6, 7], leisure: [.3, 5], clinic: [.45, 6], bank: [.5, 7], shop: [.8, 9], food: [.8, 8], office: [.8, 9], campus: [.45, 5] };
// street class: colour, zoom from which it shows, thinnest width on screen, drawing order
const WAY = { motorway: ['#c9c1ae', 0, 2.6, 5], trunk: ['#b3ac9d', 0, 2.2, 4], primary: ['#9b968c', 0, 1.8, 3], secondary: ['#7f7c76', 0, 1.3, 2], tertiary: ['#6a6864', .07, 1, 1], street: ['#575653', .13, .8, 0], service: ['#4a4a49', .4, .8, -1], foot: ['#66645e', .9, .8, -2] };
const kindOf = h => { const b = h.replace('_link', ''); return WAY[b] ? b : /footway|path|steps|cycleway|track|pedestrian/.test(h) ? 'foot' : h === 'service' ? 'service' : 'street'; };
const YELLOW = '#ffc233', MAX = 5, hint = 'Tap a place, or any point on the map';
const css = `
#bigMap{position:fixed;inset:0;z-index:12;background:#1d1f22;display:none;font:14px system-ui,sans-serif;color:#f3f1ec;overscroll-behavior:none}
#bigMap.open{display:block} #bigMap canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;outline:none} #bigMap canvas.drag{cursor:grabbing}
#bmTop{position:absolute;top:calc(12px + env(safe-area-inset-top));left:calc(12px + env(safe-area-inset-left));right:calc(12px + env(safe-area-inset-right));pointer-events:none}
#bmTop>*{pointer-events:auto} #bmBar{display:flex;gap:8px;justify-content:space-between;pointer-events:none} #bmBar>*{pointer-events:auto}
#bmFind{width:min(340px,100%);min-width:0;box-sizing:border-box;height:44px;padding:0 14px;font:16px system-ui,sans-serif;color:#fff;background:#17191c;border:1px solid #5b5e65;border-radius:10px} #bmFind::placeholder{color:#b8b5ae}
#bigMap button{font:600 14px system-ui,sans-serif;color:#f3f1ec;background:#2b2d31;border:1px solid #46494f;border-radius:10px;min-height:44px;padding:0 14px;cursor:pointer;white-space:nowrap} #bigMap button:hover{background:#3b3e44}
#bigMap :is(button,input,canvas):focus-visible{outline:2px solid #ffc233;outline-offset:2px} #bigMap canvas:focus-visible{outline-offset:-3px}
#bmChips{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;pointer-events:none} #bmChips>*{pointer-events:auto} #bmChips button{display:flex;align-items:center;gap:6px;min-height:36px;padding:0 12px 0 7px;border-radius:999px;font-weight:500;font-size:13px;flex:none}
#bmChips i{width:22px;height:22px;border-radius:50%;display:grid;place-items:center} #bmChips svg{width:14px;height:14px;fill:#fff} #bigMap #bmChips button[aria-pressed=true]{background:${YELLOW};border-color:${YELLOW};color:#2b1f00;font-weight:700}
#bmList{width:min(340px,100%);box-sizing:border-box;margin-top:6px;max-height:min(54vh,470px);overflow-y:auto;background:#17191c;border:1px solid #46494f;border-radius:10px;display:none;overscroll-behavior:contain}
#bigMap #bmList button{display:block;width:100%;text-align:left;background:none;border:0;border-radius:0;padding:8px 14px;font-weight:600;white-space:normal} #bigMap #bmList button:hover,#bigMap #bmList button:focus-visible{background:#303338;outline-offset:-2px} #bmList small{display:block;font-weight:400;font-size:12px;color:#b8b5ae;margin-top:2px} #bmList p{margin:0;padding:12px 14px;color:#b8b5ae}
#bmSide{position:absolute;right:calc(12px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px} #bigMap #bmSide button{width:46px;height:46px;padding:0;font-size:22px;display:grid;place-items:center} #bmSide svg{width:22px;height:22px;fill:currentColor}
#bmCard{position:absolute;left:calc(12px + env(safe-area-inset-left));bottom:calc(30px + env(safe-area-inset-bottom));width:min(340px,calc(100vw - 86px));box-sizing:border-box;padding:14px;background:#17191c;border:1px solid #46494f;border-radius:12px} #bmCard[hidden]{display:none}
#bmCard b{display:block;font-size:16px;line-height:1.3;overflow-wrap:anywhere} #bmCard small{display:block;margin-top:3px;font-size:13px;color:#b8b5ae} #bmInfo{max-height:min(54vh,470px);overflow:auto} #bmInfo[hidden]{display:none} @media (max-width:700px){#bmInfo{max-height:36vh}} #bmInfo p{margin:8px 0 0;font-size:13.5px;line-height:1.45;color:#dedbd3} #bmInfo p i{font-style:normal;color:#b8b5ae} #bmInfo label{display:block;margin-top:12px;font-size:13px;color:#b8b5ae} #bmInfo select{width:100%;min-height:44px;margin-top:5px;padding:0 10px;font:15px system-ui,sans-serif;color:#fff;background:#2b2d31;border:1px solid #5b5e65;border-radius:10px} #bmInfo output{display:block;margin-top:8px;font-size:13.5px;line-height:1.45;color:#ffe08a} #bmInfo output:empty{display:none} #bigMap #bmInfo button[aria-pressed=true]{background:#f3f1ec;color:#1b1500;border-color:#f3f1ec} #bmInfo select:focus-visible{outline:2px solid #ffc233;outline-offset:2px}
#bmCard div{display:flex;gap:8px;margin-top:12px} #bigMap #bmCard div button{flex:1;padding:0 8px}
#bigMap #bmPin{background:${YELLOW};border-color:${YELLOW};color:#2b1f00} #bigMap #bmPin:hover{background:#ffd467} #bigMap #bmGo{background:#f3f1ec;border-color:#f3f1ec;color:#1b1500} #bigMap #bmGo:hover{background:#ffffff}
#bmFoot{position:absolute;left:50%;bottom:calc(6px + env(safe-area-inset-bottom));transform:translateX(-50%);font-size:11px;color:#b8b5ae;white-space:nowrap;background:rgba(20,21,24,.85);border-radius:6px;padding:2px 8px} #bmFoot{display:flex;gap:10px;align-items:end} #bmFoot a{color:inherit} #bmFoot span{box-sizing:border-box;text-align:center;border:solid #b8b5ae;border-width:0 1.5px 1.5px;line-height:15px}
@media (max-width:700px){ #bmChips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;pointer-events:auto;margin-right:-12px;padding-right:12px} #bmFind{flex:1;width:auto} #bmList{width:100%} }
@media (max-height:480px){ #bmList{max-height:42vh} #bmChips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;pointer-events:auto} }`;

export function mountBigMap({ places, spots, ways, buildings, green, water, bounds, pos, yaw, way, go, stopWay, waypoint, route, wake, starts = null }){
  document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
  const el = document.createElement('div'); el.id = 'bigMap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Map of ' + CITY.name);
  el.innerHTML = `<canvas tabindex="0" aria-label="City map. Arrow keys move it, plus and minus zoom, Enter picks the middle"></canvas>
<div id="bmTop"><div id="bmBar"><input id="bmFind" type="search" placeholder="Search the map" aria-label="Search the map" autocomplete="off" enterkeyhint="search"><button type="button" id="bmClose" aria-label="Close the map">Close</button></div><div id="bmChips" role="group" aria-label="Show one kind of place"></div><div id="bmList"></div></div>
<div id="bmSide"><button type="button" id="bmIn" aria-label="Zoom in">+</button><button type="button" id="bmOut" aria-label="Zoom out">−</button><button type="button" id="bmMe" aria-label="Show where I am"><svg viewBox="0 0 24 24"><path d="M11 1h2v3.1A8 8 0 0 1 19.9 11H23v2h-3.1A8 8 0 0 1 13 19.9V23h-2v-3.1A8 8 0 0 1 4.1 13H1v-2h3.1A8 8 0 0 1 11 4.1zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg></button></div>
<div id="bmCard" role="status" hidden><b></b><small></small><section id="bmInfo" hidden></section><div><button type="button" id="bmPin"></button><button type="button" id="bmGo">Teleport</button></div></div>
<div id="bmFoot"><span></span><div>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></div></div>`;
  document.body.append(el);
  const $ = q => el.querySelector(q), cv = $('canvas'), g = cv.getContext('2d'), base = document.createElement('canvas'), bg = base.getContext('2d'), find = $('#bmFind'), chips = $('#bmChips'), list = $('#bmList'), card = $('#bmCard'), foot = $('#bmFoot span');
  let W = 1, H = 1, R = 1, open = false, dirty = true, stale = true, moved = 0, back = null, v = { x: 0, z: 0, k: .4 }, bv = null, items = placeItems([], spots), group = '', sel = null, shown = [], first = true;
  const signs = Object.fromEntries(Object.entries(SIGN).map(([n, d]) => [n, new Path2D(d)])), groupOf = i => i.group && signs[i.group] ? i.group : 'Landmarks';

  // ---- flat copies of the city, each with its box, so only what is in view gets drawn
  const boxed = (p, more) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2){ if (p[i] < a) a = p[i]; if (p[i] > c) c = p[i]; if (p[i + 1] < b) b = p[i + 1]; if (p[i + 1] > d) d = p[i + 1]; } return { p, a, b, c, d, ...more }; };
  const flat = s => { const o = new Float32Array(s.length / 3 * 2); for (let i = 0, j = 0; i < s.length; i += 3){ o[j++] = s[i]; o[j++] = s[i + 2]; } return o; };
  const parks = flat(green), rivers = flat(water); let streets = null, blocks = null;
  const prepare = () => {
    streets = new Map(Object.entries(WAY).sort((a, b) => a[1][3] - b[1][3]).map(([k]) => [k, []]));
    for (const w of ways) if (!(w.t && !/motorway|trunk|primary/.test(w.h))){ let len = 0; for (let i = 2; i < w.p.length; i += 2) len += Math.hypot(w.p[i] - w.p[i - 2], w.p[i + 1] - w.p[i - 1]); streets.get(kindOf(w.h)).push(boxed(w.p, { w: w.w, n: w.n, len })); }
    blocks = buildings.map(b => boxed(Float32Array.from(b.ring.flat())));
  };
  const sx = x => (x - v.x) * v.k + W / 2, sy = z => (z - v.z) * v.k + H / 2, wx = X => (X - W / 2) / v.k + v.x, wz = Y => (Y - H / 2) / v.k + v.z;
  const least = () => Math.min(W / (bounds.maxX - bounds.minX), H / (bounds.maxZ - bounds.minZ)) * .95;
  const clamp = () => { v.k = Math.max(least(), Math.min(MAX, v.k)); v.x = Math.max(bounds.minX, Math.min(bounds.maxX, v.x)); v.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, v.z)); };
  const change = () => { clamp(); dirty = true; moved = performance.now(); if (!bv || bv.k !== v.k || Math.abs(bv.x - v.x) * v.k > W * .22 || Math.abs(bv.z - v.z) * v.k > H * .22) stale = true; };

  // ---- the city itself: drawn once a little larger than the screen, then only moved until the hand rests
  const drawBase = () => {
    if (!streets) prepare();
    const w = Math.round(W * 1.5 * R), h = Math.round(H * 1.5 * R); if (base.width !== w || base.height !== h){ base.width = w; base.height = h; }
    bv = { ...v }; const k = v.k, a = v.x - W * .75 / k, b = v.z - H * .75 / k, c = v.x + W * .75 / k, d = v.z + H * .75 / k, seen = s => s.c > a && s.a < c && s.d > b && s.b < d, K = k * R;
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.fillStyle = '#1b1c1f'; bg.fillRect(0, 0, w, h); bg.setTransform(K, 0, 0, K, -a * K, -b * K); bg.fillStyle = '#232427'; bg.fillRect(bounds.minX, bounds.minZ, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
    const tris = (T, col) => { bg.beginPath(); for (let i = 0; i < T.length; i += 6){ if (Math.max(T[i], T[i + 2], T[i + 4]) < a || Math.min(T[i], T[i + 2], T[i + 4]) > c || Math.max(T[i + 1], T[i + 3], T[i + 5]) < b || Math.min(T[i + 1], T[i + 3], T[i + 5]) > d) continue; bg.moveTo(T[i], T[i + 1]); bg.lineTo(T[i + 2], T[i + 3]); bg.lineTo(T[i + 4], T[i + 5]); bg.closePath(); } bg.fillStyle = bg.strokeStyle = col; bg.lineWidth = .7 / k; bg.fill('nonzero'); bg.stroke(); };
    tris(parks, '#2b4632'); tris(rivers, '#275b7c');
    if (k > .22){ bg.beginPath(); for (const s of blocks) if (seen(s)){ const p = s.p; bg.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) bg.lineTo(p[i], p[i + 1]); bg.closePath(); } bg.fillStyle = '#33353a'; bg.fill(); if (k > 1){ bg.strokeStyle = '#45474d'; bg.lineWidth = .8 / k; bg.stroke(); } }
    bg.lineCap = bg.lineJoin = 'round';
    for (const [n, L] of streets){ const [col, from, thin] = WAY[n]; if (k < from) continue; const by = new Map(); for (const s of L) if (seen(s)) by.has(s.w) ? by.get(s.w).push(s) : by.set(s.w, [s]);
      for (const [wide, S] of by){ bg.beginPath(); for (const { p } of S){ bg.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) bg.lineTo(p[i], p[i + 1]); } bg.strokeStyle = col; bg.lineWidth = Math.max(wide * (n === 'foot' ? .6 : .9), thin / k); bg.stroke(); } }
    if (k > .35){      // street names along their longest straight piece, one of each name in a neighbourhood
      bg.setTransform(R, 0, 0, R, 0, 0); bg.font = '500 11.5px system-ui, sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.lineWidth = 3; bg.strokeStyle = '#1b1c1f'; bg.fillStyle = '#dedad0'; const used = [];
      for (const n of ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'street', 'service']) for (const s of streets.get(n)){
        if (!s.n || !seen(s) || s.len * k < 60) continue; const p = s.p, tw = bg.measureText(s.n).width; let best = 0, at = 0; for (let i = 0; i + 3 < p.length; i += 2){ const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (l > best){ best = l; at = i; } } if (best * k < tw * .75) continue;
        const X = ((p[at] + p[at + 2]) / 2 - a) * k, Y = ((p[at + 1] + p[at + 3]) / 2 - b) * k; if (used.some(u => Math.abs(u[0] - X) < (u[2] + tw) / 2 + 8 && Math.abs(u[1] - Y) < 26 || u[3] === s.n && Math.hypot(u[0] - X, u[1] - Y) < 420)) continue; used.push([X, Y, tw, s.n]);
        let t = Math.atan2(p[at + 3] - p[at + 1], p[at + 2] - p[at]); if (t > Math.PI / 2) t -= Math.PI; if (t < -Math.PI / 2) t += Math.PI; bg.save(); bg.translate(X, Y); bg.rotate(t); bg.strokeText(s.n, 0, 0); bg.fillText(s.n, 0, 0); bg.restore();
      } }
  };
  const icon = (X, Y, i, r) => { const n = groupOf(i); g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = COLOR[n]; g.fill(); g.lineWidth = i === sel ? 3 : 1.5; g.strokeStyle = i === sel ? '#ffc233' : '#fff'; g.stroke(); const q = r * 1.25 / 24; g.save(); g.translate(X - 12 * q, Y - 12 * q); g.scale(q, q); g.fillStyle = '#fff'; g.fill(signs[n], 'evenodd'); g.restore(); };
  const drawTop = () => {
    const r = route(), w = waypoint(), c = pos(), k = v.k; g.lineCap = g.lineJoin = 'round';
    if (w){ g.beginPath(); if (r?.length > 1) r.forEach((p, i) => i ? g.lineTo(sx(p[0]), sy(p[1])) : g.moveTo(sx(p[0]), sy(p[1]))); else { g.setLineDash([8, 9]); g.moveTo(sx(c.x), sy(c.z)); g.lineTo(sx(w.x), sy(w.z)); } g.strokeStyle = '#2b1f00'; g.lineWidth = 8; g.stroke(); g.strokeStyle = YELLOW; g.lineWidth = 4.5; g.stroke(); g.setLineDash([]); }
    // places: the important ones first; one that would cover another becomes a dot or waits for a closer look
    const L = []; for (const i of items){ if (group ? groupOf(i) !== group : !i.spot && k < (FROM[i.k]?.[0] ?? .8)) if (i !== sel) continue; const X = sx(i.x), Y = sy(i.z); if (X < -20 || Y < -20 || X > W + 20 || Y > H + 20) continue; L.push([i === sel ? -1 : i.spot ? 0 : FROM[i.k]?.[1] ?? 9, X, Y, i]); } L.sort((a, b) => a[0] - b[0]);
    shown = []; const S = 30, cells = new Map(), key = (a, b) => a * 4096 + b, free = (X, Y) => { const a = Math.floor(X / S), b = Math.floor(Y / S); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cells.get(key(a + i, b + j)) ?? []) if (Math.hypot(p[0] - X, p[1] - Y) < S) return false; const q = key(a, b); cells.has(q) ? cells.get(q).push([X, Y]) : cells.set(q, [[X, Y]]); return true; }, dots = [], full = [];
    for (const l of L) (free(l[1], l[2]) ? full : dots).push(l);
    for (const [, X, Y, i] of dots) if (group || k > .8){ g.beginPath(); g.arc(X, Y, 3.5, 0, 7); g.fillStyle = COLOR[groupOf(i)]; g.fill(); g.lineWidth = 1; g.strokeStyle = '#fff'; g.stroke(); shown.push([X, Y, i]); }
    for (const [, X, Y, i] of full.reverse()){ icon(X, Y, i, i === sel ? 16 : i.spot ? 13 : 11); shown.push([X, Y, i]); }
    g.textAlign = 'center'; g.textBaseline = 'top'; const words = full.filter(l => l[3] !== sel).map(l => [l[1] - 15, l[2] - 15, l[1] + 15, l[2] + 15, l[3]]);
    for (const [, X, Y, i] of full.reverse()){ if (!i.spot && k < 1.1 && i !== sel && !(group && full.length < 60)) continue; const big = i.spot || i === sel; g.font = (big ? '600 12.5px' : '500 11.5px') + ' system-ui, sans-serif'; const t = i.name.length > 30 ? i.name.slice(0, 28) + '…' : i.name, tw = g.measureText(t).width / 2 + 3, low = i === sel ? 19 : 15; let bx = null;
      for (const [mx, top] of [[X, Y + low], [X + tw + 15, Y - 7], [X - tw - 15, Y - 7], [X, Y - low - 14]]){ const q = [mx - tw, top, mx + tw, top + 14, i]; if (i === sel || !words.some(o => o[4] !== i && o[0] < q[2] && o[2] > q[0] && o[1] < q[3] && o[3] > q[1])){ bx = q; break; } if (!big) break; } if (!bx) continue; words.push(bx); const mx = bx[0] + tw, top = bx[1]; g.lineWidth = 3.5; g.strokeStyle = '#10172a'; g.strokeText(t, mx, top); g.fillStyle = big ? '#fff' : '#d3def2'; g.fillText(t, mx, top); }
    if (sel?.point){ const X = sx(sel.x), Y = sy(sel.z); g.beginPath(); g.arc(X, Y, 8, 0, 7); g.fillStyle = 'rgba(255,194,51,.35)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#ffc233'; g.stroke(); }
    if (w){ const X = sx(w.x), Y = sy(w.z); g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X - 4, Y - 12, X - 13, Y - 16, X - 13, Y - 26); g.arc(X, Y - 26, 13, Math.PI, 0); g.bezierCurveTo(X + 13, Y - 16, X + 4, Y - 12, X, Y); g.fillStyle = YELLOW; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2b1f00'; g.stroke(); g.beginPath(); g.arc(X, Y - 26, 5, 0, 7); g.fillStyle = '#2b1f00'; g.fill(); }
    const X = sx(c.x), Y = sy(c.z); g.save(); g.translate(X, Y); g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fillStyle = 'rgba(255,59,59,.25)'; g.fill(); g.rotate(-yaw()); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ff3b3b'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.restore();
  };
  const frame = now => {
    if (!open || !dirty) return false; const rest = now - moved > 130; if (stale && (rest || !bv)){ drawBase(); stale = false; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(R, 0, 0, R, 0, 0);
    const q = v.k / bv.k, bw = W * 1.5 * q, bh = H * 1.5 * q; g.drawImage(base, (bv.x - v.x) * v.k + W / 2 - bw / 2, (bv.z - v.z) * v.k + H / 2 - bh / 2, bw, bh); drawTop();
    const m = [20, 50, 100, 200, 500, 1000, 2000, 5000].find(m => m * v.k > 60) ?? 5000; foot.textContent = m >= 1000 ? m / 1000 + ' km' : m + ' m'; foot.style.width = m * v.k + 'px';
    dirty = stale; return true;
  };

  // ---- picking
  const nearStreet = (x, z) => { let best = 45, n = ''; for (const w of ways){ if (!w.n) continue; const p = w.p; for (let i = 0; i + 3 < p.length; i += 2){ const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(p[i] + dx * t - x, p[i + 1] + dz * t - z); if (d < best){ best = d; n = w.n; } } } return n; };
  const pinned = () => { const w = waypoint(); return !!(w && sel && (w.item === sel || Math.hypot(w.x - sel.x, w.z - sel.z) < 1)); };
  // a place with a story of its own: what it is, who uses it, its history, and the way to it from a gate or a station
  const info = $('#bmInfo'), trip = { drive: false, from: 0 }; let told = null;
  const sayTrip = () => { const o = info.querySelector('output'), t = pinned() && waypoint().trip; if (!o) return; o.textContent = t ? `${fmt(t.dist)}, about ${Math.max(1, Math.round(t.eta / 60))} min ${trip.drive ? 'by car on clear roads' : 'on foot'}` + (t.streets.length ? ', along ' + (t.streets.length > 7 ? [...t.streets.slice(0, 3), '…', ...t.streets.slice(-3)] : t.streets).join(', ') : '') : pinned() ? 'No joined way found in the map data.' : ''; info.querySelector('.bmFrom').hidden = !(pinned() && trip.from); };
  const drawInfo = i => {
    info.hidden = !i?.info; if (!i?.info){ told = null; return; } if (told === i){ sayTrip(); return; } told = i; info.scrollTop = 0; info.replaceChildren();
    for (const [t, s] of [['', i.info.what], ['Used for: ', i.info.who], ['History: ', i.info.past]]){ if (!s) continue; const p = document.createElement('p'), b = document.createElement('i'); b.textContent = t; p.append(b, s); info.append(p); }
    if (!starts) return; const row = document.createElement('div'), lab = document.createElement('label'), from = document.createElement('select'), out = document.createElement('output'), go1 = document.createElement('button');
    const fill = () => { from.replaceChildren(...['Where I am', ...starts[trip.drive ? 'drive' : 'walk'].map(s => s[0])].map((n, k) => { const o = document.createElement('option'); o.value = k; o.textContent = n; return o; })); from.value = trip.from; for (const b of row.children) b.setAttribute('aria-pressed', (b.dataset.d === '1') === trip.drive); };
    for (const [n, d] of [['Walk', 0], ['Drive', 1]]){ const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.d = d; b.onclick = () => { trip.drive = !!d; trip.from = 0; fill(); if (pinned()) pinWay(); else sayTrip(); }; row.append(b); }
    lab.append('Directions from', from); from.onchange = () => { trip.from = +from.value; pinWay(); }; go1.type = 'button'; go1.className = 'bmFrom'; go1.textContent = 'Start there'; go1.style.marginTop = '8px'; go1.onclick = () => { const s = starts[trip.drive ? 'drive' : 'walk'][trip.from - 1]; if (!s) return; hide(); go({ name: s[0], x: s[1], z: s[2], point: true }); way(i, { drive: trip.drive }); const w = waypoint(); if (w) w.item = i; };
    out.setAttribute('aria-live', 'polite'); info.append(row, lab, out, go1); fill(); sayTrip();
  };
  const pinWay = () => { const s = sel.info && starts?.[trip.drive ? 'drive' : 'walk'][trip.from - 1]; way(sel, sel.info ? { from: s && [s[1], s[2]], drive: trip.drive, quiet: true } : undefined); const n = waypoint(); if (n) n.item = sel; showCard(); const r = route(); if (r?.length > 1){ let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r){ a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } const thin = W < 700, L = thin ? 0 : 352, T = 120, R1 = thin ? 40 : 90, B = thin ? card.offsetHeight + 50 : 60, k = Math.min((W - L - R1 - 50) / Math.max(60, c - a), Math.max(90, H - T - B) / Math.max(60, d - b), 2.5); v = { x: (a + c) / 2 + (R1 - L) / 2 / k, z: (b + d) / 2 + (B - T) / 2 / k, k };      // in the part of the map the card leaves free
    change(); moved = 0; } };
  const showCard = () => {
    const w = waypoint(), i = sel; dirty = true; card.hidden = false; const c = pos(), b = card.querySelector('b'), s = card.querySelector('small'), row = card.querySelector(':scope > div'); drawInfo(i);
    if (!i){ b.textContent = w ? 'Pinned: ' + (w.name || 'point on the map') : 'Where to?'; s.textContent = w ? 'Follow the yellow line' : hint; row.style.display = w ? '' : 'none'; $('#bmPin').textContent = 'Remove pin'; $('#bmGo').style.display = 'none'; return; }
    const r = route(); let far = Math.hypot(i.x - c.x, i.z - c.z), t = ' away'; if (pinned() && r?.length > 1){ far = 0; for (let j = 1; j < r.length; j++) far += Math.hypot(r[j][0] - r[j - 1][0], r[j][1] - r[j - 1][1]); t = ' along the yellow line'; }
    b.textContent = i.name; s.textContent = [i.point ? '' : groupOf(i) === 'Landmarks' ? 'Landmark' : i.group, fmt(far) + t].filter(Boolean).join(' · '); row.style.display = ''; $('#bmGo').style.display = ''; $('#bmPin').textContent = pinned() ? 'Remove pin' : 'Pin the way';
  };
  const pick = i => { sel = i; showCard(); };
  const tap = (X, Y) => { closeList(); let best = 24, hit = null; for (const s of shown){ const d = Math.hypot(s[0] - X, s[1] - Y); if (d < best){ best = d; hit = s[2]; } } if (hit) return pick(hit); const x = wx(X), z = wz(Y); if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return pick(null); const n = nearStreet(x, z); pick({ name: n ? 'Point on ' + n : 'Point on the map', x, z, point: true, group: '' }); };
  const flyTo = (x, z, k) => { v = { x, z, k: Math.max(v.k, k) }; change(); moved = 0; };
  const zoom = (f, X = W / 2, Y = H / 2) => { const x = wx(X), z = wz(Y); v.k = Math.max(least(), Math.min(MAX, v.k * f)); v.x = x - (X - W / 2) / v.k; v.z = z - (Y - H / 2) / v.k; change(); };
  $('#bmPin').onclick = () => { const w = waypoint(); if (!sel || pinned()){ if (w) stopWay(); showCard(); return; } pinWay(); };
  $('#bmGo').onclick = () => { const i = sel; hide(); go(i); };
  $('#bmIn').onclick = () => { zoom(1.6); moved = 0; }; $('#bmOut').onclick = () => { zoom(1 / 1.6); moved = 0; }; $('#bmMe').onclick = () => { const c = pos(); flyTo(c.x, c.z, .8); }; $('#bmClose').onclick = () => hide();

  // ---- hands: drag, two fingers, wheel, keys
  const P = new Map(); let start = null, wide = 0; const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); start = P.size === 1 ? [...at(e), false] : start && [start[0], start[1], true]; if (P.size === 2){ const [a, b] = [...P.values()]; wide = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
  cv.onpointermove = e => {
    const o = P.get(e.pointerId); if (!o) return; const n = at(e);
    if (P.size === 1){ if (!start[2] && Math.hypot(n[0] - start[0], n[1] - start[1]) < 7) return; start[2] = true; cv.classList.add('drag'); v.x -= (n[0] - o[0]) / v.k; v.z -= (n[1] - o[1]) / v.k; P.set(e.pointerId, n); change(); }
    else { const [a, b] = [...P.values()], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; P.set(e.pointerId, n); const [c, d] = [...P.values()], q = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2], w = Math.hypot(c[0] - d[0], c[1] - d[1]); v.x -= (q[0] - m[0]) / v.k; v.z -= (q[1] - m[1]) / v.k; zoom(w / (wide || w), q[0], q[1]); wide = w; }
  };
  cv.onpointerup = cv.onpointercancel = e => { const had = P.delete(e.pointerId); cv.classList.remove('drag'); if (had && !P.size && start && !start[2] && e.type === 'pointerup') tap(start[0], start[1]); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), ...at(e)); }, { passive: false });
  cv.ondblclick = e => zoom(1.8, ...at(e));
  addEventListener('keydown', e => {
    if (!open){ if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test(e.target.tagName)){ e.preventDefault(); show(); } return; }
    if (e.key === 'Tab'){ const F = [...el.querySelectorAll('input,button,select,a,canvas')].filter(q => q.offsetParent), i = F.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === F.length - 1){ e.preventDefault(); F[e.shiftKey ? F.length - 1 : 0].focus(); } e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation();      // the city does not move under the map
    if (e.key === 'Escape'){ if (list.style.display === 'block') closeList(); else hide(); return; }
    if (e.target.tagName === 'SELECT') return;
    if (e.target === find){ if (e.key === 'Enter') list.querySelector('button')?.click(); if (e.key === 'ArrowDown'){ e.preventDefault(); list.querySelector('button')?.focus(); } return; }
    if (e.target.parentElement === list && /Arrow(Up|Down)/.test(e.key)){ e.preventDefault(); (e.key === 'ArrowDown' ? e.target.nextElementSibling : e.target.previousElementSibling ?? find)?.focus(); return; }
    if (e.code === 'KeyM') return hide(); const s = 90 / v.k, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (d){ e.preventDefault(); v.x += d[0]; v.z += d[1]; change(); } else if (/^[+=]$/.test(e.key)) zoom(1.4); else if (/^[-_]$/.test(e.key)) zoom(1 / 1.4); else if (e.key === 'Enter' && e.target === cv) tap(W / 2, H / 2);
  }, true);

  // ---- search and groups
  const closeList = () => { list.style.display = 'none'; };
  const draw = () => { const q = find.value.trim(); if (!q){ closeList(); return; } const c = pos(), L = search(items, q, '', c).slice(0, 25); list.replaceChildren(...L.map(i => { const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = i.name; s.textContent = [i.group, fmt(Math.hypot(i.x - c.x, i.z - c.z)) + ' away'].filter(Boolean).join(' · '); b.append(s); b.onclick = () => { closeList(); find.blur(); if (group && groupOf(i) !== group) setGroup(''); flyTo(i.x, i.z, 1.4); pick(i); }; return b; })); if (!L.length) list.append(Object.assign(document.createElement('p'), { textContent: 'No place with that name. Try a shorter word.' })); list.style.display = 'block'; list.scrollTop = 0; };
  find.oninput = draw; find.onfocus = draw;
  const setGroup = n => { group = n; dirty = true; for (const c of chips.children) c.setAttribute('aria-pressed', c.dataset.g === group); };
  const setChips = () => { const have = new Set(items.map(groupOf)); chips.replaceChildren(...Object.keys(SIGN).filter(n => have.has(n)).map(n => { const b = document.createElement('button'); b.type = 'button'; b.dataset.g = n; b.setAttribute('aria-pressed', n === group); b.innerHTML = `<i style="background:${COLOR[n]}"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${SIGN[n]}"/></svg></i>`; b.append(n); b.onclick = () => { closeList(); setGroup(group === n ? '' : n); }; return b; })); };
  setChips(); places.then(p => { items = placeItems(p, spots); setChips(); dirty = true; }).catch(() => {});

  const size = () => { if (!open) return; W = innerWidth; H = innerHeight; R = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * R); cv.height = Math.round(H * R); bv = null; change(); };
  addEventListener('resize', size);
  const show = () => { if (open) return; open = true; back = document.activeElement; el.classList.add('open'); size(); const c = pos(); v.x = c.x; v.z = c.z; if (first){ v.k = W < 700 ? .3 : .34; first = false; } change(); moved = 0; sel = null; find.value = ''; closeList(); showCard(); cv.focus({ preventScroll: true }); wake(true); };
  const hide = () => { if (!open) return; open = false; P.clear(); el.classList.remove('open'); find.blur(); back?.focus?.({ preventScroll: true }); back?.blur?.(); base.width = base.height = 1; bv = null; wake(false); };
  // open the map on one place, by name
  const find1 = name => { const i = items.find(i => i.name === name); if (!i) return; show(); flyTo(i.x, i.z, 1.4); pick(i); };
  return { show, hide, frame, pick, showPlace: find1, get isOpen(){ return open; }, get view(){ return { ...v }; }, screen: (x, z) => [sx(x), sy(z)], get items(){ return items; }, get shown(){ return shown; } };
}

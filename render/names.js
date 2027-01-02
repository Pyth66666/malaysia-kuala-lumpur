// Real name boards: every named place in data/<city>_places.json gets a board on the wall that faces the street, or a post sign
// where there is no building. All boards share one texture and one mesh. Also the floating labels over the main landmarks.
import * as THREE from 'three';
import { canvas, LITE } from './util.js';

// kind -> group shown in the place finder, board colours
export const KINDS = {
  hospital: ['Health', '#1b5fae', '#ffffff'], clinic: ['Health', '#1f7a6d', '#ffffff'], police: ['Police & fire', '#1c3b8f', '#ffffff'], fire: ['Police & fire', '#b3231f', '#ffffff'],
  market: ['Shops', '#b5651d', '#ffffff'], shop: ['Shops', '#8c2f39', '#ffffff'], food: ['Food', '#c4561b', '#ffffff'], bank: ['Banks', '#27364d', '#ffe08a'], fuel: ['Petrol', '#1f6b45', '#ffffff'],
  school: ['Schools', '#2d5a3a', '#ffffff'], worship: ['Worship', '#2f7d5b', '#fff3cf'], gov: ['Offices', '#33506e', '#ffffff'], office: ['Offices', '#4a4f57', '#ffffff'], leisure: ['Parks & hotels', '#3c6e47', '#ffffff'], poi: ['Parks & hotels', '#6a4a7a', '#ffffff'], station: ['Stations', '#2a6fdb', '#ffffff'], campus: ['UTM KL', '#7a1f33', '#ffffff'],
};
const FOOT = new Set(['footway', 'path', 'cycleway', 'steps', 'track', 'pedestrian']);
const onSeg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return [ax + dx * t, az + dz * t, t]; };
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };

// where the board of a place goes: { x, z, nx, nz, w, wall }. Pure geometry.
export function boardFor(p, list, ways){
  const segs = []; for (const w of ways){ if (FOOT.has(w.h) || w.t) continue; for (let i = 0; i + 3 < w.p.length; i += 2){ const [x, z] = onSeg(p.x, p.z, w.p[i], w.p[i + 1], w.p[i + 2], w.p[i + 3]); if (Math.hypot(x - p.x, z - p.z) < 140) segs.push([w.p[i], w.p[i + 1], w.p[i + 2], w.p[i + 3], w.h === 'service' ? 8 : 0]); } }
  const road = (x, z) => { let d = 1e9, at = null; for (const s of segs){ const q = onSeg(x, z, s[0], s[1], s[2], s[3]), k = Math.hypot(q[0] - x, q[1] - z) + s[4]; if (k < d){ d = k; at = q; } } return [d, at]; };
  let b = null, bd = 14; for (const k of list){ const r = k.ring; if (Math.abs(r[0][0] - p.x) > 160 || Math.abs(r[0][1] - p.z) > 160) continue; if (inside(r, p.x, p.z)){ b = k; break; } for (let i = 0; i + 1 < r.length; i++){ const [x, z] = onSeg(p.x, p.z, ...r[i], ...r[i + 1]), d = Math.hypot(x - p.x, z - p.z); if (d < bd){ bd = d; b = k; } } }
  if (b){
    let best = null, bs = 1e9; const r = b.ring; let a = 0; for (let i = 0; i + 1 < r.length; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; const sg = a > 0 ? 1 : -1;
    for (let i = 0; i + 1 < r.length; i++){ const [ax, az] = r[i], [bx, bz] = r[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 3.4) continue;
      const w = Math.min(L - .4, b.area > 900 && p.o ? 9 : 5.6), m = (w / 2 + .1) / L, t = Math.max(m, Math.min(1 - m, onSeg(p.x, p.z, ax, az, bx, bz)[2])), x = ax + (bx - ax) * t, z = az + (bz - az) * t, nx = (bz - az) / L * sg, nz = -(bx - ax) / L * sg, [rd, at] = road(x, z);
      const away = at && (at[0] - x) * nx + (at[1] - z) * nz < 0 ? 40 : 0, tight = list.some(k => k !== b && Math.abs(k.ring[0][0] - x) < 160 && Math.abs(k.ring[0][1] - z) < 160 && (inside(k.ring, x + nx * 5, z + nz * 5) || inside(k.ring, x + nx * 11, z + nz * 11))) ? 14 : 0, s = Math.hypot(x - p.x, z - p.z) * (p.o ? .3 : 1) + rd + away + tight; if (s < bs){ bs = s; best = { x, z, nx, nz, w, h: b.top - b.base, base: b.base, wall: true }; } }
    if (best) return best;
  }
  const [, at] = road(p.x, p.z), d = at ? Math.hypot(at[0] - p.x, at[1] - p.z) || 1 : 1; return { x: p.x, z: p.z, nx: at ? (at[0] - p.x) / d : 0, nz: at ? (at[1] - p.z) / d : 1, w: 4.4, h: 0, base: 0, wall: false };
}

export function buildNames(places, list, ways, groundAt){
  const all = places.filter(p => p.name && KINDS[p.k] && p.k !== 'station' && !p.face), group = new THREE.Group(), used = []; group.name = 'NameBoards'; group.userData.noDrape = true;
  const CW = LITE ? 256 : 512, CH = CW / 4, COL = all.length > 440 ? 8 : 4, rows = Math.ceil(all.length / COL), c = canvas(CW * COL, Math.max(CH, rows * CH)), g = c.getContext('2d'), pos = [], nor = [], uv = [], idx = [], col = [], body = [], bn = [];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const quad = (P, n, uvs) => { const o = pos.length / 3; for (let i = 0; i < 4; i++){ pos.push(...P[i]); nor.push(...n); uv.push(...uvs[i]); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const box = (x, y, z, ux, uz, w, h, d) => { const nx = uz * -1, nz = ux; for (const [a, b, f] of [[1, 0, 1], [-1, 0, 1], [0, 1, 0], [0, -1, 0]]){ const V = f ? [[a * w / 2, -1], [a * w / 2, 1]] : [[-w / 2, b], [w / 2, b]], q = V.map(([s, t]) => [x + ux * s + nx * t * d / 2, z + uz * s + nz * t * d / 2]), N = f ? [ux * a, 0, uz * a] : [nx * b, 0, nz * b]; for (const [i, k] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]){ body.push(q[i][0], y + k * h, q[i][1]); bn.push(...N); } }
    for (const k of [0, 1]) for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]){ body.push(x + ux * s * w / 2 + nx * t * d / 2, y + k * h, z + uz * s * w / 2 + nz * t * d / 2); bn.push(0, k ? 1 : -1, 0); } };
  all.forEach((p, i) => {
    const f = boardFor(p, list, ways), [, bg, fg] = KINDS[p.k], cx = (i % COL) * CW, cy = Math.floor(i / COL) * CH, s = p.name.toUpperCase(); const back = [10, 8, 6.5, 5, 4].find(d => !list.some(b => Math.abs(b.ring[0][0] - f.x) < 200 && Math.abs(b.ring[0][1] - f.z) < 200 && (inside(b.ring, f.x + f.nx * d, f.z + f.nz * d) || inside(b.ring, f.x + f.nx * (d + 2.8), f.z + f.nz * (d + 2.8))))) ?? 3.5; p.face = [f.x + f.nx * back, f.z + f.nz * back, f.x, f.z];
    g.fillStyle = bg; g.fillRect(cx, cy, CW, CH); g.strokeStyle = fg; g.globalAlpha = .5; g.lineWidth = CW / 128; g.strokeRect(cx + CW * .012, cy + CW * .012, CW * .976, CH - CW * .024); g.globalAlpha = 1; g.fillStyle = fg;
    let px = CH * .5; g.font = `800 ${px}px system-ui`; let lines = [s]; if (g.measureText(s).width > CW * .92 && s.includes(' ')){ const W = s.split(' '); let k = 1, bestW = 1e9; for (let q = 1; q < W.length; q++){ const m = Math.max(g.measureText(W.slice(0, q).join(' ')).width, g.measureText(W.slice(q).join(' ')).width); if (m < bestW){ bestW = m; k = q; } } lines = [W.slice(0, k).join(' '), W.slice(k).join(' ')]; px = CH * .36; g.font = `800 ${px}px system-ui`; }
    const wide = Math.max(...lines.map(l => g.measureText(l).width)); if (wide > CW * .92){ px *= CW * .92 / wide; g.font = `800 ${px}px system-ui`; } lines.forEach((l, q) => g.fillText(l, cx + CW / 2, cy + CH * (lines.length > 1 ? .3 + q * .42 : .53)));
    // the board covers the painted shop sign behind it. Boards stand proud of the covered walkway; two on the same wall stack up instead of overlapping
    let w = f.w, h = w / 4, y = f.wall ? Math.min(2.95, Math.max(2.4, f.h - h - .2)) : 2.6; const out = f.wall ? 1.95 : 0; for (let t = 0; t < 4; t++) if (used.some(u => Math.hypot(u[0] - f.x, u[1] - f.z) < (u[2] + w) / 2 && Math.abs(u[3] - y) < h)) y += h + .12; used.push([f.x, f.z, w, y]);
    const gy = f.wall ? f.base : groundAt(f.x, f.z), ux = -f.nz, uz = f.nx, X = f.x + f.nx * out, Z = f.z + f.nz * out, y0 = gy + y, U = [cx / c.width, (cx + CW) / c.width], V = [1 - (cy + CH) / c.height, 1 - cy / c.height];
    // seen from the street the text runs from the viewer's left, which is the -u side
    const face = (sx, d) => quad([[X - ux * w / 2 * sx + f.nx * d, y0, Z - uz * w / 2 * sx + f.nz * d], [X + ux * w / 2 * sx + f.nx * d, y0, Z + uz * w / 2 * sx + f.nz * d], [X + ux * w / 2 * sx + f.nx * d, y0 + h, Z + uz * w / 2 * sx + f.nz * d], [X - ux * w / 2 * sx + f.nx * d, y0 + h, Z - uz * w / 2 * sx + f.nz * d]], [f.nx * Math.sign(d), 0, f.nz * Math.sign(d)], [[U[1], V[0]], [U[0], V[0]], [U[0], V[1]], [U[1], V[1]]]);
    face(1, .04); if (f.wall) box(X - f.nx * (out / 2 + .02), y0, Z - f.nz * (out / 2 + .02), ux, uz, w, h, out); else { face(-1, -.04); for (const q of [-1, 1]) box(X + ux * q * w * .42, gy, Z + uz * q * w * .42, ux, uz, .14, y + h, .07); }
  });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const mat = new THREE.MeshStandardMaterial({ map: t, roughness: .6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 });
  const B = new THREE.BufferGeometry(); B.setAttribute('position', new THREE.Float32BufferAttribute(body, 3)); B.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3)); const bm = new THREE.Mesh(B, new THREE.MeshStandardMaterial({ color: 0xb9bcbc, roughness: .8, side: THREE.DoubleSide })); bm.castShadow = true;
  const m = new THREE.Mesh(G, mat); m.name = 'RealNames'; bm.name = 'BoardBoxes'; group.add(m, bm);
  return { group, count: all.length, taken: (x, z) => used.some(u => Math.hypot(u[0] - x, u[1] - z) < u[2] / 2 + 2.4), setNight(on){ mat.emissiveIntensity = on ? .8 : .12; } };
}

// Labels that float over the main landmarks: same size on screen at any distance, readable through buildings, hidden when far or very near
export function buildLabels(labels, groundAt){
  const group = new THREE.Group(); group.name = 'PlaceLabels'; group.userData.noDrape = true;
  const S = labels.map(l => { const c = canvas(512, 96), g = c.getContext('2d'); g.font = '700 44px system-ui'; const w = Math.min(500, g.measureText(l.n).width + 44); g.fillStyle = l.me ? 'rgba(42,33,86,.95)' : 'rgba(10,15,35,.82)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, 72, 20); g.fill(); g.strokeStyle = l.me ? '#ffc233' : 'rgba(127,211,255,.8)'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(244, 79); g.lineTo(268, 79); g.lineTo(256, 95); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.n, 256, 46, 470);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false, toneMapped: false })); s.center.set(.5, 0); s.position.set(l.x, groundAt(l.x, l.z) + (l.y ?? 14), l.z); s.renderOrder = 20; s.raycast = () => {}; group.add(s); return s; });
  return { group, update(cam, tall){ const k = tall ? .3 : .22; for (const s of S){ const d = Math.hypot(cam.x - s.position.x, cam.z - s.position.z); s.visible = d > 30 && d < 800; if (s.visible){ s.scale.set(k, k * 96 / 512, 1); s.material.opacity = Math.min(1, (d - 30) / 30, (800 - d) / 200); } } } };
}

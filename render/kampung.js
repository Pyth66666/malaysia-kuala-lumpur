// Kampung Baru: the Malay village in the middle of Kuala Lumpur. Its small footprints are houses on their own plots, not shop rows: timber upper floors on
// concrete posts or on a plastered ground floor, louvred windows, steep zinc or tiled roofs, a porch with steps. Only along the food streets some stay shops.
import { CITY } from '../game/cities.js';
import { hash1, hash2, lin } from './util.js';

const EDGE = [[-953, -1036], [-150, -1036], [-150, -590], [-300, -480], [-400, -412], [-640, -372], [-770, -325], [-890, -190], [-1026, -140], [-985, -330], [-956, -530]];
const SHOPS = /^Jalan (Raja Muda Musa|Raja Alang|Raja Uda|Haji Hassan Salleh|Raja Abdullah|Raja Muda Abdul Aziz)$/, ROAD = /^(primary|secondary|tertiary|residential|unclassified|living_street|service)$/;
export const inKampung = (x, z) => { if (CITY.id !== 'kl' || x < -1026 || x > -150 || z < -1036 || z > -140) return false; let c = false; for (let i = 0, j = EDGE.length - 1; i < EDGE.length; j = i++) if ((EDGE[i][1] > z) !== (EDGE[j][1] > z) && x < (EDGE[j][0] - EDGE[i][0]) * (z - EDGE[i][1]) / (EDGE[j][1] - EDGE[i][1]) + EDGE[i][0]) c = !c; return c; };
const WOOD = ['#d6cdb8', '#a9b9ac', '#e9e3d3', '#a7b8bf', '#a08872', '#d9cda0', '#c3cbbb', '#8d7664', '#f0ebdf', '#d2b3a4', '#b1bac2', '#93a592'].map(lin), ZINC = ['#8f9698', '#7f4b38', '#9aa3a6', '#a45a41', '#5f7f9b', '#56785f', '#868b8b', '#93503c'].map(lin), POST = lin('#c9c4b8'), STEP = lin('#aaa59a'), TIMBER = lin('#7a5638'), PALE = lin('#ded8c8');

// which footprints are houses, how each one stands and which way it faces
export function kampungPlan(ways){
  const S = []; for (const w of ways){ if (w.t || !ROAD.test(w.h)) continue; const p = w.p; for (let i = 0; i + 3 < p.length; i += 2) if (inKampung(p[i], p[i + 1]) || inKampung(p[i + 2], p[i + 3])) S.push([p[i], p[i + 1], p[i + 2], p[i + 3], (w.w || 5) / 2, SHOPS.test(w.n ?? ''), w.h === 'service']); }
  const near = (x, z, pick) => { let best = null, bd = 1e9; for (const s of S){ if (pick && !pick(s)) continue; const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), X = s[0] + dx * t, Z = s[1] + dz * t, d = Math.hypot(X - x, Z - z) - s[4]; if (d < bd){ bd = d; best = [X, Z, d]; } } return best; };
  const corners = new Map(), K = (x, z) => Math.round(x * 2) * 1048576 + Math.round(z * 2);
  return { S, near, touch(list){ for (const b of list) if (inKampung(...b.ring[0])) for (const [x, z] of b.ring.slice(0, -1)) corners.set(K(x, z), (corners.get(K(x, z)) || 0) + 1); },
    house(b, area, box, H){ const { cx, cz } = box; if (!inKampung(cx, cz) || b.glass || b.h > 10.01 || area < 42 || area > 620 || box.w > 40) return null; if (b.ring.some(([x, z]) => corners.get(K(x, z)) > 1)) return null;
      const far = near(cx, cz); if (!far) return null; const shop = near(cx, cz, s => s[5]); if (shop && shop[2] < box.d * .5 + 11 && H < .5) return null;
      // faces the street on whichever side of the house that is
      const vx = far[0] - cx, vz = far[1] - cz, a = vx * box.ux + vz * box.uz, c = -vx * box.uz + vz * box.ux, long = Math.abs(a) / box.w < Math.abs(c) / box.d, f = long ? [-box.uz * Math.sign(c), box.ux * Math.sign(c)] : [box.ux * Math.sign(a), box.uz * Math.sign(a)], half = long ? box.d / 2 : box.w / 2, wide = long ? box.w : box.d;
      const k = area > 330 ? 'half' : H < .36 ? 'stilt' : H < .66 ? 'half' : 'low', raise = k === 'stilt' ? 1.25 + hash1(H * 3e8) * .75 : 0, floors = k === 'half' ? 2 : 1;
      return { kind: k, raise, floors, h: raise + floors * 3.05 + .15, row: k === 'stilt' ? 1 + 2 * (H * 97 % 1 < .5) : k === 'half' ? 2 * (H * 97 % 1 < .5) : 2 * (H * 53 % 1 < .5), wall: WOOD[hash1(H * 6e8) * WOOD.length | 0], roof: ZINC[hash1(H * 8e8) * ZINC.length | 0], tile: hash1(H * 2e8) < .3, f, half, wide, gap: Math.max(0, far[2] - half), long, cx, cz, H }; } };
}

// posts, steps and porch of one house, as plain coloured quads. `tri` adds a triangle seen from both sides.
export function kampungParts(o, base, groundAt, tri, ring, box){
  const [fx, fz] = o.f, tx = -fz, tz = fx, U = [.1, .1], quad = (a, b, c, d, col) => { tri(a, b, c, U, U, U, col); tri(a, c, d, U, U, U, col); };
  // a box: middle across (t) and forward (f) from the middle of the house, underside y
  const P = (t, f, y) => [o.cx + tx * t + fx * f, y, o.cz + tz * t + fz * f], bar = (t, f, y, w, h, d, col, top = true) => { const x0 = t - w / 2, x1 = t + w / 2, z0 = f - d / 2, z1 = f + d / 2, Y = y + h, a = P(x0, z0, y), b = P(x1, z0, y), c = P(x1, z1, y), e = P(x0, z1, y), A = P(x0, z0, Y), B = P(x1, z0, Y), C = P(x1, z1, Y), E = P(x0, z1, Y); quad(a, b, B, A, col); quad(b, c, C, B, col); quad(c, e, E, C, col); quad(e, a, A, E, col); if (top) quad(A, B, C, E, col); };
  const floor = base + o.raise, off = o.wide > 7 ? (o.H * 31 % 1 - .5) * (o.wide - 6) : 0, h = o.half;
  if (o.raise){      // the underside, a beam round the edge, and posts on pads
    const n = ring.length - 1; for (let i = 0; i < n; i++){ const [ax, az] = ring[i], [bx, bz] = ring[i + 1], y = floor; quad([ax, y - .22, az], [bx, y - .22, bz], [bx, y + .04, bz], [ax, y + .04, az], TIMBER); }
    const nw = Math.max(1, Math.round(box.w / 3)), nd = Math.max(1, Math.round(box.d / 3)), pt = (x, z) => { const g = groundAt(x, z) - .1, e = .13; for (const [r, y0, y1, col] of [[.24, g, g + .32, STEP], [e, g + .3, floor - .1, POST]]){ const q = [[-r, -r], [r, -r], [r, r], [-r, r]]; for (let i = 0; i < 4; i++){ const [a, b] = q[i], [c, d] = q[(i + 1) % 4]; quad([x + a, y0, z + b], [x + c, y0, z + d], [x + c, y1, z + d], [x + a, y1, z + b], col); } } };
    const inside = (x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if ((ring[i][1] > z) !== (ring[j][1] > z) && x < (ring[j][0] - ring[i][0]) * (z - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c; return c; };
    for (let i = 0; i <= nw; i++) for (let j = 0; j <= nd; j++){ const a = (i / nw - .5) * (box.w - .5), c = (j / nd - .5) * (box.d - .5), x = box.cx + box.ux * a - box.uz * c, z = box.cz + box.uz * a + box.ux * c; if (inside(x, z)) pt(x, z); } }
  const deep = Math.min(o.kind === 'low' ? 4.4 : 2.3, o.gap - 1.1), w = Math.min(o.wide - .4, o.kind === 'low' ? 4.2 : 3.2), g = groundAt(o.cx + tx * off + fx * (h + deep), o.cz + tz * off + fz * (h + deep));
  if (deep < 1.1) return; const top = floor + 2.62, low = floor + 2.25, r = .3;      // a lean-to roof on two posts
  { const a = P(off - w / 2 - r, h - .05, top), b = P(off + w / 2 + r, h - .05, top), c = P(off + w / 2 + r, h + deep + r, low), d = P(off - w / 2 - r, h + deep + r, low); quad(a, b, c, d, o.roof); const dn = v => [v[0], v[1] - .14, v[2]]; quad(d, c, dn(c), dn(d), TIMBER); quad(a, d, dn(d), dn(a), TIMBER); quad(b, c, dn(c), dn(b), TIMBER); }
  for (const s of [-1, 1]) bar(off + s * (w / 2 - .1), h + deep - .1, g - .1, .13, low - g + .02, .13, o.raise ? TIMBER : POST, false);
  if (o.kind === 'stilt'){ bar(off, h + deep / 2, floor - .16, w, .16, deep, TIMBER); const rise = floor - g, n = Math.max(2, Math.round(rise / .2)), run = .27;
    for (let i = 0; i < n; i++) bar(off, h + deep + run * (i + .5), g - .15, 1.35, rise * (n - i) / (n + 1) + .15, run, STEP);      // concrete steps
    for (const s of [-1, 1]){ bar(off + s * (w / 2 + .72) / 2 , h + deep - .05, floor + .78, Math.max(.2, w / 2 - .74), .06, .06, PALE); bar(off + s * (w / 2 - .05), h + deep / 2, floor + .78, .06, .06, deep, PALE); for (let q = 0; q < deep; q += .22) bar(off + s * (w / 2 - .05), h + q + .1, floor, .035, .8, .035, PALE, false); for (let q = .8; q < w / 2; q += .22) bar(off + s * q, h + deep - .05, floor, .035, .8, .035, PALE, false); } }
  else bar(off, h + deep / 2, g - .1, w, .2, deep, STEP);
}
export { hash2 };

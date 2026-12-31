// The stations of the LRT, MRT and monorail as one sees them from the street: a glazed concourse hanging under the tracks, legs, covered stairs down
// to the pavement, platforms with screens and benches, a curved roof on ribs, and the name on both sides in the colour of the line.
// Everything follows the track by itself, so a station on a bend is bent.
import * as THREE from 'three';
import { canvas, flatNormals, Grow, lin } from './util.js';

const COL = { white: '#e6e3da', grey: '#b5b3ab', dark: '#3d4145', steel: '#8f959a', floor: '#c6c1b5', yellow: '#e8b51c', wood: '#8a6748' }; for (const k in COL) COL[k] = lin(COL[k]);

export class Stations {
  constructor(groundAt, onRoad){ this.g = groundAt; this.onRoad = onRoad ?? (() => false); this.p = new Grow(); this.c = new Grow(); this.glass = new Grow(); this.light = new Grow(); this.names = []; }
  quad(a, b, c, d, col){ this.p.quad(a, b, c, d); this.c.rgb(col, 6); }
  // c: the track, i: sample at the middle, half: half the length, mid: how far to the side the middle of the station is, w: half the width
  build({ c, i, half, mid, w, name, code, color, screens }){
    const S = c.S, q = S[i], line = new THREE.Color(color ?? 0x5a6a78).toArray(), G = this.g, n = Math.floor(half / 5), F = (s, off, dy) => { const f = Math.max(0, Math.min(S.length - 1.001, i + s / 10)), k = f | 0, t = f - k, a = S[k], b = S[k + 1], nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t; return [a.x + (b.x - a.x) * t + nx * (mid + off), a.y + (b.y - a.y) * t + dy, a.z + (b.z - a.z) * t + nz * (mid + off)]; };
    // a bar with a rectangular section along the track, from s0 to s1
    const run = (s0, s1, o0, o1, y0, y1, col, step = 5) => { const m = Math.max(1, Math.round((s1 - s0) / step)); for (let k = 0; k < m; k++){ const a = s0 + (s1 - s0) * k / m, b = s0 + (s1 - s0) * (k + 1) / m, P = [[o0, y0], [o1, y0], [o1, y1], [o0, y1]]; for (let j = 0; j < 4; j++){ const u = P[j], v = P[(j + 1) % 4]; this.quad(F(a, ...u), F(b, ...u), F(b, ...v), F(a, ...v), col); } if (k === 0) this.quad(...P.map(u => F(a, ...u)), col); if (k === m - 1) this.quad(...P.map(u => F(b, ...u)), col); } };
    const pane = (s0, s1, off, y0, y1, step = 5) => { const m = Math.max(1, Math.round((s1 - s0) / step)); for (let k = 0; k < m; k++){ const a = s0 + (s1 - s0) * k / m, b = s0 + (s1 - s0) * (k + 1) / m; this.glass.quad(F(a, off, y0), F(b, off, y0), F(b, off, y1), F(a, off, y1)); } };
    const lamp = (s0, s1, o0, o1, y) => this.light.quad(F(s0, o0, y), F(s1, o0, y), F(s1, o1, y), F(s0, o1, y));
    const leg = (s, off, y0, y1, r, col) => { const [x, , z] = F(s, off, 0), N = 8; for (let k = 0; k < N; k++){ const a = k / N * 6.2832, b = (k + 1) / N * 6.2832; this.quad([x + Math.cos(a) * r, y0, z + Math.sin(a) * r], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r], [x + Math.cos(b) * r, y0, z + Math.sin(b) * r], col); } };
    const high = q.y - q.g > 6, rise = Math.min(2.4, w * .26), roofY = o => 5.1 + rise * (1 - (o / w) ** 2), H = half + 2;
    // ---- the roof: a shell with a thickness, dark ribs under it, a coloured edge
    const N = 10, arc = Array.from({ length: N + 1 }, (_, k) => -w - .9 + (2 * w + 1.8) * k / N);
    for (let s = -H; s < H - .1; s += 2 * H / (2 * n)){ const e = s + 2 * H / (2 * n); for (let k = 0; k < N; k++){ const a = arc[k], b = arc[k + 1], ya = roofY(a), yb = roofY(b), sky = k === 4 || k === 5; if (sky) this.glass.quad(F(s, a, ya + .02), F(e, a, ya + .02), F(e, b, yb + .02), F(s, b, yb + .02)); else this.quad(F(s, a, ya + .16), F(e, a, ya + .16), F(e, b, yb + .16), F(s, b, yb + .16), COL.steel); if (!sky) this.quad(F(s, a, ya), F(e, a, ya), F(e, b, yb), F(s, b, yb), COL.white); }
      for (let k = 0; k < N; k++){ const a = arc[k], b = arc[k + 1]; this.quad(F(s, a, roofY(a) - .28), F(s, b, roofY(b) - .28), F(s, b, roofY(b)), F(s, a, roofY(a)), COL.dark); this.quad(F(s, a, roofY(a) - .28), F(s, b, roofY(b) - .28), F(s + .16, b, roofY(b) - .28), F(s + .16, a, roofY(a) - .28), COL.dark); }
      for (const o of [-w + .5, w - .5]) run(s, s + .16, o - .09, o + .09, 1, roofY(o), COL.dark, 9); }
    for (const e of [-1, 1]) for (let k = 0; k < N; k++) this.quad(F(H * e, arc[k], roofY(arc[k]) - .1), F(H * e, arc[k + 1], roofY(arc[k + 1]) - .1), F(H * e, arc[k + 1], roofY(arc[k + 1]) + .3), F(H * e, arc[k], roofY(arc[k]) + .3), line);
    for (const k of [-1, 1]){
      const o = k * w, e = k * (w + .9), ye = roofY(e); run(-H, H, e - .08, e + .08, ye - .25, ye + .32, line);
      // ---- the sides: a solid rail, glass over it, slats at the top for the wind to come through
      run(-half, half, o - .07, o + .07, .3, 2.05, COL.white); pane(-half, half, o, 2.05, 3.3); for (let y = 3.45; y < 4.9; y += .3) run(-half, half, o - .1, o + .1, y, y + .07, COL.steel, 10);
      // the platform's own things: guiding strips, benches, lamps
      const edge = k * (w - 4.4); run(-half, half, edge + k * .12, edge + k * .5, 1.0, 1.02, COL.yellow); if (w > 5) for (let s = -half + 9; s < half - 6; s += 17){ run(s, s + 2.2, o - k * .75, o - k * 1.2, 1.4, 1.47, COL.wood, 9); for (const d of [.2, 1.9]) run(s + d, s + d + .08, o - k * .8, o - k * 1.15, 1, 1.4, COL.dark, 9); }
      for (let s = -half + 3; s < half - 3; s += 6) lamp(s, s + 3.4, k * (w - 2.3), k * (w - 2.55), roofY(w - 2.4) - .34);
      if (screens){ pane(-half + 2, half - 2, edge + k * .06, 1, 2.7); run(-half + 2, half - 2, edge, edge + k * .16, 2.7, 3.15, COL.white); for (let s = -half + 2; s < half - 2; s += 2.6) run(s, s + .08, edge, edge + k * .1, 1, 2.7, COL.steel, 9); }
    }
    // ---- the concourse under the tracks, on legs
    if (high){
      const L = half * .62, top = -1.9, bot = -5.3, cw = w - .3, low = Math.max(bot, 3.4 - (q.y - q.g)); run(-L, L, -cw, cw, low - .35, low, COL.grey); run(-L, L, -cw, cw, top - .3, top, COL.white); run(-L - .1, L + .1, -cw - .12, cw + .12, top - .85, top - .3, line);
      for (const k of [-1, 1]){ run(-L, L, k * cw - .06, k * cw + .06, low, low + .95, COL.white); pane(-L, L, k * cw, low + .95, top - .85); for (let s = -L; s <= L + .01; s += 2 * L / Math.round(2 * L / 3)) run(s - .05, s + .05, k * cw - .1, k * cw + .1, low, top - .3, COL.steel, 9);
        for (let s = -L + 2; s < L - 2; s += 5) lamp(s, s + 2.4, k * (cw - 1.6), k * (cw - 1.9), top - .4); }
      for (const s of [-L, L]){ const a = [F(s, -cw, low), F(s, cw, low), F(s, cw, top - .85), F(s, -cw, top - .85)]; this.glass.quad(...a); run(s - .06, s + .06, -cw, cw, low, low + .9, COL.white, 9); }
      for (let s = -L + 4; s <= L - 3; s += (2 * L - 8) / Math.max(1, Math.round((2 * L - 8) / 13))) for (const k of [-1, 1]) for (const o of [cw - 1.2, cw - 2.6, cw + .1]){ const [x, y, z] = F(s, k * o, 0), g = G(x, z); if (this.onRoad(x, z, 0, .5)) continue; leg(s, k * o, g - .6, y + low - .3, .42, COL.grey); break; }
      // covered stairs, on whichever side comes down on open ground
      const drop = f => { const [x, y, z] = f; return y + low - G(x, z); }; let made = 0;
      for (const [k, d] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]){ if (made === 2) break; const s0 = d * (L - 12), o = k * (cw + 1.7), fall = drop(F(s0, o, 0)), long = Math.max(6, fall * 1.75), s1 = s0 + d * long, foot = F(s1, o, 0); if ([0, .35, .7, 1].some(t => { const [x, , z] = F(s0 + d * long * t, o, 0); return this.onRoad(x, z, 0, .4) || (t > .3 && this.block?.(x, z)); })) continue; made++;
        const gy = G(foot[0], foot[2]) - foot[1], st = Math.round(fall / .34), Y = t => low + (gy - low) * t, P = (t, a, y) => F(s0 + d * long * t, o + a, Y(t) + y); run(Math.min(s0 - d * 2.4, s0), Math.max(s0 - d * 2.4, s0), k * cw, o + k * 1.5, low - .3, low, COL.grey, 9);
        for (let j = 0; j < st; j++){ const a = j / st, b = (j + 1) / st, y = Y(a); this.quad(F(s0 + d * long * a, o - 1.4, y), F(s0 + d * long * a, o + 1.4, y), F(s0 + d * long * b, o + 1.4, y), F(s0 + d * long * b, o - 1.4, y), COL.floor); this.quad(F(s0 + d * long * b, o - 1.4, y), F(s0 + d * long * b, o + 1.4, y), F(s0 + d * long * b, o + 1.4, Y(b)), F(s0 + d * long * b, o - 1.4, Y(b)), COL.grey); }
        for (const a of [-1.5, 1.5]){ this.quad(P(0, a, -.45), P(1, a, -.45), P(1, a, .95), P(0, a, .95), COL.white); this.glass.quad(P(0, a, .95), P(1, a, .95), P(1, a, 2.5), P(0, a, 2.5)); for (let t = 0; t <= 1.001; t += .2) this.quad(P(t, a, .9), P(t + .012, a, .9), P(t + .012, a, 2.6), P(t, a, 2.6), COL.dark); }
        this.quad(P(0, -1.5, -.45), P(1, -1.5, -.45), P(1, 1.5, -.45), P(0, 1.5, -.45), COL.grey); this.quad(P(-.02, -1.8, 2.6), P(1.08, -1.8, 2.6), P(1.08, 1.8, 2.6), P(-.02, 1.8, 2.6), line); this.quad(P(-.02, -1.8, 2.75), P(1.08, -1.8, 2.75), P(1.08, 1.8, 2.75), P(-.02, 1.8, 2.75), COL.steel); }
      for (const k of [-1, 1]) this.names.push({ name, code, color: line, at: F(0, k * (cw + .2), (low + top) / 2 + .55), to: [F(-6.5, k * (cw + .2), 0), F(6.5, k * (cw + .2), 0)], h: 1.35, k });
    } else for (const k of [-1, 1]) this.names.push({ name, code, color: line, at: F(0, k * (w + .22), 2.75), to: [F(-6.5, k * (w + .22), 0), F(6.5, k * (w + .22), 0)], h: 1.3, k });
    for (const k of [-1, 1]) for (const s of [-half * .5, half * .5]) this.names.push({ name, code, color: line, at: F(s, k * (w - .16), 2.72), to: [F(s - 2.6, k * (w - .16), 0), F(s + 2.6, k * (w - .16), 0)], h: .54, k: -k });
  }
  meshes(){
    const geo = P => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.done(), 3)); return g; }, out = []; if (!this.p.length) return { list: out, night(){} };
    const g = geo(this.p); g.setAttribute('color', new THREE.BufferAttribute(this.c.done(), 3)); const body = new THREE.Mesh(flatNormals(g), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .08, side: THREE.DoubleSide })); body.name = 'Rail_stations'; body.castShadow = body.receiveShadow = true;
    const gm = new THREE.MeshStandardMaterial({ color: 0x9fb8bd, roughness: .08, metalness: .25, transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffdca8, emissiveIntensity: 0 }), glass = new THREE.Mesh(flatNormals(geo(this.glass)), gm); glass.name = 'Station glass';
    const lm = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, emissive: 0xffe2b0, emissiveIntensity: .25, side: THREE.DoubleSide }), light = new THREE.Mesh(flatNormals(geo(this.light)), lm); light.name = 'Station lamps';
    // all the names on one sheet
    const uniq = [...new Map(this.names.map(n => [n.code + n.name, n])).values()], W = 1024, R = 80, rows = Math.max(1, Math.ceil(uniq.length / 2)), cv = canvas(W * 2, Math.min(4096, rows * R)), x = cv.getContext('2d'), row = new Map(), RH = cv.height / rows;
    uniq.forEach((n, i) => { const X = (i % 2) * W, Y = (i >> 1) * RH, hex = '#' + new THREE.Color(...n.color).getHexString(); row.set(n.code + n.name, i); x.save(); x.translate(X, Y); x.scale(1, RH / R); x.fillStyle = '#f7f5ef'; x.fillRect(0, 0, W, R); x.fillStyle = hex; x.fillRect(0, R - 9, W, 9); x.textBaseline = 'middle'; let l = 26; if (n.code){ x.font = '800 40px system-ui,sans-serif'; const cw = x.measureText(n.code).width + 34; x.beginPath(); x.roundRect(18, 10, cw, 52, 26); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(n.code, 18 + cw / 2, 38); l = cw + 38; } x.fillStyle = '#1c1e21'; x.textAlign = 'left'; x.font = '750 46px system-ui,sans-serif'; x.fillText(n.name, l, 38, W - l - 20); x.restore(); });
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const P = new Grow(), U = new Grow();
    for (const n of this.names){ const i = row.get(n.code + n.name), u0 = (i % 2) / 2, u1 = u0 + .5, v1 = 1 - (i >> 1) / rows, v0 = v1 - 1 / rows; let [a, b] = n.to; if (n.k > 0) [a, b] = [b, a]; const y = n.at[1], h = n.h / 2, sx = (b[0] - a[0]), sz = (b[2] - a[2]), w = Math.hypot(sx, sz), want = n.h * W / R, f = Math.min(1, want / w), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, A = [mx - sx / 2 * f, mz - sz / 2 * f], B = [mx + sx / 2 * f, mz + sz / 2 * f]; P.quad([A[0], y - h, A[1]], [B[0], y - h, B[1]], [B[0], y + h, B[1]], [A[0], y + h, A[1]]); U.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
    const sg = geo(P); sg.setAttribute('uv', new THREE.BufferAttribute(U.done(), 2)); const sm = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6, side: THREE.FrontSide }), sign = new THREE.Mesh(flatNormals(sg), sm); sign.name = 'Station names';
    out.push(body, light, sign, glass); return { list: out, night: k => { gm.emissiveIntensity = .5 * k; lm.emissiveIntensity = .25 + 2.2 * k; sm.emissiveIntensity = .75 * k; } };
  }
}

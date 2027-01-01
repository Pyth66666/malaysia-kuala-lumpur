// Every ordinary building in the city, rebuilt from the OSM footprints in kl_scene.bin.
//
// The scene file stores each building as wall quads followed by roof triangles, so the buildings can be recovered one by
// one. Each then gets a facade style, a paint colour, windows that fit its walls exactly, a shopfront floor where it is
// low-rise, and either a tiled gable roof or a flat concrete one. References: photos of Jalan Petaling, Jalan Tun Tan Cheng
// Lock and Jalan Sultan Ismail (Wikimedia Commons).
//
// 82 % of the footprints have no height in OSM (the scene file gives them a flat 10 m). Those get 2 to 4 storeys instead,
// similar within a block. Every height that OSM does record is kept exactly.
import { atPlaza } from './plazas.js';
import { kampungPlan, kampungParts } from './kampung.js';
import * as THREE from 'three';
import { canvas, canvasTex, Grow, hash1, hash2, lin, LITE, rng, scan, NOISE } from './util.js';
import { CITY } from '../game/cities.js';
import { ANIME } from './anime.js';

const PAINT = ['#efe6d0', '#f2efe6', '#e6ddc6', '#dcdad2', '#f0ead8', '#d9a95a', '#e4c2b2', '#b9cbd0', '#c5d2bd', '#c4835f', '#e6cc82', '#efe9dc', '#cfc8b8'];
const STYLE = {
  // bay and floor sizes in metres; `paint` is the colour range for the walls (or the tint of the glass)
  shop:    { bay: 2.9, floor: 3.3, paint: PAINT },
  low:     { bay: 3.6, floor: 3.6, paint: ['#e9e4d6', '#dedbd2', '#d3cdbf', '#efece4', '#c9c8c2', '#e2d3b4', '#c7b196'] },
  condo:   { bay: 3.4, floor: 3.1, paint: ['#f1ede3', '#e9dcc0', '#e4c8ab', '#d5d5d0', '#f5f3ee', '#dfd2bd', '#cdbfa8'] },
  ribbon:  { bay: 3.0, floor: 3.8, paint: ['#e9e5da', '#d6c7ab', '#c2c4c3', '#b08f6c', '#f0eee8', '#a9a8a2', '#cbb79a'] },
  curtain: { bay: 3.0, floor: 4.0, paint: ['#c4d2d8', '#9fbad0', '#c9a672', '#93a1aa', '#b4c9c2', '#e2e9eb', '#a7b8c6', '#8595a2'] },
  kampung: { bay: 2.7, floor: 3.05, paint: ['#ffffff'] },      // houses of Kampung Baru: plastered and timber floors by turns (render/kampung.js)
  front:   { bay: 2.9, floor: 3.6, paint: ['#ffffff'] },
  lobby:   { bay: 4.2, floor: 5.4, paint: ['#ffffff'] },      // the ground floor of a tower: stone columns and tall glass
};

const SIGN = CITY.flat ? ['KEDAI RUNCIT', 'HARDWARE 五金', 'RESTORAN', 'PAKAIAN', 'KEDAI KASUT', 'ALAT TULIS', 'KOPITIAM 茶室', 'DOBI', 'KEDAI EMAS 金行', 'KEDAI BUKU', 'PERABOT 家具', 'SALUN', 'ALAT GANTI', 'NASI KANDAR', 'TELEFON', 'KEDAI KEK']      // in a small town where people look for real places: only what is sold, no made-up shop names
  : ['KEDAI JAYA', 'MEI HOE 美和', 'RESTORAN SERI', 'KLINIK AMAN', 'KIM SENG 金成', 'FARMASI KITA', 'KOPITIAM 茶室', 'DOBI MAWAR', 'EMAS WAH LEE', 'KEDAI BUKU', 'SIN FATT 新发', 'SALUN AYU', 'HARDWARE HUAT', 'NASI KANDAR', 'OPTIK CAHAYA', 'TAI HING 大兴'];   // invented names
// ---- facade textures: 4 bays x 4 floors, albedo + (roughness, metalness) + bump + a glass mask ---------------------------
// anime edition: a shop one can look into, warm light, shelves and hanging goods, drawn with flat colours
function warmShop(g, m, x, y, w, h, R, glass){
  glass(x, y, w, h, '#ffdf9e', '#f0a868'); const C = ['#e2574a', '#2f8fc4', '#f6c53c', '#4fae6a', '#fdf3e0', '#c45a98', '#f28b3c'], put = (a, b, c, d, q) => { g.fillStyle = q; g.fillRect(a, b, c, d); m.fillStyle = 'rgb(150,0,0)'; m.fillRect(a, b, c, d); };
  for (let s = 0; s < 3; s++){ const Y = y + 24 + s * 16; put(x + 4, Y, w - 8, 2, '#a8643c'); for (let q = x + 6; q < x + w - 12;){ const v = 5 + R() * 7, e = 6 + R() * 7; put(q, Y - e, v, e, C[R() * C.length | 0]); q += v + 1 + (R() < .2 ? 7 : 0); } }
  if (R() < .6) for (let q = 0; q < 5; q++){ const X = x + 8 + q * (w - 18) / 5, e = 10 + R() * 8; put(X, y + 2, 11, e, C[R() * C.length | 0]); }
  put(x + 10, y + h - 20, w * .55, 20, C[R() * C.length | 0]); put(x + 8, y + h - 23, w * .55 + 4, 4, '#fff6e0'); g.fillStyle = '#5a3b4a'; g.fillRect(x + w * .66, y, 3, h); g.fillRect(x + w - 3, y, 3, h); g.fillRect(x, y, 3, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 4, y + h * .7); g.lineTo(x + w * .4, y); g.lineTo(x + w * .52, y); g.lineTo(x + 4, y + h * .95); g.fill();
}
// anime edition: glass is a clean fall of sky colour with a few slanted lights that slide as one walks past
const paintedGlass = s => s.replace('#include <opaque_fragment>', `{ float lum = dot(ambientLightColor, vec3(0.3, 0.6, 0.1)) * 0.5, side = dot(vWp, vec3(vWn.z, 0.0, -vWn.x)), up = clamp(vInfo.y / max(vInfo.z, 20.0), 0.0, 1.0); vec3 eye = normalize(vWp - cameraPosition); float slide = dot(eye, vec3(vWn.z, 0.0, -vWn.x)) * 40.0;
#if NUM_HEMI_LIGHTS > 0
lum += dot(hemisphereLights[0].skyColor, vec3(0.3, 0.6, 0.1)) * 0.32;
#endif
vec3 deep = vec3(0.045, 0.20, 0.52) * (0.6 + 0.8 * vColor), pale = vec3(0.50, 0.84, 0.98); vec3 pg = mix(pale, deep, smoothstep(0.0, 0.85, up)); float a = fract((side * 0.8 + vWp.y * 0.55 + slide) / 46.0), st = smoothstep(0.0, 0.012, a) * (1.0 - smoothstep(0.17, 0.182, a)) + smoothstep(0.23, 0.242, a) * (1.0 - smoothstep(0.28, 0.292, a)); pg = mix(pg, vec3(0.86, 0.96, 1.0), st * 0.34); pg *= 0.93 + 0.14 * cellH;
float facing = 0.0;
#if NUM_DIR_LIGHTS > 0
facing = klCel(max(dot((vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz, vWn), 0.0)) * dot(directionalLights[0].color, vec3(0.3, 0.6, 0.1)) * 0.16;
#endif
outgoingLight = mix(outgoingLight, pg * (lum + facing) + totalEmissiveRadiance, gMask * 0.86); }
#include <opaque_fragment>`);
function facade(style){
  const N = 4, S = 128, W = N * S, K = style === 'front' && !LITE ? 2 : 1, c = canvas(W * K), o = canvas(W), b = canvas(W), e = canvas(W), g = c.getContext('2d'), r = o.getContext('2d'), h = b.getContext('2d'), m = e.getContext('2d'), R = rng(style.length * 977 + style.charCodeAt(0));
  g.scale(K, K);
  const all = (col, rough, height) => { g.fillStyle = col; g.fillRect(0, 0, W, W); r.fillStyle = rough; r.fillRect(0, 0, W, W); h.fillStyle = height; h.fillRect(0, 0, W, W); m.fillStyle = '#000'; m.fillRect(0, 0, W, W); };
  const box = (x, y, w, d, col, rough, height) => { g.fillStyle = col; g.fillRect(x, y, w, d); if (rough){ r.fillStyle = rough; r.fillRect(x, y, w, d); } if (height){ h.fillStyle = height; h.fillRect(x, y, w, d); } };
  const WALL = 'rgb(0,225,0)', GLASS = 'rgb(0,22,150)', FRAME = 'rgb(0,110,90)';
  const glass = (x, y, w, d, top, bot) => { const gr = g.createLinearGradient(0, y, 0, y + d); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(x, y, w, d); r.fillStyle = GLASS; r.fillRect(x, y, w, d); h.fillStyle = '#4a4a4a'; h.fillRect(x, y, w, d); m.fillStyle = '#fff'; m.fillRect(x, y, w, d); };
  const shade = (x, y, w, d, a) => { g.fillStyle = `rgba(20,16,12,${a})`; g.fillRect(x, y, w, d); };

  if (style === 'shop'){
    all('#f6f4ef', WALL, '#a0a0a0');
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S, t = (k + f * 3) % 4;                      // tall casement pairs, timber shutters, or an arched head
      box(x, y + S - 9, S, 9, '#e2ddd0', WALL, '#d0d0d0'); shade(x, y, S, 5, .28);
      const wx = x + 30, ww = 68, wy = y + 30, wh = 72;
      box(wx - 7, wy - 9, ww + 14, wh + 17, '#fbfaf6', WALL, '#c4c4c4');
      if (t === 1){ g.fillStyle = '#fbfaf6'; g.beginPath(); g.ellipse(wx + ww / 2, wy - 6, ww / 2 + 7, 17, 0, Math.PI, 0); g.fill(); }
      glass(wx, wy, ww, wh, '#4c5a62', '#20282d'); shade(wx, wy, ww, 9, .5);
      if (t === 2){ for (const q of [0, ww / 2 + 1]){ box(wx + q, wy, ww / 2 - 1, wh, '#6f7d68', 'rgb(0,190,0)', '#8a8a8a'); m.fillStyle = '#000'; m.fillRect(wx + q, wy, ww / 2 - 1, wh); for (let l = 4; l < wh; l += 6) shade(wx + q + 4, wy + l, ww / 2 - 9, 2, .35); } }
      else { for (const q of [0, 1, 2, 3]) box(wx + q * ww / 3 - 2, wy, 4, wh, '#e9e6dc', FRAME, '#9a9a9a'); box(wx, wy + wh * .33, ww, 4, '#e9e6dc', FRAME, '#9a9a9a'); }
      box(wx - 10, wy + wh + 5, ww + 20, 7, '#ddd7c8', WALL, '#e0e0e0'); shade(wx - 8, wy + wh + 12, ww + 16, 5, .25);
    }
  } else if (style === 'kampung'){                                          // rows from the ground up: plaster, planks, plaster, planks
    all('#f3f0e8', WALL, '#a0a0a0');
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S, wood = f === 0 || f === 2, alt = f < 2, door = !wood && k === (alt ? 1 : 2) || wood && k === (alt ? 3 : 0);
      if (wood) for (let l = 0; l < S; l += 8){ const v = 226 + R() * 26 | 0; box(x, y + l, S, 8, `rgb(${v},${v - 3},${v - 9})`, 'rgb(0,200,0)', '#b8b8b8'); shade(x, y + l + 6, S, 2, .42); h.fillStyle = '#6a6a6a'; h.fillRect(x, y + l + 6, S, 2); for (let q = 0; q < 3; q++) shade(x + R() * S, y + l + 1 + R() * 4, 10 + R() * 30, 1, .10); }
      else { shade(x, y + S - 26, S, 26, .10); for (let q = 0; q < 6; q++) shade(x + R() * S, y + S - 8 - R() * 26, 3 + R() * 16, 5 + R() * 20, .07); }
      box(x, y, S, 5, '#d9d2c0', WALL, '#e0e0e0'); shade(x, y + 5, S, 4, .3);
      const own = (x, y, w, d, ...q) => { box(x, y, w, d, ...q); m.fillStyle = '#0f0'; m.fillRect(x, y, w, d); };      // keeps its own colour whatever the walls are painted
      const leaf = alt ? '#6b4a30' : '#e8e2d2', trim = alt ? '#efe9da' : '#8a6748';
      if (door){ own(x + 34, y + 30, 60, S - 30, trim, WALL, '#dcdcdc'); own(x + 40, y + 36, 48, S - 36, leaf, 'rgb(0,130,20)', '#8a8a8a'); for (const [a, b] of [[44, 42], [66, 42], [44, 84], [66, 84]]){ shade(x + a, y + b, 18, 36, .25); own(x + a + 2, y + b + 2, 14, 32, leaf, 'rgb(0,130,20)', '#a4a4a4'); } own(x + 82, y + 82, 4, 6, '#caa95a', 'rgb(0,70,200)', '#ffffff'); }
      else { const wy = y + (wood ? 34 : 38), wh = wood ? 68 : 52, wx = x + (wood ? 38 : 26), ww = wood ? 52 : 76; own(wx - 5, wy - 5, ww + 10, wh + 10, trim, WALL, '#dcdcdc');
        glass(wx, wy, ww, wh, '#59686c', '#262d2f'); shade(wx, wy, ww, 7, .5); const n = wood ? 2 : 3; for (let q = 0; q <= n; q++) own(wx + q * ww / n - 2, wy, 4, wh, trim, FRAME, '#9a9a9a');
        for (let l = 7; l < wh; l += 7) own(wx, wy + l, ww, 1.6, '#b9c4c2', FRAME, '#8c8c8c');                                                        // glass louvres
        if (wood) for (const e of [-1, 1]){ const lx = e < 0 ? wx - 26 : wx + ww + 5; own(lx, wy - 2, 21, wh + 4, leaf, 'rgb(0,190,0)', '#c8c8c8'); m.fillStyle = '#000'; m.fillRect(lx, wy - 2, 21, wh + 4); for (let l = 5; l < wh - 2; l += 5) shade(lx + 3, wy + l, 15, 2, .4); }      // shutters folded back
        else for (let q = 6; q < ww; q += 8) own(wx + q, wy, 1.6, wh, '#d8d8d2', FRAME, '#e0e0e0');                                                       // window grille
        own(wx - 8, wy + wh + 5, ww + 16, 5, trim, WALL, '#e6e6e6'); shade(wx - 6, wy + wh + 10, ww + 12, 4, .28); }
    }
  } else if (style === 'low'){
    all('#f1efea', WALL, '#a0a0a0');
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S; box(x, y, S, 12, '#dcd9d1', WALL, '#d8d8d8'); shade(x, y + 12, S, 7, .35);
      glass(x + 8, y + 36, S - 16, 56, '#5a6a74', '#29343b'); shade(x + 8, y + 36, S - 16, 8, .45);
      for (const q of [8, 45, 82, S - 12]) box(x + q, y + 36, 4, 56, '#c9cac8', FRAME, '#9a9a9a');
      box(x + 4, y + 92, S - 8, 6, '#d8d4ca', WALL, '#dedede'); shade(x + 6, y + 98, S - 12, 5, .22);
      if (R() < .35){ box(x + 50, y + 102, 30, 17, '#d9d9d4', 'rgb(0,140,60)', '#ffffff'); shade(x + 54, y + 105, 13, 11, .5); shade(x + 50, y + 119, 30, 4, .4); }   // wall-mounted air conditioner
    }
  } else if (style === 'condo'){
    all('#f4f2ed', WALL, '#a8a8a8');
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S;
      if (k % 2 === 0){                                                      // recessed balcony with a rail
        shade(x + 10, y + 10, S - 20, S - 22, .62); glass(x + 20, y + 26, S - 40, S - 44, '#48565e', '#1c2429');
        box(x + S / 2 - 2, y + 26, 4, S - 44, '#d0d0cc', FRAME, '#707070'); h.fillStyle = '#202020'; h.fillRect(x + 10, y + 10, S - 20, 16);
        box(x + 6, y + S - 46, S - 12, 5, '#e9e7e1', FRAME, '#f0f0f0'); for (let q = 12; q < S - 10; q += 9) box(x + q, y + S - 42, 3, 30, '#dfdcd4', FRAME, '#e0e0e0');
        box(x + 2, y + S - 13, S - 4, 13, '#efece5', WALL, '#ffffff');
      } else {                                                               // bedroom window
        glass(x + 34, y + 34, 60, 56, '#56656d', '#262f35'); shade(x + 34, y + 34, 60, 8, .5); box(x + 62, y + 34, 4, 56, '#dedcd6', FRAME, '#9a9a9a');
        box(x + 28, y + 90, 72, 6, '#e6e3db', WALL, '#dcdcdc'); if (R() < .6){ box(x + 48, y + 101, 30, 17, '#dcdcd8', 'rgb(0,140,60)', '#fff'); shade(x + 52, y + 104, 13, 11, .45); }
        box(x, y + S - 5, S, 5, '#e2dfd7', WALL, '#cfcfcf');
      }
    }
  } else if (style === 'ribbon'){
    all('#efede8', 'rgb(0,170,0)', '#b0b0b0');
    for (let f = 0; f < N; f++){ const y = f * S; glass(0, y + 44, W, 66, '#52636e', '#222c33'); shade(0, y + 44, W, 10, .55); shade(0, y + 110, W, 4, .3); box(0, y + 20, W, 2, '#d6d3cb');
      for (let k = 0; k < N * 2; k++) box(k * S / 2 - 2, y + 44, 4, 66, '#8e9598', FRAME, '#8c8c8c'); }
    for (let k = 0; k < N; k++) box(k * S - 6, 0, 12, W, '#e6e3dc', WALL, '#e8e8e8');
  } else if (style === 'curtain'){
    all('#b9c2c7', FRAME, '#808080');
    for (let f = 0; f < N; f++) for (let k = 0; k < N * 2; k++){
      const x = k * S / 2, y = f * S, v = R() * 26 | 0;
      glass(x + 2, y + 5, S / 2 - 4, S - 32, `rgb(${168 + v},${186 + v},${198 + v})`, `rgb(${118 + v},${138 + v},${152 + v})`);
      box(x + 2, y + S - 25, S / 2 - 4, 22, `rgb(${150 + v},${164 + v},${172 + v})`, 'rgb(0,60,120)', '#606060');
      box(x - 1, y, 3, S, '#d3d9dc', FRAME, '#d8d8d8');
    }
    for (let f = 0; f < N; f++){ box(0, f * S + S - 28, W, 3, '#cdd3d6', FRAME, '#c8c8c8'); box(0, f * S, W, 4, '#cdd3d6', FRAME, '#c8c8c8'); }
  } else if (style === 'lobby'){
    const stone = [['#8f8a82', '#6f6a63'], ['#c9bfae', '#a89d8b'], ['#4b4e52', '#33363a'], ['#b3aba0', '#8d857a']];
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S, [a, d] = stone[f]; box(x, y, S, S, a, 'rgb(0,95,30)', '#a0a0a0'); box(x, y, S, 15, a, 'rgb(0,95,30)', '#e8e8e8'); shade(x, y + 15, S, 5, .45);
      glass(x + 12, y + 18, S - 24, S - 24, '#5b666b', '#2a2f31'); shade(x + 12, y + 18, S - 24, 9, .4);
      for (const q of [12, 47, 82, S - 14]) box(x + q - 1, y + 18, 3, S - 24, '#6d7174', FRAME, '#9a9a9a'); box(x + 12, y + 48, S - 24, 3, '#6d7174', FRAME, '#9a9a9a');
      if ((k + f) % 4 === 1) box(x + 14, y + 40, S - 28, 10, '#c8c9c6', 'rgb(0,60,190)', '#ffffff');      // canopy over a door
      box(x + 12, y + S - 6, S - 24, 6, d, 'rgb(0,95,30)', '#c0c0c0'); for (const q of [-11, S - 11]) box(x + q, y, 22, S, a, 'rgb(0,80,30)', '#ffffff'); for (const q of [-1, S - 1]) shade(x + q, y, 2, S, .25); for (let l = 32; l < S; l += 32) shade(x - 11, y + l, 22, 1, .3), shade(x + S - 11, y + l, 22, 1, .3);
    }
  } else {                                                                  // street-level shopfronts; one row, four kinds
    all('#d8d2c5', WALL, '#a0a0a0');
    const boards = ANIME ? ['#d8413a', '#2a78c4', '#d7a02a', '#2f9a5c', '#e9e4d8', '#c23a6a', '#3d4a8c', '#ee7a2c'] : ['#7c2320', '#1f4d6b', '#d7a02a', '#2f5b3a', '#e9e4d8', '#83302b', '#33393f', '#c8571f'];
    for (let f = 0; f < N; f++) for (let k = 0; k < N; k++){
      const x = k * S, y = f * S, t = (k * 3 + f * 5) % 7; shade(x, y, S, S, .06);
      box(x + 4, y + 8, S - 8, 26, boards[(k * 5 + f * 3) % 8], 'rgb(0,120,20)', '#e8e8e8'); { const pale = '#e9e4d8 #d7a02a'.includes(boards[(k * 5 + f * 3) % 8]); g.fillStyle = pale ? '#7a1712' : '#fff3d6'; g.font = `bold ${S * .125 | 0}px 'Segoe UI', 'Microsoft YaHei', 'Noto Sans CJK SC', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(SIGN[f * N + k], x + S / 2, y + 21.5, S - 18); }
      shade(x + 4, y + 34, S - 8, 8, .5);
      if (!ANIME){ const f = g.createLinearGradient(0, y + 8, 0, y + 34); f.addColorStop(0, `rgba(235,228,212,${.04 + R() * .3})`); f.addColorStop(1, 'rgba(235,228,212,0)'); g.fillStyle = f; g.fillRect(x + 4, y + 8, S - 8, 26); for (let q = 0; q < 5; q++){ g.fillStyle = `rgba(48,38,28,${.06 + R() * .14})`; g.fillRect(x + 6 + R() * (S - 14), y + 9, 1 + R() * 2.4, 8 + R() * 17); } }      // sun and rain on the board
      if (ANIME && t) warmShop(g, m, x + 8, y + 42, S - 16, S - 48, R, glass);
      else if (t < 2){ box(x + 8, y + 42, S - 16, S - 46, t ? '#8f9698' : '#a49a86', 'rgb(0,110,150)', '#707070'); for (let l = 46; l < S - 6; l += 5) shade(x + 8, y + l, S - 16, 2, .3); }       // roller shutter
      else { glass(x + 8, y + 42, S - 16, S - 48, '#4e4a40', '#1d1a16'); for (let q = 0; q < 14; q++){ g.fillStyle = `hsla(${20 + R() * 40},${12 + R() * 22}%,${40 + R() * 34}%,.34)`; g.fillRect(x + 12 + R() * (S - 34), y + 60 + R() * 48, 5 + R() * 12, 5 + R() * 10); }
        if (t === 2 || t === 5){ const d = t === 2 ? 34 : 15; box(x + 8, y + 42, S - 16, d, '#98968c', 'rgb(0,110,150)', '#8a8a8a'); m.fillStyle = '#000'; m.fillRect(x + 8, y + 42, S - 16, d); for (let l = 45; l < 40 + d; l += 5) shade(x + 8, y + l, S - 16, 2, .3); shade(x + 8, y + 42 + d, S - 16, 5, .6); }      // shutter pulled part of the way down
        if (t > 3) for (let q = 12; q < S - 20;){ const w = 7 + R() * 11, v = 8 + R() * 22; g.fillStyle = `hsl(${R() * 360},${30 + R() * 40}%,${30 + R() * 34}%)`; g.fillRect(x + q, y + S - 7 - v, w, v); m.fillStyle = '#000'; m.fillRect(x + q, y + S - 7 - v, w, v); r.fillStyle = 'rgb(0,190,10)'; r.fillRect(x + q, y + S - 7 - v, w, v); h.fillStyle = '#c8c8c8'; h.fillRect(x + q, y + S - 7 - v, w, v); shade(x + q, y + S - 7 - v, 1.5, v, .35); for (let l = 6; l < v - 2; l += 6) shade(x + q, y + S - 7 - l, w, 1, .28); q += w + (R() < .3 ? 9 : 1); }      // goods stacked inside the door
        for (let q = 0; q < 2; q++) if (R() < .6){ const w = 7 + R() * 9, X = x + 14 + R() * 86, Y = y + 58 + R() * 20; g.fillStyle = ['#f0ead8', '#e8c53a', '#d9544a', '#6fa8c8'][R() * 4 | 0]; g.fillRect(X, Y, w, w * 1.3); m.fillStyle = '#000'; m.fillRect(X, Y, w, w * 1.3); shade(X + 1, Y + w * .5, w - 2, 1.4, .4); }      // notices stuck to the glass
        for (const q of [8, 46, 82, S - 12]) box(x + q, y + 42, 4, S - 48, '#b9b6ab', FRAME, '#9a9a9a'); }
      box(x - 6, y, 12, S, '#e4dfd2', WALL, '#ffffff');
    }
  }
  // fine paint and dirt variation
  if (!ANIME) for (let i = 0; i < 5000; i++){ g.fillStyle = R() < .5 ? 'rgba(60,50,38,.05)' : 'rgba(255,255,255,.05)'; g.fillRect(R() * W, R() * W, 1 + R() * 3, 1 + R() * 7); }
  return { map: canvasTex(c), orm: canvasTex(o, false), bump: canvasTex(b, false), mask: canvasTex(e, false), N };
}

// A room behind the glass, worked out from the angle one looks in at: ceiling with a lamp, floor, side walls, and furniture against the back wall.
const ROOM = S => `
vec3 room(vec2 p, vec3 v, vec3 n, float h){
  vec3 d = vec3(dot(v, vec3(n.z, 0.0, -n.x)) / ${S.bay.toFixed(1)}, v.y / ${S.floor.toFixed(1)}, max(-dot(v, n), 0.02) / ${(S.bay * 1.5).toFixed(1)}); d += step(abs(d), vec3(1e-4)) * 1e-4;
  vec3 t3 = vec3((step(0.0, d.x) - p.x) / d.x, (step(0.0, d.y) - p.y) / d.y, 1.0 / d.z); float t = min(t3.x, min(t3.y, t3.z)); vec3 q = vec3(p, 0.0) + d * t;
  vec3 wall = mix(vec3(0.62, 0.56, 0.47), vec3(0.50, 0.56, 0.60), fract(h * 9.1)) * (0.75 + 0.4 * fract(h * 3.7)), c;
  if (t == t3.y) c = d.y > 0.0 ? vec3(0.78) + vec3(1.3) * step(abs(q.x - 0.5), 0.10) * step(abs(q.z - 0.45), 0.28) : vec3(0.34, 0.26, 0.19);
  else { c = wall; float f = kh(vec2(floor((t == t3.z ? q.x : q.z) * 5.0), h * 37.0)); if (q.y < 0.16 + 0.42 * f) c = mix(vec3(0.20, 0.15, 0.11), vec3(0.42, 0.40, 0.36), fract(f * 7.0)); }
  return c * (1.0 - 0.62 * q.z) * (0.7 + 0.3 * q.y);
}`;
// two-tone paint: most blocks in the city have an accent colour on some bays or a band every few floors
const TWO = { condo: 1, low: 1, ribbon: 1 }; for (const k in TWO) TWO[k] = `{ float a = fract(vSeed * 61.7), b = fract(vSeed * 23.3), w = 1.0 - gMask, on = b < 0.35 ? step(mod(cellI.x, 4.0), ${k === 'condo' ? '0.5' : '1.5'}) : b < 0.6 ? step(mod(floor(metres / 3.1), 5.0), 0.5) : b < 0.75 ? step(vInfo.z - 8.0, metres) : 0.0;
vec3 tone = a < 0.2 ? vec3(0.62, 0.36, 0.26) : a < 0.4 ? vec3(0.42, 0.47, 0.50) : a < 0.6 ? vec3(0.80, 0.62, 0.40) : a < 0.8 ? vec3(0.50, 0.56, 0.47) : vec3(1.12); diffuseColor.rgb *= mix(vec3(1.0), tone, on * w * 0.85); }`;

export function facadeMaterial(style){
  const T = facade(style), glassy = style === 'curtain';
  const m = new THREE.MeshStandardMaterial({ map: T.map, roughnessMap: T.orm, metalnessMap: T.orm, roughness: 1, metalness: 1, bumpMap: LITE ? null : T.bump, bumpScale: style === 'curtain' ? .6 : 2.2, emissiveMap: T.mask, emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, envMapIntensity: glassy ? 1.5 : 1.1 });
  m.name = 'facade_' + style; m.userData.night = style === 'front' || style === 'lobby' ? .85 : glassy ? .5 : .55;
  const lit = { kampung: .5, shop: .32, low: .3, condo: .42, ribbon: .3, curtain: .34, front: .7, lobby: .9 }[style], deep = !LITE, S = STYLE[style], sunk = deep && !glassy ? (style === 'front' || style === 'lobby' ? '0.32' : '0.20') : null;
  m.onBeforeCompile = sh => {
    // vSeed is flat: a blended value differs by a hair from pixel to pixel, and the hash below then picks another shop for every few pixels (striped shopfronts)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aInfo;\nvarying vec3 vInfo, vWp, vWn; flat varying float vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vSeed = aInfo.x; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normal;');
    // sixteen shops are drawn; every shop-lot takes one of them by chance, so no street repeats the same row
    if (style === 'front') sh.fragmentShader = sh.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvec2 shopUv; vec2 rawUv(){ return vMapUv; }\n#define vMapUv shopUv\n#define vRoughnessMapUv shopUv\n#define vMetalnessMapUv shopUv\n#define vBumpMapUv shopUv\n#define vEmissiveMapUv shopUv')
      .replace('void main() {', 'void main() {\n{ vec2 c = floor(rawUv() * 4.0); float h = kh(c + vSeed * 211.0); shopUv = (vec2(floor(h * 4.0), floor(fract(h * 37.7) * 4.0)) + rawUv() * 4.0 - c) * 0.25 + c; }')
      .replace('#include <map_fragment>', 'diffuseColor *= textureGrad(map, shopUv, dFdx(rawUv()), dFdy(rawUv()));').replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replace('dFdx( vBumpMapUv )', 'dFdx( rawUv() )').replace('dFdy( vBumpMapUv )', 'dFdy( rawUv() )'));      // no seam where one shop meets the next
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vInfo, vWp, vWn; flat varying float vSeed;${NOISE}${deep ? ROOM(S) : ''}`)
      // each window is its own cell: glass brightness, curtains and lights differ from pane to pane, so the tile never repeats
      .replace('#include <color_fragment>', `#include <color_fragment>
vec2 cellP = ${style === 'front' ? 'rawUv()' : 'vMapUv'} * ${T.N.toFixed(1)}; vec2 cellI = floor(cellP); float cellFade = 1.0 - smoothstep(0.35, 0.9, max(fwidth(cellP.x), fwidth(cellP.y)));
float cellH = kh(cellI + vSeed * 517.0); float gMask = ${style === 'front' ? 'textureGrad(emissiveMap, shopUv, dFdx(rawUv()), dFdy(rawUv()))' : 'texture2D(emissiveMap, vMapUv)'}.r;
${sunk ? `// the glass lies ${sunk} m behind the wall: seen from the side the edge of the opening shows, and the opening throws its shadow on the glass
float rev = 0.0; { vec3 tw = vec3(vWn.z, 0.0, -vWn.x), v = normalize(vWp - cameraPosition); vec2 per = ${sunk} / vec2(${(S.bay * 4).toFixed(2)}, ${(S.floor * 4).toFixed(2)}); float close = cellFade * (1.0 - smoothstep(90.0, 170.0, length(vViewPosition)));
  vec2 o = vec2(dot(v, tw), v.y) / max(-dot(v, vWn), 0.12) * per; float gd = texture2D(emissiveMap, vMapUv + o).r; rev = gMask * (1.0 - gd) * close;
#if NUM_DIR_LIGHTS > 0
  vec3 L = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz; float ln = dot(L, vWn); float lit0 = ln > 0.02 ? texture2D(emissiveMap, vMapUv + o + vec2(dot(L, tw), L.y) / max(ln, 0.15) * per).r : 0.0; diffuseColor.rgb *= mix(1.0, 0.45 + 0.55 * lit0, gMask * close);
#endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vColor * (abs(o.y / per.y) > abs(o.x / per.x) ? (v.y > 0.0 ? 0.34 : 0.72) : 0.52), rev); gMask *= 1.0 - rev; }` : ''}
diffuseColor.rgb *= mix(1.0, mix(0.95, ${glassy ? '0.84 + 0.30 * cellH' : '0.70 + 0.55 * cellH'}, cellFade), gMask);
${glassy ? '' : `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.59, 0.52) * (0.55 + 0.45 * cellH), gMask * cellFade * step(0.72, fract(cellH * 7.3)) * step(fract(cellP.y), 0.7));`}
float metres = vInfo.y, below = vInfo.z - vInfo.y;
float streak = kn(vec2(cellP.x * 5.0 + vSeed * 90.0, metres * 0.22)) * 0.6 + kn(vec2(cellP.x * 1.3, metres * 0.11 + vSeed * 31.0)) * 0.4;
float dirt = smoothstep(0.42, 0.95, streak) * ${ANIME ? '0.08' : glassy ? '0.10' : '0.42'} * (0.45 + 0.55 * exp(-below * 0.25)) * (1.0 - gMask * 0.8);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.46, 0.40), dirt);
${style === 'kampung' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv).rgb * (0.82 + 0.18 * fract(vSeed * 41.0)) * mix(1.0, 0.7, dirt), texture2D(emissiveMap, vMapUv).g * (1.0 - gMask));' : TWO[style] ?? ''}
diffuseColor.rgb *= 0.62 + 0.38 * smoothstep(-0.2, 3.2, metres);`)
      .replace('#include <emissivemap_fragment>', `
float on = mix(${lit.toFixed(2)}, step(1.0 - ${lit.toFixed(2)}, fract(cellH * 13.7)), cellFade);
vec3 lamp = mix(vec3(1.0, 0.72, 0.42), vec3(0.86, 0.93, 1.0), step(${glassy ? '0.35' : '0.72'}, fract(cellH * 31.1)));
vec2 pane = fract(cellP); float inside = mix(1.0, (0.50 + 0.50 * smoothstep(0.0, 0.9, pane.y)) * (0.72 + 0.42 * kn(pane * vec2(7.0, 5.0) + cellH * 91.0)), cellFade);      // ceiling light falls off toward the floor, over furniture and goods
${deep ? `vec3 rm = vec3(0.0); float see = 0.0; if (gMask * cellFade > 0.01){ see = gMask * cellFade * (1.0 - ${glassy || style === 'front' || style === 'lobby' ? '0.0' : 'step(0.72, fract(cellH * 7.3)) * step(fract(cellP.y), 0.7)'}); rm = room(pane, normalize(vWp - cameraPosition), vWn, cellH); lamp = mix(lamp, lamp * rm * 2.1, see); }` : ''}
vec3 board = ${style === 'front' ? 'totalEmissiveRadiance * diffuseColor.rgb * step(0.73, pane.y) * step(pane.y, 0.94) * step(0.06, pane.x) * step(pane.x, 0.94) * step(0.28, fract(cellH * 17.3)) * 1.35' : 'vec3(0.0)'};      // shop signs with their lights on
totalEmissiveRadiance *= gMask * on * lamp * inside * (0.30 + 0.70 * fract(cellH * 5.1)); totalEmissiveRadiance += board;
${deep ? `totalEmissiveRadiance += rm * see * ambientLightColor * ${glassy ? '0.10' : style === 'front' || style === 'lobby' ? '0.34' : '0.20'};` : ''}`);
    if (ANIME && glassy) sh.fragmentShader = paintedGlass(sh.fragmentShader);
    if (sunk) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.9, rev);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - rev;');
    // every pane hangs a hair off true, and what it mirrors is the row of buildings across the street, not only sky
    if (deep) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 paneI = floor(vMapUv * vec2(${glassy ? '8.0' : '4.0'}, 4.0)); vec2 tilt = (vec2(kh(paneI + vSeed * 311.0), kh(paneI.yx + vSeed * 173.0)) - 0.5) * ${glassy ? '0.05' : '0.035'} * gMask;
vec3 wR = vec3(vWn.z, 0.0, -vWn.x), wN = normalize(vWn + wR * tilt.x + vec3(0.0, tilt.y, 0.0)); normal = normalize(mix(normal, (viewMatrix * vec4(wN, 0.0)).xyz, gMask));`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
if (gMask > 0.1){ vec3 rf = reflect(normalize(vWp - cameraPosition), wN); float ra = atan(rf.z, rf.x) * 7.0 + dot(vWp.xz, vec2(0.013, 0.017)), rk = floor(ra), rt = rf.y / max(length(rf.xz), 0.05), hb = (14.0 + 62.0 * kh(vec2(rk, 3.0)) - vInfo.y) / 55.0;
  float hid = 1.0 - smoothstep(hb - 0.015, hb + 0.015, rt); vec2 rw = fract(vec2(ra * 7.0, rt * 16.0)); float win = step(0.25, rw.x) * step(0.35, rw.y);
  radiance *= mix(1.0, (0.30 + 0.34 * kh(vec2(rk, 9.0))) * (1.0 - 0.35 * win), hid * ${glassy ? '0.9' : '0.75'}); }`);
  };
  m.customProgramCacheKey = () => 'kl-facade-' + style;
  return m;
}

export function roofMaterials(){
  const flat = new THREE.MeshStandardMaterial({ map: scan('concrete_floor_worn_001_col'), bumpMap: null, vertexColors: true, roughness: .95 }); flat.name = 'roof_flat'; flat.color.setScalar(3.4);
  flat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRP;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
float st = kn(vRP.xz * 0.21) * 0.6 + kn(vRP.xz * 0.9) * 0.4; diffuseColor.rgb *= mix(vec3(0.70, 0.68, 0.63), vec3(1.05), smoothstep(0.15, 0.8, st));`);
  };
  flat.customProgramCacheKey = () => 'kl-roof-flat';
  // sun-bleached: less saturated and lighter than the scan, with darker weathered patches
  const tile = new THREE.MeshStandardMaterial({ map: scan('clay_roof_tiles_02_col'), normalMap: LITE ? null : scan('clay_roof_tiles_02_nor', false), vertexColors: true, roughness: .9, side: THREE.DoubleSide }); tile.name = 'roof_tile';
  tile.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRP;${NOISE}`).replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2))), diffuseColor.rgb, 0.62) * 1.7 + 0.012;
diffuseColor.rgb *= mix(vec3(0.58, 0.60, 0.60), vec3(1.0), smoothstep(0.22, 0.66, kn(vRP.xz * 0.35) * 0.6 + kn(vRP.xz * 1.7) * 0.4));`);
  };
  tile.customProgramCacheKey = () => 'kl-roof-tile';
  // corrugated sheets, 85 cm wide, some of them rusting from the lower edge and along the laps
  const zinc = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .55, metalness: .35, side: THREE.DoubleSide }); zinc.name = 'roof_zinc';
  zinc.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRP; varying vec2 vRU; varying vec3 vRA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRU = uv * 2.4; vRA = normalMatrix * normalize(vec3(normal.z, 0.0, -normal.x) + vec3(1e-4));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRP; varying vec2 vRU; varying vec3 vRA;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
float zs = floor(vRU.x / 0.85), zh = kh(vec2(zs, floor(vRU.y / 2.4) + 3.0)), zf = 1.0 - smoothstep(0.02, 0.07, fwidth(vRU.x)), lap = 1.0 - smoothstep(0.0, 0.05, abs(fract(vRU.x / 0.85) - 0.5) * -1.0 + 0.5);
float rust = smoothstep(0.52, 0.86, kn(vRP.xz * 0.55) * 0.55 + kn(vec2(vRU.x * 3.0, vRU.y * 0.5)) * 0.35 + 0.18 * zh + 0.10 * lap); diffuseColor.rgb *= 0.80 + 0.34 * zh; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.095, 0.045) * (0.7 + 0.7 * kn(vRP.xz * 5.0)), rust * 0.75); diffuseColor.rgb *= 1.0 - 0.30 * lap * zf;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.48, 0.95, rust);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - rust;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + normalize(vRA) * cos(vRU.x * 6.2832 / 0.076) * 0.42 * zf);');
  };
  zinc.customProgramCacheKey = () => 'kl-roof-zinc';
  return { flat, tile, zinc };
}

// ---- footprints ---------------------------------------------------------------------------------------------------------
// Recover buildings from the triangle soup: consecutive wall quads whose edges join up, then that building's roof triangles.
export function parseBuildings(B, glass){          // glass: per triangle, 1 = glass tower, 2 = house, plus 4 x roof code
  const out = []; let cur = null, inRoof = false; const n = B.length / 9;
  const start = o => { cur = { ring: [[B[o], B[o + 2]]], h: 0, roof: [], glass: !!(glass[o / 9] & 1), house: !!(glass[o / 9] & 2), roofCode: glass[o / 9] >> 2, tri0: o / 9 }; out.push(cur); inRoof = false; };
  for (let t = 0; t < n; t++){
    const o = t * 9, y0 = B[o + 1], y1 = B[o + 4], y2 = B[o + 7];
    if (y0 === y1 && y1 === y2 && y0 > .01){ if (cur){ inRoof = true; cur.roof.push(t); cur.h = Math.max(cur.h, y0); } continue; }
    if (!(y0 < .01 && y1 < .01)) continue;                                   // second triangle of a wall quad
    const last = cur && cur.ring[cur.ring.length - 1];
    if (!cur || inRoof || Math.abs(last[0] - B[o]) > .02 || Math.abs(last[1] - B[o + 2]) > .02) start(o);
    cur.ring.push([B[o + 3], B[o + 5]]); cur.h = Math.max(cur.h, y2);
  }
  return out;
}
// smallest rectangle around a ring, tested along each of its edges
export function obb(r){
  let best = null;
  for (let i = 0; i < r.length - 1; i++){
    const dx = r[i + 1][0] - r[i][0], dz = r[i + 1][1] - r[i][1], L = Math.hypot(dx, dz); if (L < 1) continue; const ux = dx / L, uz = dz / L;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of r){ const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const area = (a1 - a0) * (b1 - b0); if (!best || area < best.area) best = { area, ux, uz, a0, a1, b0, b1 };
  }
  if (!best) return null; const { ux, uz, a0, a1, b0, b1 } = best, am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
  let o = { cx: am * ux - bm * uz, cz: am * uz + bm * ux, ux, uz, w: a1 - a0, d: b1 - b0, area: best.area }; if (o.d > o.w) o = { ...o, ux: -uz, uz: ux, w: o.d, d: o.w }; return o;       // w is always the long side
}

const ORDER = [0, 2, 1, 0, 3, 2];
class Buf {
  constructor(){ this.p = new Grow(); this.n = new Grow(); this.u = new Grow(); this.c = new Grow(); this.i = new Grow(); }
  // quad a-b along the wall, from height y0 to y1, facing (nx, nz)
  wall(ax, az, bx, bz, y0, y1, nx, nz, u0, u1, v0, v1, col, seed, base, top){
    // corners 0 a-low, 1 b-low, 2 b-high, 3 a-high; seen from outside, b is on the left (hence u1 at a)
    const p = this.p.room(18), n = this.n.room(18), u = this.u.room(12), c = this.c.room(18), f = this.i.room(18), Q = this.p.a, N = this.n.a, U = this.u.a, C = this.c.a, F = this.i.a, H = top - base;
    for (let k = 0; k < 6; k++){
      const q = ORDER[k], b = q === 1 || q === 2, hi = q > 1, o = k * 3, y = hi ? y1 : y0;
      Q[p + o] = b ? bx : ax; Q[p + o + 1] = y; Q[p + o + 2] = b ? bz : az; N[n + o] = nx; N[n + o + 1] = 0; N[n + o + 2] = nz; U[u + k * 2] = b ? u0 : u1; U[u + k * 2 + 1] = hi ? v1 : v0;
      C[c + o] = col[0]; C[c + o + 1] = col[1]; C[c + o + 2] = col[2]; F[f + o] = seed; F[f + o + 1] = y - base; F[f + o + 2] = H;
    }
  }
  tri(a, b, c, ua, ub, uc, col){
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    if (ny < 0){ [b, c] = [c, b]; [ub, uc] = [uc, ub]; nx = -nx; ny = -ny; nz = -nz; }
    const u = this.u.room(6), n = this.n.room(9), N = this.n.a, U = this.u.a; this.p.tri(a, b, c); this.c.rgb(col, 3); for (let k = 0; k < 9; k += 3){ N[n + k] = nx; N[n + k + 1] = ny; N[n + k + 2] = nz; }
    U[u] = ua[0]; U[u + 1] = ua[1]; U[u + 2] = ub[0]; U[u + 3] = ub[1]; U[u + 4] = uc[0]; U[u + 5] = uc[1];
  }
  mesh(mat){
    if (!this.p.length) return null; const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(a.done(), k);
    g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('color', F(this.c, 3)); if (this.i.length) g.setAttribute('aInfo', F(this.i, 3));
    const m = new THREE.Mesh(g, mat); m.name = mat.name; m.castShadow = m.receiveShadow = true; m.userData.noDrape = true; return m;
  }
}
const TILE = ['#e8d6cc', '#d8b9a8', '#c9a898', '#b8aca4', '#a89f98', '#f0dfd2', '#9aa0a2'].map(lin), FLAT = ['#b9b6ae', '#a5a39c', '#c9c6bd', '#8f8e89', '#b3aa9b', '#9ca19c'].map(lin), WHITE = [1, 1, 1];

// roof codes from tools/banting_local.py: red, brown, dark grey, blue, green, cream, pink, white, concrete, orange, dark red. small: a low town where shop rows and halls have pitched roofs
const ROOF = [null, '#d2553f', '#8d6e60', '#77797a', '#6f9cc4', '#5f9079', '#e6d9b4', '#e09a98', '#eceeec', '#b9b6ae', '#d98d63', '#a4776a'].map(c => c && lin(c));
const cell = (i, j) => i * 1048576 + j;       // two whole numbers as one map key
export function buildCity(s, groundAt, small = false, gone = null, ways = null, bare = null){      // gone(ring, area): footprints that a model of their own replaces
  const B = s.buildings, list = parseBuildings(B, s.glass), bufs = {}, roofF = new Buf(), roofT = new Buf(), canopy = new Buf(), at = new Map(); for (const k in STYLE) bufs[k] = new Buf();
  // shop rows belong to dense town blocks. Out among the hills and lawns the same small footprint is a bungalow, a quarters block or an office.
  const C = 90, cov = new Map(); if (!small) for (const b of list){ if (b.roofCode === 12) continue; let a = 0; for (let i = 0; i < b.ring.length - 1; i++) a += b.ring[i][0] * b.ring[i + 1][1] - b.ring[i + 1][0] * b.ring[i][1]; if (Math.abs(a) > 1800) continue; const q = cell(Math.floor(b.ring[0][0] / C), Math.floor(b.ring[0][1] / C)); cov.set(q, (cov.get(q) || 0) + 1); }
  const town = (x, z) => { const i = Math.floor(x / C), j = Math.floor(z / C); let s = 0; for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) s += cov.get(cell(i + u, j + v)) || 0; return s >= 42; };
  const kept = [], stats = { buildings: list.length, gables: 0, guessed: 0, kampung: 0 }, plan = ways && !small ? kampungPlan(ways) : null, roofZ = new Buf(); plan?.touch(list);
  for (const b of list){
    const r = b.ring; if (r.length < 4) continue; let a2 = 0; for (let i = 0; i < r.length - 1; i++) a2 += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1];
    const area = Math.abs(a2) / 2, sg = a2 > 0 ? 1 : -1, H = hash2(r[0][0], r[0][1]), block = hash1(Math.floor(r[0][0] / 70) * 7919 + Math.floor(r[0][1] / 70) * 104729);
    if (b.roofCode === 12 && gone?.(r, area)) continue;      // a station's roof: render/station.js draws its own
    if (b.roofCode === 12){                                                    // an open canopy (walkway, petrol station, station platform): a thin roof on posts that you can walk under
      const box = obb(r); if (!box) continue; let g0 = -1e9; for (const [x, z] of r) g0 = Math.max(g0, groundAt(x, z)); const y = g0 + (b.h !== 10 ? b.h : area > 1200 && box.w > 70 ? 12 : area > 400 ? 6 : 3.4), t = area > 400 ? .7 : .3, c = FLAT[H * FLAT.length | 0], pc = lin('#c9ccca'), nP = Math.max(3.5, area > 400 ? 9 : 5), e = area > 400 ? .22 : .09;
      const [mx, mz] = b.ring.reduce((a, p) => [a[0] + p[0] / b.ring.length, a[1] + p[1] / b.ring.length], [0, 0]), toll = !small && atPlaza(mx, mz); if (!toll) for (const q of b.roof){ const o = q * 9, P = v => [0, 3, 6].map(k => [B[o + k], v, B[o + k + 2]]); for (const v of [y, y - t]) canopy.tri(...P(v), ...P(v).map(p => [p[0] / 5, p[2] / 5]), c); }
      for (let i = toll ? r.length : 0; i < r.length - 1; i++){ const [ax, az] = r[i], [bx, bz] = r[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue; const A = [ax, y - t, az], D = [bx, y - t, bz], E = [bx, y, bz], F = [ax, y, az]; canopy.tri(A, D, E, [0, 0], [1, 0], [1, .1], c); canopy.tri(A, E, F, [0, 0], [1, .1], [0, .1], c);
        const n = L < 2.4 ? 0 : Math.max(1, Math.round(L / nP)); for (let q = 0; q < n; q++){ const u = (q + .06) / n, x = ax + (bx - ax) * u + (box.cx - ax) * .015, z = az + (bz - az) * u + (box.cz - az) * .015, gy = groundAt(x, z) - .3; for (const [x0, z0, x1, z1] of [[-e, -e, e, -e], [e, -e, e, e], [e, e, -e, e], [-e, e, -e, -e]]){ const a = [x + x0, gy, z + z0], b2 = [x + x1, gy, z + z1], c2 = [x + x1, y - t, z + z1], d2 = [x + x0, y - t, z + z0]; canopy.tri(a, b2, c2, [0, 0], [.1, 0], [.1, 1], pc); canopy.tri(a, c2, d2, [0, 0], [.1, 1], [0, 1], pc); } } }
      for (let q = b.tri0, z = b.roof.length ? b.roof[b.roof.length - 1] : b.tri0 + (r.length - 1) * 2 - 1; q <= z; q++) for (const k of [1, 4, 7]) B[q * 9 + k] = 0; stats.canopies = (stats.canopies || 0) + 1; continue;
    }
    if (gone?.(r, area)){ for (let q = b.tri0, z = b.roof.length ? b.roof[b.roof.length - 1] : b.tri0 + (r.length - 1) * 2 - 1; q <= z; q++) for (const k of [1, 4, 7]) B[q * 9 + k] = 0; stats.gone = (stats.gone || 0) + 1; continue; }
    const kb = plan && plan.house(b, area, obb(r) ?? { cx: 1e9, cz: 1e9 }, H); if (kb) stats.kampung++;
    let h = kb ? +kb.h.toFixed(2) : b.h; if (!kb && h === 10){ stats.guessed++; const fl = small || area < 900 && !town(r[0][0], r[0][1]) ? 2 : area > 1500 ? 3 : 2 + (block > .3) + (block > .8 && H > .4); h = +(fl * 3.4 + .4 + H * .7).toFixed(2); }
    // the scene file is also the collision and minimap data, so write the new height back
    if (h !== b.h){ for (let t = b.tri0, e = b.roof.length ? b.roof[b.roof.length - 1] : b.tri0 + (r.length - 1) * 2 - 1; t <= e; t++) for (const k of [1, 4, 7]) if (B[t * 9 + k] === b.h) B[t * 9 + k] = h; }
    let lo = 1e9, hi = -1e9; for (const [x, z] of r){ const g = groundAt(x, z); lo = Math.min(lo, g); hi = Math.max(hi, g); }
    const base = Math.min(hi, lo + 3), top = base + h, box = obb(r); if (!box) continue; const rect = area / box.area;
    if (kb) b.house = true; else if (!small && !b.glass && !b.house && area < 900 && h <= 24 && !town(r[0][0], r[0][1])){ if (area < 420) b.house = true; else b.rural = true; }
    const style = kb ? 'kampung' : b.glass ? (H < .55 ? 'curtain' : H < .85 ? 'ribbon' : 'condo') : h > 24 ? (H < .62 ? 'condo' : 'ribbon') : area < 900 && !b.rural ? 'shop' : 'low', S = STYLE[style];
    const paint = kb ? kb.wall : lin(S.paint[Math.floor(hash1(H * 1e9) * S.paint.length)]), street = h > 5.5 && h < 90 && area > 60 && !b.house && !b.rural, tower = street && h > 24 && !small && (style === 'curtain' || h > 45 || H > .3), fh = tower ? 5.4 : street ? S === STYLE.shop ? 3.5 : 4 : 0;
    const kin = { ring: r, area, top, base, house: b.house, box, rect, lo, front: tower ? 0 : fh, gable: null, rim: false, kampung: kb }; kept.push(kin); const info = { base, top, h, style, box, rect, area, gable: false }; for (const [x, z] of r) at.set(cell(Math.round(x * 2), Math.round(z * 2)), info); if (bare?.(r)) continue;      // drawn by a model of its own: stays in the map and for feet, without walls or roof
    for (let i = 0; i < r.length - 1; i++){
      const [ax, az] = r[i], [bx, bz] = r[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue; const nx = (bz - az) / L * sg, nz = -(bx - ax) / L * sg;
      if (base - lo > .1 && !kb?.raise){ const [pa, pb] = sg > 0 ? [r[i], r[i + 1]] : [r[i + 1], r[i]]; bufs[style].wall(...pa, ...pb, lo - .6, base, nx, nz, .002, .002, .03, .035, paint.map(v => v * .42), H, base, top); }   // plinth, darker stone on sloping sites
      // terraces are split into shop-lots about 6 m wide, each with its own paint
      const units = style === 'shop' && L > 9 && !b.house ? Math.round(L / 6.2) : 1, floors = Math.max(1, Math.round((h - fh) / S.floor));
      for (let q = 0; q < units; q++){
        const t0 = q / units, t1 = (q + 1) / units, x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0, x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1, l = L / units;
        const H2 = units > 1 ? hash2(x0 + z1, z0) : H, col = units > 1 ? lin(PAINT[Math.floor(H2 * PAINT.length)]) : paint, bays = l < 1.7 ? 0 : Math.max(1, Math.round(l / S.bay)), u0 = Math.floor(H2 * 8);
        const [pa, pb] = sg > 0 ? [[x0, z0], [x1, z1]] : [[x1, z1], [x0, z0]];                                 // keep a common winding
        if (fh){ const vb = Math.floor(H2 * 4); const lb = tower ? l < 1.7 ? 0 : Math.max(1, Math.round(l / STYLE.lobby.bay)) : bays; bufs[tower ? 'lobby' : 'front'].wall(...pa, ...pb, base - .02, base + fh, nx, nz, u0 / 4, (u0 + lb) / 4, vb / 4, (vb + 1) / 4, WHITE, H2, base, top); }
        const yb = base + fh + (kb?.raise ?? 0), vb = kb?.row ?? 0;
        bufs[style].wall(...pa, ...pb, yb, top, nx, nz, u0 / 4, (u0 + bays) / 4, vb / 4, (vb + (kb?.floors ?? floors)) / 4, col, H2, base, top);
      }
    }
    // ---- roof: tiled gable on small rectangular low-rise, otherwise flat concrete with a parapet lip
    if (kb) kampungParts(kb, base, groundAt, (...q) => canopy.tri(...q), r, box);
    const code = b.roofCode || (small && !b.house && h < 16 ? H < .55 ? 3 : H < .8 ? 2 : 11 : 0);
    const gable = kb ? rect > .5 && box.d > 3 : small ? rect > .72 && h < 16 && box.d > 3.5 && box.d < 60 && area > 35 && code !== 9 : rect > .8 && h < 16 && box.d > 3.5 && box.d < 24 && area > 35 && area < 1600 && !b.glass && (b.house || hash1(H * 7e8) < (area < 500 ? .78 : .45));
    if (gable){
      info.gable = true; stats.gables++;
      // a single deep shop-lot has its ridge parallel to the street (across the narrow side); a row has it along its length
      let { cx, cz, ux, uz, w, d } = box; if (w / d > 2 && d < 9){ [ux, uz] = [-uz, ux]; [w, d] = [d, w]; }
      const rise = kb ? Math.min(4.6, d * .33) : d < 26 ? Math.min(4.2, d * .26) : d * .11, e = kb ? .95 : .55, hw = w / 2 + (kb ? .6 : .15), hd = d / 2 + e, ye = top - e * rise / (d / 2), yr = top + rise, col = kb && !kb.tile ? kb.roof : ROOF[code] ?? TILE[Math.floor(hash1(block * 1e9 + (H * 3 | 0)) * TILE.length)], sl = Math.hypot(hd, yr - ye); kin.gable = { cx, cz, ux, uz, hd: d / 2, rise };
      const P = (a, c, y) => [cx + ux * a - uz * c, y, cz + uz * a + ux * c], U = (a, v) => [a / 2.4, v / 2.4], RT = kb && !kb.tile ? roofZ : !code || code === 2 || code === 11 ? roofT : roofF;      // clay tiles, or metal and cement sheet
      for (const k of [-1, 1]){ const A = P(-hw, hd * k, ye), Bq = P(hw, hd * k, ye), Cq = P(hw, 0, yr), D = P(-hw, 0, yr); RT.tri(A, Bq, Cq, U(-hw, 0), U(hw, 0), U(hw, sl), col); RT.tri(A, Cq, D, U(-hw, 0), U(hw, sl), U(-hw, sl), col); }
      for (const k of [-1, 1]){ const a = P(w / 2 * k, -d / 2, top), c = P(w / 2 * k, d / 2, top), m = P(w / 2 * k, 0, yr - .12), nx = ux * k, nz = uz * k, bf = bufs[style], seed = H, pts = (c[2] - a[2]) * nx - (c[0] - a[0]) * nz > 0 ? [a, m, c] : [a, c, m];        // plastered gable end
        for (const q of pts){ bf.p.push(...q); bf.n.push(nx, 0, nz); bf.u.push(.002, kb ? .27 : .03); bf.c.push(...paint); bf.i.push(seed, q[1] - base, h); } }
    }
    const fc = ROOF[code] ?? FLAT[Math.floor(hash1(H * 5e8) * FLAT.length)];
    for (const t of b.roof){ const o = t * 9, q = [0, 3, 6].map(k => [B[o + k], top - (gable ? .1 : 0), B[o + k + 2]]); roofF.tri(...q, ...q.map(v => [v[0] / 5, v[2] / 5]), fc); }
    kin.rim = !kb && !gable && h > 5 && area > 220; if (kin.rim) for (let i = 0; i < r.length - 1; i++){                                 // parapet, 0.9 m high, seen from both sides
      const [ax, az] = r[i], [bx, bz] = r[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 3) continue; const nx = (bz - az) / L * sg, nz = -(bx - ax) / L * sg, [pa, pb] = sg > 0 ? [[ax, az], [bx, bz]] : [[bx, bz], [ax, az]];
      bufs[style].wall(...pa, ...pb, top, top + .9, nx, nz, .002, .002, .03, .035, paint, H, base, top); const k = .25; bufs[style].wall(pb[0] - nx * k, pb[1] - nz * k, pa[0] - nx * k, pa[1] - nz * k, top, top + .9, -nx, -nz, .002, .002, .03, .035, paint, H, base, top);
      const c0 = [pa[0], top + .9, pa[1]], c1 = [pb[0], top + .9, pb[1]], c2 = [pb[0] - nx * k, top + .9, pb[1] - nz * k], c3 = [pa[0] - nx * k, top + .9, pa[1] - nz * k]; roofF.tri(c0, c1, c2, [0, 0], [1, 0], [1, .1], fc); roofF.tri(c0, c2, c3, [0, 0], [1, .1], [0, .1], fc);
    }
  }
  const RM = roofMaterials(), walls = []; for (const k in bufs){ const m = bufs[k].mesh(facadeMaterial(k)); if (m) walls.push(m); }
  const roofs = [roofF.mesh(RM.flat), roofT.mesh(RM.tile), roofZ.mesh(RM.zinc), canopy.mesh(Object.assign(RM.flat.clone(), { name: 'canopy', side: THREE.DoubleSide, onBeforeCompile: RM.flat.onBeforeCompile, customProgramCacheKey: RM.flat.customProgramCacheKey }))].filter(Boolean); stats.triangles = [...walls, ...roofs].reduce((a, m) => a + m.geometry.getAttribute('position').count / 3, 0);
  // building at (or within half a metre of) a footprint corner
  const infoAt = (x, z) => { const X = Math.round(x * 2), Z = Math.round(z * 2); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++){ const v = at.get(cell(X + i, Z + j)); if (v) return v; } return null; };
  return { walls, roofs, infoAt, stats, list: kept };
}

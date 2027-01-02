// From light to screen colour and back. On computers the city is drawn as light (linear, as bright as it likes, 16 bits a channel) and becomes a
// picture once, at the very end (render/look.js). A few things are painted straight in screen colour (sky, haze, rain, fountains): klOut() turns such a
// colour into the light that will end up as that colour. Phones and the kaiju game still tone each material by itself; there klOut() leaves the colour alone.
import * as THREE from 'three';
import { LITE } from './util.js';
import { ANIME } from './anime.js';
export const HDR = !LITE && !new URLSearchParams(location.search).has('play');
export const EXPO = { value: 1 };      // the exposure of the moment, shared by every shader that uses klOut()
// ACES (fit by Stephen Hill, the one three.js uses) and its exact inverse
export const ACES = `
const mat3 klA = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), klB = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
vec3 klAces(vec3 c){ c = klA * (c / .6); c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(klB * c, 0.0, 1.0); }`;
const INV = `
const mat3 klAi = mat3(1.764741, -.147028, -.036337, -.675778, 1.160252, -.162436, -.088963, -.013224, 1.198773), klBi = mat3(.643038, .059269, .005962, .311187, .931436, .063929, .045775, .009295, .930118);
vec3 klInv(vec3 c){ c = klBi * clamp(c, 0.0, .96); vec3 a = .983729 * c - 1.0, b = .4329510 * c - .0245786, d = .238081 * c + .000090537; c = (-b - sqrt(max(b * b - 4.0 * a * d, 0.0))) / (2.0 * a); return max(klAi * c, 0.0) * .6; }`;
THREE.ShaderChunk.kl_out = HDR ? `uniform float uExpo;${INV}
float klThin(float a){ a = max(a, 0.0); return a * sqrt(a) * .9; }      // how much of a pale thing laid over dark is needed for the same look, now that light is mixed and not screen colour
vec3 klOut(vec3 s){ float over = max(0.0, max(s.r, max(s.g, s.b)) - 1.0); ${ANIME ? '' : 's /= mix(vec3(.985, 1.0, 1.015), vec3(1.04, 1.0, .945), smoothstep(.15, .75, dot(s, vec3(.27, .62, .11))));'}      // the usual colour style will lay its gold over this again
  return klInv(pow(max(s, 0.0), vec3(2.2))) * (1.0 + over * 2.2) / uExpo; }` : 'float klThin(float a){ return a; } vec3 klOut(vec3 s){ return s; }';
// the same for a THREE.Color (linear, as three.js keeps it), in place
const M = (m, r, g, b) => [m[0] * r + m[3] * g + m[6] * b, m[1] * r + m[4] * g + m[7] * b, m[2] * r + m[5] * g + m[8] * b];
const BI = [.643038, .059269, .005962, .311187, .931436, .063929, .045775, .009295, .930118], AI = [1.764741, -.147028, -.036337, -.675778, 1.160252, -.162436, -.088963, -.013224, 1.198773];
export function toLight(c, expo = EXPO.value){ const k = v => Math.min(.96, Math.max(0, v)), L = Math.min(1, Math.max(0, (Math.sqrt(.27 * c.r + .62 * c.g + .11 * c.b) - .15) / .6)), t = L * L * (3 - 2 * L), un = (v, lo, hi) => ANIME ? k(v) : k(v / (lo + (hi - lo) * t) ** 2), q = M(BI, un(c.r, .985, 1.04), un(c.g, 1, 1), un(c.b, 1.015, .945)).map(y => { const a = .983729 * y - 1, b = .4329510 * y - .0245786, d = .238081 * y + .000090537; return (-b - Math.sqrt(Math.max(0, b * b - 4 * a * d))) / (2 * a); }), o = M(AI, ...q).map(v => Math.max(0, v) * .6 / expo); return c.setRGB(o[0], o[1], o[2], THREE.LinearSRGBColorSpace); }
if (HDR){ const C = THREE.ShaderChunk;
  C.fog_fragment = C.fog_fragment.replace('gl_FragColor.rgb = mix(', 'fogFactor *= sqrt(fogFactor);      // haze adds up as light now, so a little of it already shows\n\tgl_FragColor.rgb = mix(');
  C.opaque_fragment += '\ngl_FragColor.rgb = min(gl_FragColor.rgb, vec3(12.0));      // one glint may not outshine all the other samples of a pixel: edges stay smooth\n'; }

// Colour styles: saturation, contrast, the light in the shadows, tint of dark and bright parts, darker corners, grain
export const GRADES = {
  warm:    { name: 'Warm KL', sat: 1.07, con: 0, lift: [.026, .037, .046], lo: [.985, 1, 1.015], hi: [1.04, 1, .945], vig: .34, grain: 0 },
  natural: { name: 'Natural', sat: 1.0, con: 0, lift: [.012, .013, .014], lo: [1, 1, 1], hi: [1, 1, 1], vig: .12, grain: 0 },
  film:    { name: 'Film', sat: .92, con: .22, lift: [.030, .046, .052], lo: [.93, 1.0, 1.06], hi: [1.07, 1.0, .90], vig: .46, grain: .035 },
  vivid:   { name: 'Vivid', sat: 1.24, con: .14, lift: [.014, .018, .024], lo: [.99, 1, 1.02], hi: [1.015, 1, .98], vig: .20, grain: 0 } };
if (ANIME) GRADES.clean = { name: 'Anime, clean', sat: 1.20, con: .10, lift: [.030, .034, .062], lo: [.97, .985, 1.05], hi: [1.012, 1, .985], vig: .14, grain: 0 };
// shot on film: cool shadows, warm light, colours that part towards the corners (fringe, share of the picture's width) and the finest detail softened (soft, points of a 1000-line picture)
if (ANIME) GRADES.warm = { name: 'Anime film', sat: 1.12, con: .26, lift: [.016, .036, .062], lo: [.90, 1.0, 1.085], hi: [1.065, 1.0, .915], vig: .36, grain: .020, fringe: .0042, soft: .95 };

// Shared pieces for the hand-made models around Banting and Jugra: roofs, balustrades, windows, school blocks, bushes, and
// weathered finishes (roof tiles, rain-stained plaster, dirt) worked out in the shader from the position, so nothing needs a texture.
import * as THREE from 'three';
import { LITE, NOISE } from '../render/util.js';
import { Kit } from './kit.js';

const FIN = {
  // courses of tiles running down the slope, a different shade per patch, moss
  tile: `vec3 N = normalize(cross(dFdx(vWP), dFdy(vWP))); vec2 T = normalize(vec2(-N.z, N.x) + 1e-5); float nr = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition)), u = dot(vWP.xz, T);
    float c = fract(vWP.y / 0.16), p = abs(fract(u / 0.27) - 0.5) * 2.0; diffuseColor.rgb *= 1.0 - nr * (0.34 * smoothstep(0.72, 1.0, c) + 0.30 * smoothstep(0.55, 1.0, p));
    diffuseColor.rgb *= 0.80 + 0.36 * kn(vec2(u / 0.27, floor(vWP.y / 0.16)) * 0.9) * nr + 0.22 * kn(vWP.xz / 3.1); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.04, 0.03), 0.42 * smoothstep(0.60, 0.92, kn(vWP.xz / 1.9 + vWP.y)));`,
  metal: `vec3 N = normalize(cross(dFdx(vWP), dFdy(vWP))); vec2 T = normalize(vec2(-N.z, N.x) + 1e-5); float nr = 1.0 - smoothstep(20.0, 70.0, length(vViewPosition)); diffuseColor.rgb *= 1.0 - nr * 0.22 * smoothstep(0.7, 1.0, abs(fract(dot(vWP.xz, T) / 0.42) - 0.5) * 2.0); diffuseColor.rgb *= 0.86 + 0.24 * kn(vWP.xz / 4.3);`,
  // black algae streaks run down from every ledge, heavier low down
  plaster: `float a = vWP.x * 0.77 + vWP.z * 0.64, s = kn(vec2(a * 2.3, vWP.y * 0.22)) * kn(vec2(a * 7.1, vWP.y * 0.5 + 3.0)); diffuseColor.rgb *= 1.0 - STAIN * smoothstep(0.30, 0.62, s); diffuseColor.rgb *= 0.92 + 0.13 * kn(vec2(a, vWP.y) / 1.7);`,
  // pierced screen of eight-pointed stars; far away the holes become a darker tone
  screen: `vec2 T = normalize(vec2(-vN0.z, vN0.x) + 1e-5), q = abs(fract(vec2(dot(vWP.xz, T), vWP.y) / 1.25) - 0.5); float fr = smoothstep(25.0, 80.0, length(vViewPosition)); bool hole = max(q.x, q.y) < 0.27 || q.x + q.y < 0.38 || min(q.x, q.y) > 0.40;
    if (hole && fr < 0.5) discard; diffuseColor.rgb *= 1.0 - (hole ? 0.62 : 0.0) * fr;`,
  dirt: `float a = kn(vWP.xz / 0.9), b = kn(vWP.xz / 0.17), c = kn(vWP.xz / 4.7); diffuseColor.rgb *= 0.62 + 0.42 * a + 0.26 * b; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.062, 0.022), 0.55 * smoothstep(0.62, 0.8, b) * smoothstep(0.35, 0.7, c));`,
  grass: `float a = kn(vWP.xz / 7.0), b = kn(vWP.xz / 1.3), f = 1.0 - smoothstep(8.0, 45.0, length(vViewPosition)), c = kn(vWP.xz / 0.07), d = kn(vWP.zx / 0.19); diffuseColor.rgb *= 0.74 + 0.30 * a + 0.16 * b; diffuseColor.rgb *= 1.0 + f * (0.55 * (c - 0.5) + 0.40 * (d - 0.5)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.02, 0.75), 0.5 * kn(vWP.xz / 11.0));`,
  leaf: `float a = kn(vWP.xz * 5.0 + vWP.y * 3.0), b = kn(vWP.xy * 9.0 + vWP.z * 4.0); diffuseColor.rgb *= 0.42 + 0.7 * a * b + 0.35 * b;`,
};
export function finish(mesh, kind, stain = .5){
  const m = mesh.material, code = FIN[kind].replace('STAIN', stain.toFixed(2)); m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${kind === 'screen' ? 'varying vec3 vN0;' : ''}`).replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (kind === 'screen' ? 'vN0 = normal;' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${kind === 'screen' ? 'varying vec3 vN0;' : ''}${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n{ ${code} }`);
  }; m.customProgramCacheKey = () => 'fin-' + kind + stain; return mesh;
}

const tris = (P, T) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flatMap(t => t.flatMap(q => P[q])), 3)); g.computeVertexNormals(); return g; };
// roofs stand on y = 0 over a w x d plan; the ridge runs along x
export function hip(w, d, r, up = 0){ const a = w / 2, b = d / 2, i = Math.max(0, a - b), j = Math.max(0, b - a), P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-i, r, -j], [i, r, j]]; return tris(P, w >= d ? [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5], [2, 1, 5], [0, 3, 4]] : [[3, 2, 5], [2, 1, 4], [2, 4, 5], [1, 0, 4], [0, 3, 5], [0, 5, 4]]); }
export function gable(w, d, r){ const a = w / 2, b = d / 2; return tris([[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-a, r, 0], [a, r, 0]], [[3, 2, 5], [3, 5, 4], [1, 0, 4], [1, 4, 5]]); }
export function gableEnd(d, r){ return tris([[0, 0, -d / 2], [0, 0, d / 2], [0, r, 0]], [[0, 1, 2]]); }                 // the wall under a gable, in the yz plane
export function barrel(w, d, r){ const n = LITE ? 8 : 14, R = (d * d / 4 + r * r) / (2 * r), P = [], T = []; for (let i = 0; i <= n; i++){ const z = (i / n - .5) * d, y = Math.sqrt(R * R - z * z) - R + r; P.push([-w / 2, y, z], [w / 2, y, z]); if (i){ const o = i * 2; T.push([o - 2, o, o + 1], [o - 2, o + 1, o - 1]); } } const c = P.length; P.push([-w / 2, 0, 0], [w / 2, 0, 0]); for (let i = 1; i <= n; i++) T.push([c, i * 2 - 2, i * 2], [c + 1, i * 2 + 1, i * 2 - 1]); const g = tris(P, T); return g; }
export const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => s[i ? 'lineTo' : 'moveTo'](x, -z)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); };
export const archShape = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI); s.lineTo(-r, 0); return s; };

// a balustrade from (x0, z0) to (x1, z1) in the kit's frame: pedestals, turned balusters, a coping
export function rail(k, x0, z0, x1, z1, y, h, col = '#f1efe8', { step = .3, post = 2.6, ball = false } = {}){
  const L = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), at = t => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t], n = Math.max(1, Math.round(L / post)), [cx, cz] = at(.5); k.box(cx, y, cz, L, .1, .24, col, ry); k.box(cx, y + h - .12, cz, L + .1, .14, .3, col, ry);
  for (let i = 0; i <= n; i++){ const [x, z] = at(i / n); k.box(x, y, z, .34, h + .1, .34, col, ry); k.box(x, y + h + .1, z, .44, .08, .44, col, ry); if (ball) k.add(new THREE.SphereGeometry(.19, 8, 6), x, y + h + .36, z, col); }
  const m = Math.floor(L / (LITE ? step * 2 : step)); for (let i = 1; i < m; i++){ const [x, z] = at(i / m); k.cyl(x, y + .1, z, .075, h - .22, col, .05, 5); }
}
// tapering pinnacle of stacked mouldings, like a small minaret
export function pinnacle(k, x, y, z, h, r, col = '#efede6'){
  k.box(x, y, z, r * 2.6, h * .16, r * 2.6, col); k.cyl(x, y + h * .16, z, r, h * .34, col, r * .86, 8); k.cyl(x, y + h * .5, z, r * 1.35, h * .035, col, r * 1.35, 8); k.cyl(x, y + h * .535, z, r * .78, h * .17, col, r * .66, 8); k.cyl(x, y + h * .705, z, r * 1.1, h * .03, col, r * 1.1, 8);
  k.add(new THREE.SphereGeometry(r * .72, 8, 6), x, y + h * .775, z, col); k.cyl(x, y + h * .81, z, r * .4, h * .19, col, .01, 6);
}
// pair of closed louvred shutters in a moulded frame, centred on x, on a wall facing +z
export function shutters(k, d, x, y, w, h, { col = '#e4e4de', hood = 0, open = false, z = 0 } = {}){
  k.box(x, y - .1, z + .05, w + .34, .12, .22, col); k.box(x, y + h, z + .04, w + .3, .14, .16, col); for (const q of [-1, 1]) k.box(x + q * (w / 2 + .08), y, z + .03, .14, h, .1, col);
  d.box(x, y, z + .012, w, h, .02, '#23282a');
  if (!open) for (const q of [-1, 1]){ const c = x + q * w * .25, lw = w / 2 - .05; k.box(c, y + .03, z + .04, lw, h - .06, .05, '#d5d6cf'); if (!LITE) for (let i = 0, n = Math.round(h / .17); i < n; i++) d.box(c, y + .12 + i * (h - .2) / n, z + .068, lw - .16, .035, .012, '#7f827c'); k.box(c, y + h * .47, z + .055, lw, .1, .05, '#dcddd6'); }
  if (hood) k.add(new THREE.TorusGeometry(w / 2 + .12, .07, 5, 12, Math.PI), x, y + h + .1, z + .08, col);
}
export function bush(k, x, y, z, r, col, seed = 1){ const g = new THREE.IcosahedronGeometry(r, LITE ? 1 : 2), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++){ const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = 1 + .13 * Math.sin(a * 5 / r + seed) * Math.sin(c * 5 / r + seed * 2) + .09 * Math.sin(b * 9 / r + a * 7 / r); p.setXYZ(i, a * f, Math.max(-r * .3, b * f * .82), c * f); } g.computeVertexNormals(); k.add(g, x, y + r * .4, z, col); }

// Malaysian school block: classrooms behind an open corridor on one long side, parapets in the school's colours, louvred windows,
// stair tower at an end, long gabled roof. b = [x, z, w, d, ry]; side = 1: the corridor faces local +z.
export function schoolBlock({ k, r, d }, b, { f = 3, roof = '#b8322c', wall = '#efe2b4', band = '#d98a2b', side = 1, stair = 1, fh = 3.3, y = 0, door = '#2f5d8c' } = {}){
  const [x, z, w, dp, ry] = b, C = 2.2, H = f * fh, zc = side * (dp / 2 - .1), zi = side * (dp / 2 - C); for (const q of [k, r, d]) q.at(x, z, ry, y);
  k.box(0, 0, -side * C / 2, w, H, dp - C, wall); k.box(0, 0, 0, w + .3, .32, dp + .3, '#b9b5a9');
  const n = Math.max(2, Math.round(w / 3.6)), s = w / n;
  for (let i = 1; i <= f; i++) k.box(0, i * fh - .22, 0, w + .3, .24, dp + .3, i === f ? '#e8e5da' : '#dedacd');
  for (let i = 1; i < f; i++){ k.box(0, i * fh, zc, w, 1, .13, wall); k.box(0, i * fh + .62, zc + side * .05, w, .2, .1, band); }
  for (let i = 0; i <= n; i++) k.box(i * s - w / 2 + (i ? i === n ? -.16 : 0 : .16), 0, zc, .32, H, .32, '#f4f1e6');
  for (let i = 0; i < n; i++) for (let q = 0; q < f; q++){
    const u = (i + .5) * s - w / 2, v = q * fh + .32; if (i % 3 === 0){ d.box(u - s * .28, v, zi, 1, 2.15, .1, door); d.box(u + s * .2, v + .95, zi, s * .44, 1.15, .08, '#3a4a52'); } else d.box(u, v + .95, zi, s * .78, 1.15, .08, '#3a4a52');
    if (!LITE) for (const t of [.3, .6, .9]) k.box(u, v + .92 + t, zi + side * .05, s * .78, .03, .05, '#c9cfcf');
    const zb = -side * dp / 2; d.box(u, v + .85, zb, s * .74, 1.4, .1, '#38474f'); k.box(u, v + .85, zb - side * .04, .08, 1.4, .08, '#eef0ec'); k.box(u, v + .72, zb - side * .12, s * .8, .1, .3, '#e9e5d8'); k.box(u, v + 2.35, zb - side * .25, s * .84, .08, .55, '#e9e5d8');
  }
  if (stair){ const q = stair; k.box(q * (w / 2 + 1.7), 0, 0, 3.4, H + .3, dp, band); for (let i = 0; i < f; i++) for (const t of [-1, 1]) d.box(q * (w / 2 + 1.7), i * fh + 1.2, t * dp / 2, 1.7, 1.5, .1, '#4a4438'); }
  const W = w + (stair ? 3.4 : 0) + 1.6, ox = stair * 1.7, rise = Math.max(1.5, dp * .2); r.add(gable(W, dp + 2, rise), ox, H + .02, 0, roof); r.box(ox, H + rise - .06, 0, W + .1, .14, .4, roof); for (const q of [-1, 1]){ k.add(gableEnd(dp + 1.4, rise * .95), ox + q * (W / 2 - .85), H, 0, wall); k.box(ox, H - .08, q * (dp / 2 + 1), W, .2, .08, '#f1efe6'); }
}
export const kits = () => ({ k: new Kit(), r: new Kit(), d: new Kit() });
export const solidOf = ([x, z, w, d, ry], h) => ({ x, z, w, d, ry, h });
export const cornersOf = ([x, z, w, d, ry], e = .6) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * (w / 2 + e), v = b * (d / 2 + e); return [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)]; });
// one place = one group that is only drawn within `reach` metres
export function site(name, x, z, reach, meshes){ const g = new THREE.Group(); g.name = name; g.userData.noDrape = true; g.userData.at = [x, z, reach]; g.add(...meshes); return g; }
export const seeSites = (list, p) => { for (const g of list){ const [x, z, r] = g.userData.at; g.visible = Math.hypot(p.x - x, p.z - z) < r; } };

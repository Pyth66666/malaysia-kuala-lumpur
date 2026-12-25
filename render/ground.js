// The land itself. OSM leaves most ground untagged, so what covers it is worked out from what is near: paving beside roads
// and buildings, tropical grass everywhere else. Beyond the mapped area the land continues as hazy suburb and forest.
import * as THREE from 'three';
import { canvas, canvasTex, LITE, rng, scan, NOISE } from './util.js';

const VARY = sh => {
  if (LITE) sh.fragmentShader = '#define LITE\n' + sh.fragmentShader;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${NOISE}`);
};

// 0 = paved, 255 = planted, painted once from the road and building outlines
export function coverMask(ways, buildings, box, water = [], tarmac = [], woods = [], size = 2048, village = 0){
  const S = LITE ? size / 2 : size, W = box.maxX - box.minX, D = box.maxZ - box.minZ, k = S / Math.max(W, D), H = Math.min(S, Math.ceil(D * k / 4) * 4), c = canvas(S, H), g = c.getContext('2d', { willReadFrequently: true }), X = x => (x - box.minX) * k, Z = z => (z - box.minZ) * k;
  // where trees stand close together (oil palm, forest): from far away the ground takes the colour of their crowns
  g.fillStyle = '#000'; g.fillRect(0, 0, S, H); for (const w of woods){ g.fillStyle = w.k === 'oil' ? '#999' : '#fff'; g.beginPath(); for (let i = 0; i < w.p.length; i += 2) g.lineTo(X(w.p[i]), Z(w.p[i + 1])); g.closePath(); g.fill(); }
  const rg = new Uint8Array(S * H * 2); { const d = g.getImageData(0, 0, S, H).data; for (let i = 0, n = S * H; i < n; i++) rg[i * 2 + 1] = d[i * 4]; }
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, H); g.strokeStyle = g.fillStyle = '#000'; g.lineJoin = g.lineCap = 'round';
  const foot = { footway: 1, path: 1, steps: 1, cycleway: 1, track: 1, pedestrian: 1 };
  for (const w of ways){ if (w.t) continue; g.lineWidth = ((w.w || 5) + (foot[w.h] ? 1 : w.h === 'service' ? 5 : 8.5)) * k; g.beginPath(); for (let i = 0; i < w.p.length; i += 2) g.lineTo(X(w.p[i]), Z(w.p[i + 1])); g.stroke(); }
  for (const b of buildings){ g.lineWidth = (b.area > 900 ? 11 : 6) * k; g.beginPath(); for (const [x, z] of b.ring) g.lineTo(X(x), Z(z)); g.closePath(); g.fill(); g.stroke(); }
  g.lineWidth = 5 * k; for (let i = 0; i < water.length; i += 9){ g.beginPath(); for (let v = 0; v < 9; v += 3) g.lineTo(X(water[i + v]), Z(water[i + v + 2])); g.closePath(); g.fill(); g.stroke(); }      // nothing grows in the lakes and rivers
  for (let i = 0; i < tarmac.length; i += 9){ g.beginPath(); for (let v = 0; v < 9; v += 3) g.lineTo(X(tarmac[i + v]), Z(tarmac[i + v + 2])); g.closePath(); g.fill(); }
  const s = canvas(S / 4, H / 4), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, S / 4, H / 4); g.globalAlpha = .55; g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, S, H); g.globalAlpha = 1;       // soften the edges a little
  { const d = g.getImageData(0, 0, S, H).data; for (let i = 0, n = S * H; i < n; i++) rg[i * 2] = d[i * 4]; } c.width = c.height = 1;
  const t = new THREE.DataTexture(rg, S, H, THREE.RGFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.anisotropy = 4; t.needsUpdate = true;
  return { tex: t, village, k: [k / S, k / H], planted: (x, z) => { const i = X(x) | 0, j = Z(z) | 0; return i < 0 || j < 0 || i >= S || j >= H ? 0 : rg[(j * S + i) * 2] / 255; },
    forest: (x, z) => { const i = X(x) | 0, j = Z(z) | 0; return i >= 0 && j >= 0 && i < S && j < H && rg[(j * S + i) * 2 + 1] > 200; } };
}

// tm.r: planted, tm.g: 0.6 oil palm, 1 jungle
const CROWNS = village => `
float crown = max(smoothstep(0.1, 0.5, tm.g), tm.r * ${village.toFixed(2)}) * smoothstep(500.0, 1500.0, length(vViewPosition)); if (crown > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.040, 0.064, 0.022) * (0.55 + 0.9 * kn(wp / 9.0) * kn(wp / 31.0 + 7.0) + 0.35 * kn(wp / 140.0)), crown * 0.86);`;
export function groundMaterial(mask, box){
  const m = new THREE.MeshStandardMaterial({ map: scan('concrete_pavement_col'), roughness: .96 }); m.name = 'land'; m.userData.noUv = true;
  m.onBeforeCompile = sh => {
    VARY(sh); Object.assign(sh.uniforms, { tLawn: { value: scan('lawn_col') }, tMask: { value: mask.tex }, uBox: { value: new THREE.Vector4(box.minX, box.minZ, ...mask.k) } });
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLawn, tMask; uniform vec4 uBox;').replace('#include <map_fragment>', `
vec2 wp = vWP.xz; float n1 = kn(wp / 37.0), n2 = kn(wp / 9.0);
#ifdef LITE
float n3 = 0.5;
#else
float n3 = kn(wp / 2.1);
#endif
vec3 tm = texture2D(tMask, (wp - uBox.xy) * uBox.zw).rgb; float green = tm.r; green = smoothstep(0.38, 0.62, green + (n2 - 0.5) * 0.35 + (n3 - 0.5) * 0.12);
vec3 pave = texture2D(map, wp / 5.2).rgb; pave = mix(vec3(dot(pave, vec3(0.333))), pave, 0.45) * 1.75; pave *= 0.68 + 0.42 * n1 + 0.14 * (n2 - 0.5); 
#ifndef LITE
pave *= 1.0 - 0.28 * smoothstep(0.6, 0.85, kn(wp / 4.6 + 31.0));
#endif
vec3 lawn = mix(texture2D(tLawn, wp / 4.3).rgb, texture2D(tLawn, wp.yx / 17.0).rgb, 0.45) * mix(vec3(0.74, 0.72, 0.66), vec3(1.10, 0.98, 0.98), n1 * 0.6 + n2 * 0.4);
float jungle = smoothstep(0.72, 0.95, tm.g);
if (jungle > 0.0){ vec3 litter = mix(vec3(0.085, 0.052, 0.024), vec3(0.17, 0.115, 0.05), n3 * 0.6 + 0.4 * kn(wp / 0.31)) * (0.6 + 0.7 * n2); float fine = 1.0 - smoothstep(12.0, 45.0, length(vViewPosition)), lf = kn(wp / 0.085 + 7.0), lg = kn(wp.yx / 0.16); litter *= 1.0 + fine * (0.75 * smoothstep(0.55, 0.9, lf) - 0.32 * (1.0 - smoothstep(0.2, 0.5, lg))); litter = mix(litter, lawn * 0.42, smoothstep(0.52, 0.75, n2 * 0.6 + n1 * 0.4)); lawn = mix(lawn, litter, jungle); pave = mix(pave, litter, jungle); }
diffuseColor.rgb *= mix(pave, lawn, green);${CROWNS(mask.village)}`);
  };
  m.customProgramCacheKey = () => 'kl-land'; return m;
}
export function lawnMaterial(mask, box){
  const m = new THREE.MeshStandardMaterial({ map: scan('lawn_col'), roughness: .97, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.name = 'lawn'; m.userData.noUv = true;
  m.onBeforeCompile = sh => { VARY(sh); if (mask){ Object.assign(sh.uniforms, { tMask: { value: mask.tex }, uBox: { value: new THREE.Vector4(box.minX, box.minZ, ...mask.k) } }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMask; uniform vec4 uBox;'); }
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
vec2 wp = vWP.xz; float n1 = kn(wp / 33.0), n2 = kn(wp / 7.0); diffuseColor.rgb *= mix(texture2D(map, wp / 3.6).rgb, texture2D(map, wp.yx / 15.0).rgb, 0.4) * mix(vec3(0.84, 0.80, 0.74), vec3(1.18, 1.05, 1.02), n1 * 0.6 + n2 * 0.4);${mask ? 'vec3 tm = texture2D(tMask, (wp - uBox.xy) * uBox.zw).rgb;' + CROWNS(mask.village) : ''}`); };
  m.customProgramCacheKey = () => mask ? 'kl-lawn-crowns' : 'kl-lawn'; return m;
}
// Scanned asphalt with tyre-polished lanes, oil and repairs varied in world space. `scale` keeps big roads darker.
export function asphaltMaterial(){
  const m = new THREE.MeshStandardMaterial({ map: scan('asphalt_02_col'), normalMap: LITE ? null : scan('asphalt_02_nor', false), normalScale: new THREE.Vector2(.8, .8), roughness: .88, vertexColors: true, side: THREE.DoubleSide }); m.name = 'asphalt';
  m.onBeforeCompile = sh => { VARY(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 wp = vWP.xz; vec3 t2 = texture2D(map, vec2(wp.x * 0.61 - wp.y * 0.79, wp.x * 0.79 + wp.y * 0.61) / 11.3).rgb; float mx = smoothstep(0.35, 0.65, kn(wp / 6.1 + 17.0)); diffuseColor.rgb = mix(diffuseColor.rgb, t2 * vColor, mx); vec3 avg = texture2D(map, vMapUv, 7.0).rgb * vColor; diffuseColor.rgb = max(diffuseColor.rgb, avg * 0.66);      // the scan has one strong crack: soften it so it does not repeat down the road
  float path = smoothstep(1.7, 2.0, vColor.r); diffuseColor.rgb = mix(diffuseColor.rgb, avg * (0.94 + 0.12 * kn(wp * 1.7)) * (1.0 - 0.10 * step(0.965, fract((wp.x + wp.y * 0.37) / 2.4))), path);
  float a = kn(wp / 23.0), b = kn(wp / 5.3), c = kn(wp / 1.1 + 9.0); diffuseColor.rgb *= (0.66 + 0.42 * a + 0.20 * (b - 0.5)) * (1.0 - 0.22 * smoothstep(0.74, 0.86, b) - 0.10 * smoothstep(0.7, 0.9, c)); }`); };
  m.customProgramCacheKey = () => 'kl-asphalt'; return m;
}
export function pavingMaterial(color = 0xffffff){
  const m = new THREE.MeshStandardMaterial({ map: scan('concrete_pavement_col'), color, roughness: .94, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); m.name = 'paving'; m.userData.noUv = true;
  m.onBeforeCompile = sh => { VARY(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
vec2 wp = vWP.xz; vec3 t = texture2D(map, wp / 3.4).rgb; t = mix(vec3(dot(t, vec3(0.333))), t, 0.5); diffuseColor.rgb *= t * (1.55 + 0.5 * kn(wp / 19.0)) * (1.0 - 0.2 * smoothstep(0.62, 0.85, kn(wp / 3.1)));`); };
  m.customProgramCacheKey = () => 'kl-paving'; return m;
}
// Tarmac of car parks and shop forecourts: patched and stained, a little lighter than the streets. Lies under the roads.
export function tarmacMaterial(){
  const m = new THREE.MeshStandardMaterial({ map: scan('asphalt_02_col'), color: 0xd2d2d0, roughness: .93, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }); m.name = 'tarmac'; m.userData.noUv = true;
  m.onBeforeCompile = sh => { VARY(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
vec2 wp = vWP.xz; vec3 avg = texture2D(map, wp / 7.0, 7.0).rgb, t = mix(texture2D(map, wp / 7.0).rgb, texture2D(map, vec2(wp.x * 0.61 - wp.y * 0.79, wp.x * 0.79 + wp.y * 0.61) / 9.3).rgb, smoothstep(0.35, 0.65, kn(wp / 6.1))); t = max(t, avg * 0.7);
diffuseColor.rgb *= t * (1.02 + 0.4 * kn(wp / 27.0) - 0.16 * smoothstep(0.7, 0.9, kn(wp / 2.3)));`); };
  m.customProgramCacheKey = () => 'kl-tarmac'; return m;
}
// Brown-green river water (the Klang carries silt) with small moving ripples; reflections come from the environment map.
export function waterMaterial(){
  const m = new THREE.MeshStandardMaterial({ color: 0x4b5a45, roughness: .09, metalness: .05, envMapIntensity: 1.15, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'water'; m.userData.time = { value: 0 }; m.userData.noUv = true;
  m.onBeforeCompile = sh => { VARY(sh); sh.uniforms.uWT = m.userData.time; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWT;')
    .replace('#include <normal_fragment_maps>', `
vec2 wp = vWP.xz; float d = 0.35, vd = length(vViewPosition) * 0.012, fade = 1.0 / (1.0 + vd + vd * vd * 0.6);      // far waves are finer than a pixel: left in, they flicker
#define WV(p) (kn((p) * 0.9 + vec2(uWT * 0.5, uWT * 0.2)) * 0.6 + kn((p) * 2.3 - vec2(uWT * 0.4, uWT * 0.6)) * 0.4)
float w0 = WV(wp), wx = WV(wp + vec2(d, 0.0)), wz = WV(wp + vec2(0.0, d)); normal = normalize((viewMatrix * vec4(normalize(vec3((w0 - wx) * 0.5 * fade, 1.0, (w0 - wz) * 0.5 * fade)), 0.0)).xyz);`)
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.75 + 0.5 * kn(vWP.xz / 27.0);'); };
  m.customProgramCacheKey = () => 'kl-water'; return m;
}

// Land outside the map: a coarse ring at least 5.5 km wide that carries the edge heights outward and rises into the Titiwangsa
// foothills in the north-east. Rooftops and tree cover are a painted texture: nothing here is a real mapped building.
// flat: a coastal plain of oil palm and villages, without the hills
export function hinterland(box, groundAt, flat = false){
  const c = canvas(1024), g = c.getContext('2d'), R = rng(404); g.fillStyle = '#4c6236'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 5200; i++){ const v = R(); g.fillStyle = `rgba(${44 + v * 40 | 0},${66 + v * 42 | 0},${30 + v * 20 | 0},.75)`; g.beginPath(); g.arc(R() * 1024, R() * 1024, 3 + R() * 9, 0, 7); g.fill(); }
  for (let b = 0; b < (flat ? 26 : 95); b++){ const x = R() * 1024, y = R() * 1024, a = R() * 3.14; g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = '#8b8a84'; g.lineWidth = 2; for (let r = -3; r <= 3; r++){ g.beginPath(); g.moveTo(-46, r * 13 - 5); g.lineTo(46, r * 13 - 5); g.stroke(); for (let q = -44; q < 44; q += 5.2){ if (R() < .16) continue; g.fillStyle = ['#a5664c', '#b57a5c', '#8f5a48', '#bdb8ac', '#d8d4c8', '#9b8f84'][R() * 6 | 0]; g.fillRect(q, r * 13, 4.2, 6); } } g.restore(); }
  // the same suburbs by night: scattered house and street lights
  const e = canvas(1024), k = e.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 5200; i++){ const v = R(); k.fillStyle = v < .75 ? `rgba(255,190,110,${.25 + R() * .75})` : `rgba(215,230,255,${.25 + R() * .6})`; k.fillRect(R() * 1024, R() * 1024, 1.6, 1.6); }
  const t = canvasTex(c), E = Math.max(8400, (box.maxX - box.minX) / 2 + 5500), n = Math.round(72 * E / 8400), cx = (box.minX + box.maxX) / 2, cz = (box.minZ + box.maxZ) / 2, geo = new THREE.PlaneGeometry(E * 2, E * 2, n, n).rotateX(-Math.PI / 2).translate(cx, 0, cz), p = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  const hn = (x, z) => Math.sin(x * .0011 + 2) * Math.cos(z * .0013) * .5 + Math.sin(x * .0031 + z * .0021) * .3 + Math.sin(z * .0057 - x * .0043) * .2;
  for (let i = 0; i < p.count; i++){
    const x = p.getX(i), z = p.getZ(i), dx = Math.max(box.minX - x, 0, x - box.maxX), dz = Math.max(box.minZ - z, 0, z - box.maxZ), d = Math.hypot(dx, dz), ne = Math.max(0, ((x - cx) - (z - cz)) / (Math.hypot(x - cx, z - cz) || 1)) / 1.42;
    const far = Math.min(1, d / 5200); p.setY(i, groundAt(x, z) * (1 - far * .6) - (d > 0 ? 1.5 : 14) + far * far * (24 + 26 * hn(x, z)) + Math.pow(Math.max(0, ne - .25) / .75, 1.4) * Math.pow(Math.max(0, far - .35) / .65, 1.6) * (430 + 210 * hn(x * 1.7, z * 1.7)));
    if (flat) p.setY(i, groundAt(x, z) - (d > 0 ? .6 : 14));
    uv.setXY(i, x / 1150, z / 1150);
  }
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 1, emissive: 0xffffff, emissiveMap: canvasTex(e), emissiveIntensity: 0 })); m.material.userData.night = 1.6; m.name = 'Hinterland'; m.userData.noDrape = true; m.receiveShadow = false; return m;
}

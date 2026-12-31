// The light of the street lamps. Thousands of real lights would stop any graphics card, so all of them are drawn once into one map of the city:
// how bright it is at each spot, and how high the road is there. Every lit material reads it, so the light falls on roads, walls, cars and people alike.
import * as THREE from 'three';
import { LITE } from './util.js';

const S = LITE ? 1024 : 2048, data = new Uint16Array(S * S * 2), tex = new THREE.DataTexture(data, S, S, THREE.RGFormat, THREE.HalfFloatType), box = new THREE.Vector4(0, 0, 0, 0);      // box: corner x, corner z, 1 / metres across, strength now
tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; tex.clone = () => tex; box.clone = () => box;      // one map shared by every material, not a copy each
for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, { uLampMap: { value: tex }, uLampBox: { value: box } });

const C = THREE.ShaderChunk; if (!C.lights_pars_begin.includes('uLampMap')){
  C.lights_pars_begin = 'uniform sampler2D uLampMap; uniform vec4 uLampBox;\n' + C.lights_pars_begin;
  C.lights_fragment_end = `
#if defined( RE_IndirectDiffuse )
if (uLampBox.w > 0.004){
  vec3 lw = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; vec2 lq = texture2D(uLampMap, (lw.xz - uLampBox.xy) * uLampBox.z).rg;
  if (lq.r > 0.002){ float lh = lw.y - lq.g / lq.r, up = (vec4(geometryNormal, 0.0) * viewMatrix).y;      // metres above the road there; nothing above the lamp itself is lit
    reflectedLight.directDiffuse += vec3(1.0, 0.74, 0.45) * (uLampBox.w * min(lq.r, 1.5) * (0.30 + 0.70 * max(up, 0.0)) * smoothstep(9.6, 6.0, lh) * smoothstep(-4.0, -1.5, lh)) * BRDF_Lambert(material.diffuseColor); }
}
#endif
` + C.lights_fragment_end;
}
// lamps: [x, z, height of the road] under each head; b: the area of the map
export function setLamps(lamps, b){
  const W = Math.max(b.maxX - b.minX, b.maxZ - b.minZ), k = S / W, R = 19, I = new Float32Array(S * S), H = new Float32Array(S * S); box.set(b.minX, b.minZ, 1 / W, 0);
  for (const [x, z, y] of lamps){ const X = (x - b.minX) * k, Z = (z - b.minZ) * k, r = R * k;
    for (let j = Math.max(0, Math.floor(Z - r)); j <= Math.min(S - 1, Z + r); j++) for (let i = Math.max(0, Math.floor(X - r)); i <= Math.min(S - 1, X + r); i++){ const d = Math.hypot(i + .5 - X, j + .5 - Z) / k; if (d >= R) continue; const f = 1 - d / R, v = f * f / (1 + (d / 8) ** 2), q = j * S + i; I[q] += v; H[q] += v * y; } }
  const h = THREE.DataUtils.toHalfFloat; for (let q = 0; q < I.length; q++) if (I[q]){ data[q * 2] = h(I[q]); data[q * 2 + 1] = h(H[q]); } tex.needsUpdate = true;
}
export const lampPower = k => { box.w = k * 15; };

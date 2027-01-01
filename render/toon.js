// From the author's own game Hollowbell (render/toon.js). The drawn look: three flat tones of light, a cool tint in the shade, a bright rim, and an ink line round every shape.
import * as THREE from 'three';
const ramp = new THREE.DataTexture(new Uint8Array([105, 105, 105, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
export const time = { value: 0 };
const NOISE = `float hh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float nn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export { NOISE };
// paint: how strongly brush strokes show. moss: green on what faces up. rim: light along the edge. crack: a uniform 0..1 that opens glowing cracks
export function toon(color, { paint = 0, moss = 0, rim = .25, crack = null, glow = null, ...more } = {}){
  const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...more });
  m.customProgramCacheKey = () => `toon${paint}|${moss}|${rim}|${!!crack}|${!!glow}`;
  m.onBeforeCompile = s => {
    s.uniforms.uT = time; if (crack) s.uniforms.uCrack = crack; if (glow) s.uniforms.uGlow = glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vO; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      vO = position; { vec4 q = vec4(transformed, 1.); vec3 k = objectNormal;
      #ifdef USE_INSTANCING
        q = instanceMatrix * q; k = mat3(instanceMatrix) * k;
      #endif
      vW = (modelMatrix * q).xyz; vWN = normalize(mat3(modelMatrix) * k); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vO; varying vec3 vWN; uniform float uT; ${crack ? 'uniform float uCrack;' : ''} ${glow ? 'uniform float uGlow;' : ''} ${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      ${paint ? `{ float b = nn(vW * vec3(.5, 1.6, .5)) * .6 + nn(vW * vec3(1.9, 5., 1.9)) * .4; b = floor(b * 5.) / 5.; diffuseColor.rgb *= 1. + (b - .45) * ${paint.toFixed(2)}; }` : ''}
      ${moss ? `{ float g = step(.62 - ${moss.toFixed(2)} * .25, nn(vW * .55) * .7 + nn(vW * 2.7) * .3) * smoothstep(.45, .7, vWN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .36, .16) * (.8 + .5 * nn(vW * 4.)), g); }` : ''}`)
      .replace('#include <opaque_fragment>', `
      { float l = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight = mix(outgoingLight * vec3(.86, .93, 1.18), outgoingLight, smoothstep(.05, .5, l)); }
      ${rim ? `{ float e = 1. - max(0., dot(normalize(vViewPosition), normal)); outgoingLight += diffuseColor.rgb * step(.68, e) * max(0., normal.y * .6 + .4) * ${rim.toFixed(2)}; }` : ''}
      ${crack ? 'if (uCrack > .001){ float q = abs(nn(vO * 5.) - .5) + abs(nn(vO * 11. + 7.) - .5) * .35; outgoingLight = mix(outgoingLight, vec3(3.2, 1.7, .5), 1. - step(uCrack * .085, q)); }' : ''}
      ${glow ? 'outgoingLight += diffuseColor.rgb * uGlow;' : ''}
      #include <opaque_fragment>`);
  };
  return m;
}
const inks = new Map();
export function ink(width = .012, skinned = 1){
  const key = width + '|' + skinned; if (inks.has(key)) return inks.get(key);
  const m = new THREE.MeshBasicMaterial({ color: 0x1b1626, side: THREE.BackSide }); m.customProgramCacheKey = () => 'ink' + key;
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#include <normal_pars_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifndef USE_SKINNING
      objectNormal = normal;
    #endif
    `).replace('#include <project_vertex>', `#include <project_vertex>
    { vec3 k = normalize(normalMatrix * ${skinned === 2 ? 'mat3(instanceMatrix) * ' : ''}objectNormal); float far = clamp(-mvPosition.z * .16, .6, 5.); mvPosition.xyz += k * ${width.toFixed(4)} * far; gl_Position = projectionMatrix * mvPosition; }`)
    .replace('#include <normal_pars_vertex>', '').replace('void main() {', 'void main() {\nvec3 objectNormal = normal;').replace('#include <beginnormal_vertex>', '#ifdef USE_SKINNING\nobjectNormal = normal;\n#endif').replace('#include <defaultnormal_vertex>', ''); };
  inks.set(key, m); return m;
}
// a mesh with its ink line
export function drawn(geo, mat, width = .012){ const g = new THREE.Mesh(geo, mat); g.castShadow = g.receiveShadow = true; if (width){ const o = new THREE.Mesh(geo, ink(width)); o.userData.ink = true; g.add(o); } return g; }
export function many(geo, mat, mats, width = .02){ const a = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((m, i) => a.setMatrixAt(i, m)); a.castShadow = a.receiveShadow = true; a.computeBoundingSphere(); if (width){ const b = new THREE.InstancedMesh(geo, ink(width, 2), mats.length); b.instanceMatrix = a.instanceMatrix; b.boundingSphere = a.boundingSphere; a.add(b); } return a; }

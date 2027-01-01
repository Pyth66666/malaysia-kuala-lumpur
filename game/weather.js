// Time of day and weather. A time (sunrise, day, sunset, night) and a weather (clear, wind, rain) are chosen on their own; render/sky.js holds the
// light of each and this file walks from one to the other, wets the ground, and fills the air: rain that slants with the wind, splashes and
// rings where it lands, lightning, and leaves torn loose before a storm. Drops and leaves live in the graphics card: one draw call each.
import * as THREE from 'three';
import { LITE } from '../render/util.js';
import { EXPO } from '../render/tone.js';
import { DAY, mixSky, skyFor } from '../render/sky.js';

const RAIN_N = { low: 1500, medium: 8000, high: 11000 }, BOX = new THREE.Vector3(34, 22, 34), LEAF = new THREE.Vector3(46, 14, 46);
const WRAP = 'vec3 wrap(vec3 seed, vec3 box, vec3 go, vec3 eye){ return mod(seed * box + go - eye, box) - box * 0.5 + eye; }';
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Weather {
  constructor(game){ this.g = game; this.kl = game.kl; this.time = 'day'; this.air = 'clear'; this.from = this.to = null; this.k = 1; this.flash = 0; this.nextFlash = 5; this.mats = []; this.go = new THREE.Vector3(); this.leafGo = new THREE.Vector3(); this.gust = 0; this.wet = 0; }
  get mode(){ return this.air === 'clear' ? this.time : this.air; }
  build(){
    const N = LITE ? RAIN_N.low : RAIN_N.high, eye = this.uEye = { value: new THREE.Vector3() }, wind = this.uWind = { value: new THREE.Vector3() }, day = this.uCol = { value: new THREE.Color() };      // uWind: metres a second
    const seeds = (n, seed) => { const a = new Float32Array(n * 3); let s = seed; for (let i = 0; i < a.length; i++){ s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return new THREE.InstancedBufferAttribute(a, 3); };
    const field = (n, seed, mat) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', seeds(n, seed)); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; m.userData.noDrape = true; m.renderOrder = 5; this.kl.scene.add(m); return m; };
    // ----- rain: thin streaks along their own fall, brighter against the dark, gone close to the eye
    this.rain = field(N, 71, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uGo: { value: this.go }, uEye: eye, uFall: { value: new THREE.Vector3(0, -9, 0) }, uExpo: EXPO, uCol: day, uK: { value: 0 }, uBox: { value: BOX } },
      vertexShader: `attribute vec3 seed; uniform vec3 uGo, uEye, uFall, uBox; varying float vA; varying vec2 vQ; ${WRAP}
void main(){ vec3 p = wrap(seed, uBox, uGo * (0.85 + 0.3 * fract(seed.x * 57.0)), uEye), d = normalize(uFall), to = p - uEye; float far = length(to); vec3 side = normalize(cross(d, to)); float w = 0.0022 + far * 0.0007, len = 0.20 + 0.36 * fract(seed.y * 91.0); p += side * position.x * w - d * position.y * len; vQ = vec2(position.x, position.y); vA = smoothstep(0.8, 2.6, far) * (1.0 - smoothstep(uBox.x * 0.32, uBox.x * 0.5, far)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: '#include <kl_out>\nuniform vec3 uCol; uniform float uK; varying float vA; varying vec2 vQ; void main(){ float a = (1.0 - vQ.x * vQ.x) * vQ.y * (1.0 - vQ.y) * 4.0; gl_FragColor = vec4(klOut(uCol * .82), klThin(a * vA * uK * 0.52)); }' }));
    // ----- splashes: a small crown of water, placed on the ground near the eye again and again
    this.nS = LITE ? 60 : 220; this.spl = field(this.nS, 113, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uExpo: EXPO, uCol: day, uK: { value: 0 } },
      vertexShader: 'attribute vec4 spot; varying vec2 vQ; varying float vT; void main(){ vT = spot.w; vQ = position.xy; vec4 q = viewMatrix * vec4(spot.xyz, 1.0); float s = 0.055 + 0.05 * fract(spot.x * 7.3); q.xy += vec2(position.x * s * (0.5 + vT), position.y * s * 1.5); gl_Position = projectionMatrix * q; }',
      fragmentShader: '#include <kl_out>\nuniform vec3 uCol; uniform float uK; varying vec2 vQ; varying float vT; void main(){ float h = 4.0 * vT * (1.0 - vT) * (0.35 + 0.65 * vQ.x * vQ.x), rim = smoothstep(0.16, 0.0, abs(vQ.y - h)) * step(0.02, vQ.y) + smoothstep(0.10, 0.0, vQ.y) * 0.5; gl_FragColor = vec4(klOut(uCol * .82), klThin(rim * (1.0 - vT) * (1.0 - vQ.x * vQ.x) * 0.55 * uK)); }' }));
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(this.nS * 4), 4); this.spot.setUsage(THREE.DynamicDrawUsage); this.spl.geometry.setAttribute('spot', this.spot); for (let i = 0; i < this.nS; i++) this.spot.array[i * 4 + 3] = 9;
    // ----- leaves: flat scraps that tumble along with the gusts
    this.leaf = field(LITE ? 60 : 190, 911, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uGo: { value: this.leafGo }, uEye: eye, uT: { value: 0 }, uCol: { value: new THREE.Color() }, uBox: { value: LEAF } },
      vertexShader: `attribute vec3 seed; uniform vec3 uGo, uEye, uBox; uniform float uT; varying vec2 vQ; varying vec3 vC; ${WRAP}
void main(){ float r = fract(seed.x * 41.0), a = uT * (3.0 + 5.0 * r) + seed.y * 40.0, b = uT * (2.0 + 4.0 * seed.z) + seed.x * 20.0; vec3 p = wrap(seed, uBox, uGo * (0.6 + 0.8 * r), uEye); p.y += sin(uT * 1.7 + seed.z * 30.0) * 0.5; float gone = 1.0 - smoothstep(uBox.x * 0.36, uBox.x * 0.5, length(p.xz - uEye.xz)); vec2 q = vec2(position.x * 0.035, (position.y - 0.5) * 0.12) * (0.7 + 0.8 * seed.z) * gone;
  vec3 u = vec3(cos(a), sin(a) * 0.6, sin(a) * 0.8), v = normalize(cross(u, vec3(cos(b), sin(b), 0.3))); vQ = position.xy; vC = mix(vec3(0.30, 0.22, 0.07), vec3(0.14, 0.24, 0.05), step(0.55, r)) * (0.7 + 0.6 * abs(v.y)); gl_Position = projectionMatrix * viewMatrix * vec4(p + u * q.x + v * q.y, 1.0); }`,
      fragmentShader: 'uniform vec3 uCol; varying vec2 vQ; varying vec3 vC; void main(){ float y = vQ.y * 2.0 - 1.0; if (abs(vQ.x) > 1.0 - y * y) discard; gl_FragColor = vec4(vC * uCol, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    // ----- wet ground: darker, glossy, puddles in the hollows, rings where drops land
    const M = this.kl.meshes ?? {}, mats = new Set(); for (const m of [M.roadMesh, M.ground]) if (m?.material) mats.add(m.material);
    this.g.ground?.group.traverse(o => { if (o.material && !o.isInstancedMesh && o.material.map) mats.add(o.material); });
    this.uWet = { value: 0 }; this.uTime = { value: 0 };
    for (const m of mats){
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.uniforms.uWet = this.uWet; sh.uniforms.uT = this.uTime;
        if (!sh.fragmentShader.includes('varying vec3 vWP;')){ sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;'); }
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uWet; uniform float uT;
float wh(vec2 p){ p = mod(p, 1024.0); return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }
float puddle(vec2 p){ return smoothstep(0.52, 0.66, wn(p * 0.23) * 0.65 + wn(p * 0.9) * 0.35); }
vec2 rings(vec2 p, float t){ vec2 i = floor(p), f = fract(p) - 0.5; float h = wh(i), k = fract(t + h); vec2 o = f - (vec2(wh(i + 7.0), wh(i + 13.0)) - 0.5) * 0.5; float d = length(o), r = k * 0.42; return o / max(d, 0.001) * sin((d - r) * 60.0) * smoothstep(0.07, 0.0, abs(d - r)) * (1.0 - k); }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat hardK = smoothstep(0.35, 0.8, wetK), pud = uWet > 0.01 ? puddle(vWP.xz) * hardK : 0.0; roughnessFactor = mix(roughnessFactor, mix(mix(0.74, 0.30, hardK), 0.05, pud), uWet * (0.75 + 0.25 * pud));      // wet grass and soil: a dull sheen, never a mirror')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (uWet > 0.01){ float nearK = 1.0 - smoothstep(9.0, 26.0, length(vViewPosition)); vec3 flatN = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); if (dot(flatN, nonPerturbedNormal) > 0.9){ normal = normalize(mix(normal, nonPerturbedNormal, uWet * (0.35 + 0.65 * pud))); if (nearK > 0.0){ vec2 g = rings(vWP.xz * 2.3, uT * 1.7) + rings(vWP.xz * 3.7 + 5.0, uT * 2.3 + 0.4); normal = normalize(normal + (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz * uWet * nearK * hardK * (0.10 + 0.22 * pud)); } } }')
          .replace('#include <color_fragment>', '#include <color_fragment>\nif (uWet > 0.01) diffuseColor.rgb *= 1.0 - uWet * mix(0.17, 0.34 + 0.24 * puddle(vWP.xz), smoothstep(0.1, 0.8, wetK));');
      };
      m.customProgramCacheKey = (() => { const o = m.customProgramCacheKey; return () => (o ? o.call(m) : '') + 'wet2'; })(); m.needsUpdate = true; this.mats.push(m);
    }
    console.log('[weather] built, wet materials:', this.mats.length); return this;
  }
  // time: sunrise | day | sunset | night; air: clear | wind | rain. Leave one out to keep it. now: without the slow change.
  set({ time = this.time, air = this.air } = {}, now){
    const kl = this.kl, was = kl.getState().night; this.time = time; this.air = air; if (kl.actor) return; if (time !== 'night') this.lastDay = time;
    this.from = { ...mixSky(DAY, DAY, 0, skyFor('day')) }; this.to = skyFor(time === 'night' ? this.lastDay ?? 'day' : time, air); this.k = now ? 1 : 0; this.done = false; kl.setEnv(time === 'night' ? 'day' : air === 'clear' ? time : time + air); if ((time === 'night') !== was) kl.setNight(time === 'night'); if (now) this.lay(); this.onchange?.();
  }
  setMode(m){ this.set(m === 'rain' || m === 'wind' ? { air: m } : { time: m === 'clear' ? 'day' : m === 'dusk' ? 'sunset' : m, air: 'clear' }, true); }
  // the N key and the Night button go through setNight() in index.html; this keeps up with them
  nightSwitched(on){ if (on === (this.time === 'night')) return; this.time = on ? 'night' : this.lastDay ?? 'day'; if (this.to){ this.k = 1; this.done = false; } this.onchange?.(); }
  lay(){
    const kl = this.kl, k = smooth(0, 1, this.k), night = !!kl.getState().night; mixSky(this.from, this.to, k, DAY); if (night){ const w = DAY.wet; kl.scene.fog.near = kl.NIGHT.fogNear * (1 - .92 * w); kl.scene.fog.far = kl.NIGHT.fogFar * (1 - .66 * w); return; }
    kl.daylight(); for (const m of kl.winLit ?? []) m.emissiveIntensity = DAY.win * (m.userData.night ?? .85); kl.streetLamps(smooth(.5, 1, DAY.street)); kl.traffic?.setNight(DAY.cars > .5);
  }
  update(dt, cx, cy, cz){
    const kl = this.kl, night = !!kl.getState().night; if (kl.actor) return; this.nightSwitched(night);
    if (this.to && !this.done){ this.k = Math.min(1, this.k + dt / 3); this.lay(); this.done = this.k >= 1; }
    // wind comes in gusts
    this.uTime.value += dt; const t = this.uTime.value, W = DAY.wind; this.gust = .55 + .3 * Math.sin(t * .43) + .25 * Math.sin(t * 1.13 + 1) * Math.sin(t * .27); const v = W * (3 + 9 * Math.max(0, this.gust)); this.uWind.value.set(v * .92, 0, v * -.38); kl.foliage?.wind(t, W, this.gust);
    const u = kl.skyMat.uniforms; u.uDrift.value.x += dt * .0035 * DAY.drift; u.uDrift.value.y += dt * .0012 * DAY.drift;
    this.wet += (DAY.wet - this.wet) * Math.min(1, dt * (DAY.wet > this.wet ? .7 : .12)); if (this.k >= 1 && dt === 0) this.wet = DAY.wet; this.uWet.value = this.wet < .02 ? 0 : this.wet; const k = DAY.wet; this.uEye.value.set(cx, cy, cz);
    this.rain.visible = this.spl.visible = k > .02;
    if (this.rain.visible){
      this.uCol.value.setRGB(...(night ? [.42, .45, .52] : [.80, .84, .89])); const m = this.rain.material.uniforms, f = m.uFall.value.set(this.uWind.value.x * .8, -10.5, this.uWind.value.z * .8); this.go.addScaledVector(f, dt); for (const [a, b] of [['x', BOX.x], ['y', BOX.y], ['z', BOX.z]]) if (Math.abs(this.go[a]) > b * 4000) this.go[a] = 0;
      m.uK.value = k; this.rain.geometry.instanceCount = Math.floor(Math.min(RAIN_N.high, RAIN_N[this.g.quality] ?? RAIN_N.medium) * k); this.spl.material.uniforms.uK.value = k; this.spl.geometry.instanceCount = this.nS;
      const S = this.spot.array, G = kl.groundAt(cx, cz), high = cy - G > 24; if (high) this.spl.visible = false; else { for (let i = 0; i < this.nS; i++){ const o = i * 4; S[o + 3] += dt / .26; if (S[o + 3] >= 1){ const a = Math.random() * 6.283, r = 1.5 + Math.random() ** .7 * 15, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; S[o] = x; S[o + 1] = kl.buildingHeightAt(x, z) > 1 ? -99 : kl.groundAt(x, z) + .03; S[o + 2] = z; S[o + 3] = S[o + 3] > 8 ? Math.random() : 0; } } this.spot.needsUpdate = true; }
      this.nextFlash -= dt; if (this.nextFlash < 0){ this.flash = kl.gfx?.now.calm ? 0 : 1; this.nextFlash = 8 + Math.random() * 16; }
    }
    if (this.flash > 0){ this.flash = Math.max(0, this.flash - dt * 1.7); const f = this.flash, b = f > .82 || f < .62 && f > .4 ? f : f * .25; u.uFlash.value = b; kl.hemi.intensity = (night ? kl.NIGHT.hemiI : DAY.hemiI) * (1 + b * (night ? 5 : 1.6)); }      // lightning flickers twice
    this.leaf.visible = W > .4 && !night; if (this.leaf.visible){ const m = this.leaf.material.uniforms; this.leafGo.addScaledVector(this.uWind.value, dt); this.leafGo.y -= dt * .5; m.uT.value = t; m.uCol.value.copy(DAY.sunC).multiplyScalar(.5 + DAY.sunI * .28); this.leaf.geometry.instanceCount = Math.floor((LITE ? 60 : 190) * smooth(.35, 1, W)); }
  }
}

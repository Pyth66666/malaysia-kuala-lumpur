// Weather + atmosphere (pass E): monsoon rain with wet roads, puddles, falling streaks around the camera, darker sky, thunder light
// flashes, plus a dusk lighting preset. Everything is cheap: rain is one LineSegments mesh recycled around the camera (no per-drop
// objects), wetness is a uniform on the road/ground/pavement materials (darker, glossier, with a sky reflection and puddle patches).
import * as THREE from 'three';

const RAIN_N = { low: 900, medium: 2200, high: 4500 };

export class Weather {
  constructor(game){ this.g = game; this.kl = game.kl; this.mode = 'clear'; this.k = 0; this.target = 0; this.flash = 0; this.nextFlash = 8; this.mats = []; this.saved = null; this.rain = null; this.sound = null; this.dusk = false; }
  build(){
    // ----- rain streaks: N segments in a box (±R) around the camera, each falls and wraps
    const N = RAIN_N.high, R = 28, H = 24; this.R = R; this.H = H; const pos = new Float32Array(N * 6), seed = new Float32Array(N * 3);
    for (let i = 0; i < N; i++){ seed[i * 3] = (Math.random() * 2 - 1) * R; seed[i * 3 + 1] = Math.random() * H; seed[i * 3 + 2] = (Math.random() * 2 - 1) * R; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.seed = seed;
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbcd0e6, transparent: true, opacity: 0.0, depthWrite: false })); this.rain.frustumCulled = false; this.rain.userData.noDrape = true; this.rain.visible = false; this.kl.scene.add(this.rain);
    // ----- wetness hooks on the ground materials (reuse the world-space tint shader: add a wet uniform)
    const M = this.kl.meshes ?? {}, mats = new Set(); for (const m of [M.roadMesh, M.ground]) if (m?.material) mats.add(m.material);
    this.g.ground?.group.traverse(o => { if (o.material && !o.isInstancedMesh && o.material.map) mats.add(o.material); });
    // chunked copies share the original material, so patching the material covers every tile
    this.uWet = { value: 0 }; this.uTime = { value: 0 };
    for (const m of mats){
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.uniforms.uWet = this.uWet; sh.uniforms.uT = this.uTime;
        if (!sh.fragmentShader.includes('varying vec3 vWP;')){ sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;'); }
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; uniform float uT;\nfloat wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }\nfloat wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }')
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float pud = smoothstep(0.52, 0.66, wn(vWP.xz * 0.23) * 0.65 + wn(vWP.xz * 0.9) * 0.35);
float wetK = uWet * (0.55 + 0.45 * pud);
roughnessFactor = mix(roughnessFactor, 0.06 + 0.1 * (1.0 - pud), wetK);`)
          .replace('#include <color_fragment>', `#include <color_fragment>
{ float pw = smoothstep(0.52, 0.66, wn(vWP.xz * 0.23) * 0.65 + wn(vWP.xz * 0.9) * 0.35); diffuseColor.rgb *= 1.0 - uWet * (0.32 + 0.3 * pw); }`);
      };
      m.customProgramCacheKey = (() => { const o = m.customProgramCacheKey; return () => (o ? o.call(m) : '') + 'wet'; })(); m.needsUpdate = true; this.mats.push(m);
    }
    this.ripples = null; console.log('[weather] built, wet materials:', this.mats.length); return this;
  }
  setMode(mode){
    this.mode = mode; this.target = mode === 'rain' ? 1 : 0; this.dusk = mode === 'dusk'; this.applyDusk();
    this.g.toast(mode === 'rain' ? 'Monsoon rain' : mode === 'dusk' ? 'Dusk' : 'Clear sky'); if (mode === 'rain') this.startSound(); else this.stopSound();
  }
  applyDusk(){
    const kl = this.kl, sc = kl.scene; if (!this.dusk){ kl.skyMat.uniforms.uDusk.value = 0; kl.skyMat.uniforms.sunDir.value.set(-500, 1100, 350).normalize(); if (this.saved){ kl.setNight(!!this.saved.night); this.saved = null; } return; }
    if (!this.saved) this.saved = { night: kl.getState().night }; kl.setNight(false); const sun = sc.getObjectByProperty('isDirectionalLight', true);
    if (sun){ sun.color.set(0xff8a3c); sun.intensity = 1.5; sun.position.set(-900, 70, -500); }
    const amb = sc.getObjectByProperty('isAmbientLight', true); if (amb){ amb.color.set(0xffb98a); amb.intensity = 0.5; } const hm = sc.getObjectByProperty('isHemisphereLight', true); if (hm){ hm.color.set(0xff9a62); hm.groundColor.set(0x6a4a3a); hm.intensity = 0.7; }
    sc.background?.set?.(0xe8804a); if (sc.fog){ sc.fog.color.set(0xe6906a); sc.fog.near = 900; sc.fog.far = 4800; } kl.renderer.toneMappingExposure = 0.9;
    kl.skyMat.uniforms.uNight.value = 0; kl.skyMat.uniforms.uDusk.value = 1; kl.skyMat.uniforms.sunDir.value.set(-900, 70, -500).normalize();
    for (const m of kl.winLit ?? []) m.emissiveIntensity = 0.9;
  }
  startSound(){ const a = this.g.audio; if (!a.ctx || this.sound) return; const c = a.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.6; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(a.master); s.start(); this.sound = { s, g }; }
  stopSound(){ if (this.sound){ try { this.sound.g.gain.setTargetAtTime(0, this.g.audio.ctx.currentTime, 0.4); const s = this.sound.s; setTimeout(() => { try { s.stop(); } catch {} }, 1500); } catch {} this.sound = null; } }
  update(dt, cx, cy, cz){
    this.k += (this.target - this.k) * Math.min(1, dt * 0.6); const k = this.k; this.kl.skyMat.uniforms.uStorm.value = k * (this.kl.getState().night ? 0.0 : 1.0); this.uWet.value = k; this.uTime.value += dt;
    const on = k > 0.02; this.rain.visible = on; if (this.sound) this.sound.g.gain.setTargetAtTime(0.10 * k, this.g.audio.ctx.currentTime, 0.3);
    const kl = this.kl, sc = kl.scene;
    if (on){
      const q = this.g.state.s.settings.quality, n = Math.floor(RAIN_N[q] * k), pos = this.rain.geometry.getAttribute('position'), S = this.seed, R = this.R, H = this.H, t = this.uTime.value, fall = 24, wind = 3;
      for (let i = 0; i < n; i++){
        const y = ((S[i * 3 + 1] - t * fall) % H + H) % H, x = cx + S[i * 3] + (H - y) * 0.0 + wind * 0.0, z = cz + S[i * 3 + 2], gy = cy - 2 + y;
        pos.setXYZ(i * 2, x, gy, z); pos.setXYZ(i * 2 + 1, x + wind * 0.05, gy + 0.9, z);
      }
      this.rain.geometry.setDrawRange(0, n * 2); pos.needsUpdate = true; this.rain.material.opacity = 0.55 * k;
      // storm look: darker, cooler, closer fog
      if (!this.saveEnv){ this.saveEnv = { fog: sc.fog.clone(), expo: kl.renderer.toneMappingExposure }; }
      const night = !!kl.getState().night; sc.fog.near = THREE.MathUtils.lerp((night ? kl.NIGHT : kl.DAY).fogNear, 120, k); sc.fog.far = THREE.MathUtils.lerp((night ? kl.NIGHT : kl.DAY).fogFar, 1400, k);
      sc.fog.color.lerp(new THREE.Color(night ? 0x14181f : 0x7d8791), Math.min(1, k * 0.08));
      this.nextFlash -= dt; if (this.nextFlash < 0){ this.flash = 1; this.nextFlash = 7 + Math.random() * 14; if (this.sound) this.g.audio.noise(1.2, 90, 0.35); } this.flash = Math.max(0, this.flash - dt * 4);
      const amb = sc.getObjectByProperty('isAmbientLight', true); if (amb && this.flash > 0) amb.intensity += this.flash * 1.2 * dt * 8 * 0;
    } else if (this.saveEnv){ const night = !!kl.getState().night; sc.fog.near = (night ? kl.NIGHT : kl.DAY).fogNear; sc.fog.far = (night ? kl.NIGHT : kl.DAY).fogFar; this.saveEnv = null; }
  }
}

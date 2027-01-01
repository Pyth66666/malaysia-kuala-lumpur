// The finish of the picture on computers: corners darken (ambient occlusion), sunlight hangs in the air between the buildings
// (volumetric light, read from the sun's own shadow map), and lamps, lit windows and glints glow (bloom).
// The city is drawn into a picture exactly as it would be on the screen, tone mapping and all; everything here is laid over that.
// A material says through its alpha how much a pixel glows (below .76), or, when it does not glow, how well it mirrors when wet (.8 not at all, 1 like a
// flat road). `wetK` is that share: the define WETK of a material sets it, its shader may change it from place to place. That line has to be in place before any material compiles.
import * as THREE from 'three';
import { DAY } from './sky.js';
const C = THREE.ShaderChunk; if (!C.common.includes('wetK')) C.common += '\n#ifndef WETK\n#define WETK 0.34\n#endif\nfloat wetK = WETK;\n'; if (!C.opaque_fragment.includes('glowA')) C.opaque_fragment += `
#ifdef OPAQUE
{ const vec3 glowW = vec3(.3, .6, .1); float glowA = smoothstep(2.2, 7.0, dot(outgoingLight, glowW)) * .8;
#ifdef STANDARD
glowA = max(glowA, smoothstep(.05, .75, dot(totalEmissiveRadiance, glowW)));
#endif
gl_FragColor.a = glowA > .02 ? (1.0 - glowA) * .76 : .8 + .2 * clamp(wetK, 0.0, 1.0); }
#endif`;
// The colour of the picture, laid into the tone curve so that phones have it too: nothing is ever quite black, shadows stay warm and soft, sunlit parts lean to gold and roll off gently.
if (!C.tonemapping_pars_fragment.includes('klGrade')){ const src = C.tonemapping_pars_fragment, k = src.indexOf('vec3 ACESFilmicToneMapping'), e = src.indexOf('return saturate( color );', k); if (k > 0 && e > 0) C.tonemapping_pars_fragment = src.slice(0, k) + `vec3 klGrade(vec3 c){ c = sqrt(c); float l = dot(c, vec3(.27, .62, .11)), d = 1.0 - l; c = mix(vec3(l), c, 1.07); c += vec3(.026, .037, .046) * d * d; c *= mix(vec3(.985, 1.0, 1.015), vec3(1.04, 1.0, .945), smoothstep(.15, .75, l)); c -= max(c - .80, 0.0) * .22; c = clamp(c, 0.0, 1.0); return c * c; }\n` + src.slice(k, e) + 'return klGrade( saturate( color ) );' + src.slice(e + 'return saturate( color );'.length); }
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', DEPTH = 'uniform sampler2D tD; uniform vec2 uNF; float far(vec2 p){ float d = texture2D(tD, p).x; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }';
// how deep each corner is (r), how much sunlit air lies before each point (g), how far it is (b)
const AIR = `#include <packing>
varying vec2 vUv; ${DEPTH} uniform vec2 uRay, uPx; uniform mat4 uCam, uSun; uniform sampler2D tS; uniform vec3 uDir; uniform float uAir, uOcc, uMist, uBase;
vec3 at(vec2 p){ return vec3((p * 2.0 - 1.0) * uRay, -1.0) * far(p); }
void main(){
  vec3 P = at(vUv); float z = -P.z; vec2 c = mod(floor(gl_FragCoord.xy), 4.0); float turn = fract((c.x * 4.0 + c.y) * .4375 + c.y * .0625), ao = 1.0, air = 0.0;
  if (uOcc > 0.0 && z < 420.0){
    vec3 a = at(vUv + vec2(uPx.x, 0.0)) - P, b = P - at(vUv - vec2(uPx.x, 0.0)), d = at(vUv + vec2(0.0, uPx.y)) - P, e = P - at(vUv - vec2(0.0, uPx.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(d.z) < abs(e.z) ? d : e));
    float R = clamp(z * .07, .45, 7.0), R2 = R * R, s = 0.0; vec2 r = R / (z * uRay) * .5; r *= min(1.0, .16 / max(r.x, r.y));
    for (int i = 0; i < 9; i++){ float k = (float(i) + .5 + turn * .5) / 9.5, g = float(i) * 2.4 + turn * 6.283; vec3 v = at(vUv + vec2(cos(g), sin(g)) * k * r) - P; float vv = dot(v, v), f = max(0.0, 1.0 - vv / R2); s += f * f * max(0.0, dot(v, N) - z * .0022 - R * .02) / sqrt(vv + R2 * .002); }
    ao = pow(clamp(1.0 - s * .62, 0.0, 1.0), 1.35); ao = mix(ao, 1.0, smoothstep(200.0, 420.0, z)); }
  if (uAir > 0.0){
    vec3 w = mat3(uCam) * P, o = uCam[3].xyz; float L = length(w), reach = min(L, 170.0); w /= L; float cs = max(0.0, dot(w, uDir)), n = 0.0;
    for (int i = 0; i < 12; i++){ float t = (float(i) + turn) / 12.0, k = 2.0 * t; t *= t; vec4 q = uSun * vec4(o + w * (t * reach + .3), 1.0); vec3 h = q.xyz / q.w; float lit = any(greaterThan(abs(h.xy - .5), vec2(.5))) ? .6 : step(h.z - .0015, unpackRGBAToDepth(texture2D(tS, h.xy))); n += lit * k; }
    air = n / 12.0 * (1.0 - exp(-reach * .011)) * (.02 + 1.5 * pow(cs, 6.0)); }
  float fogA = 0.0; if (uMist > 0.0){ vec3 w = mat3(uCam) * P; float L = length(w), reach = min(L, 3500.0), y0 = max(uCam[3].y - uBase, 0.0), y1 = max(y0 + w.y / L * reach, -20.0), dy = y1 - y0, H = 26.0, part = abs(dy) < 0.5 ? exp(-y0 / H) : H * (exp(-y0 / H) - exp(-max(y1, 0.0) / H)) / dy; fogA = 1.0 - exp(-uMist * 0.0052 * reach * max(part, 0.0)); }      // mist: thick at the street, gone above the tenth floor
  gl_FragColor = vec4(ao, clamp(air, 0.0, 1.0), log2(1.0 + z) / 14.0, fogA); }`;
const SMOOTH = `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 m = texture2D(tA, vUv); vec3 s = m.rga * .001; float w = .001; for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++){ vec4 q = texture2D(tA, vUv + (vec2(x, y) - 1.5) * uPx); float k = max(0.0, 1.0 - abs(q.b - m.b) * 60.0); s += q.rga * k; w += k; } s /= w; gl_FragColor = vec4(s.xy, m.b, s.z); }`;
// beams: the bright sky around the sun, smeared away from it, so that roofs, leaves and clouds cut it into rays
const BEAM = `varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 uSunAt, uAsp; uniform float uStep, uFirst;
void main(){ vec2 d = (uSunAt - vUv) * uStep; float n = uFirst > 0.0 ? fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) : 0.5, w = 0.0, s = 0.0;
  for (int i = 0; i < 14; i++){ vec2 p = vUv + d * (float(i) + n) / 14.0; float k = 1.0 - 0.45 * float(i) / 14.0, v; if (uFirst > 0.0){ vec3 c = texture2D(tC, p).rgb; float r = length((p - uSunAt) * uAsp); v = step(0.999999, texture2D(tD, p).x) * smoothstep(0.55, 1.0, dot(c, vec3(0.3, 0.6, 0.1))) * exp(-r * r * 9.0); } else v = texture2D(tC, p).r; s += v * k; w += k; }
  gl_FragColor = vec4(vec3(s / w), 1.0); }`;
// a wet street mirrors what stands on it: from every level point the look is bounced off the ground and followed until it meets something
const MIRROR = `varying vec2 vUv; uniform sampler2D tC; ${DEPTH} uniform vec2 uRay, uPx; uniform mat4 uCam; uniform float uWet;
float wh(vec2 p){ p = mod(p, 1024.0); return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); } float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1.0, 0.0)), f.x), mix(wh(i + vec2(0.0, 1.0)), wh(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 at(vec2 p){ return vec3((p * 2.0 - 1.0) * uRay, -1.0) * far(p); }
void main(){ vec3 P = at(vUv); float z = -P.z; gl_FragColor = vec4(0.0); if (z > 260.0) return; float can = clamp(texture2D(tC, vUv).a * 5.0 - 4.0, 0.0, 1.0); if (can < .12) return;
  vec3 a = at(vUv + vec2(uPx.x, 0.0)) - P, b = P - at(vUv - vec2(uPx.x, 0.0)), d = at(vUv + vec2(0.0, uPx.y)) - P, e = P - at(vUv - vec2(0.0, uPx.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(d.z) < abs(e.z) ? d : e)), up = normalize(vec3(uCam[0].y, uCam[1].y, uCam[2].y)); if (dot(N, up) < .975) return;
  vec3 W = (uCam * vec4(P, 1.0)).xyz, V = normalize(P); float pud = smoothstep(0.52, 0.66, wn(W.xz * 0.23) * 0.65 + wn(W.xz * 0.9) * 0.35) * smoothstep(.45, .8, can), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 M = normalize(up + (vec3(wn(W.xz * 9.0), wn(W.zx * 11.0 + 3.0), n) - .5) * mix(.055, .012, pud)), R = reflect(V, M); float cs = max(0.0, dot(-V, up)), F = .04 + .96 * pow(1.0 - cs, 5.0), t = .25 + z * .004, last = 0.0; vec4 hit = vec4(0.0);
  for (int i = 0; i < 22; i++){ vec3 q = P + R * t * (1.0 + .18 * n); if (q.z > -.1) break; vec2 s = q.xy / (-q.z * uRay) * .5 + .5; if (s.x < 0.0 || s.x > 1.0 || s.y > 1.0 || s.y < 0.0) break; float g = far(s), dz = -q.z - g; if (dz > 0.0 && dz < max(.7, (t - last) * 1.6)){ vec2 m = smoothstep(vec2(0.0), vec2(.08), s) * (1.0 - smoothstep(vec2(.92), vec2(1.0), s)); hit = vec4(texture2D(tC, s).rgb, m.x * m.y); break; } last = t; t *= 1.32; }
  gl_FragColor = vec4(hit.rgb, hit.a * uWet * can * (1.0 - smoothstep(160.0, 260.0, z)) * clamp(F * mix(2.0, 2.6, pud) + mix(.10, .22, pud), 0.0, .88)); }`;
const PICK = `varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 uPx; vec3 g(vec2 o){ vec4 c = texture2D(tC, vUv + o * uPx); float land = step(texture2D(tD, vUv + o * uPx).x, .999999), fire = smoothstep(.88, 1.0, c.r) * smoothstep(.42, .75, c.r - c.b) * land; return c.rgb * clamp((c.a > .78 ? 0.0 : 1.0 - c.a / .76) + fire * .55, 0.0, 1.0); } void main(){ gl_FragColor = vec4((g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0))) * .25, 1.0); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D tC; uniform vec2 uPx; void main(){ gl_FragColor = vec4((texture2D(tC, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tC, vUv + uPx * vec2(1.0, -1.0)).rgb + texture2D(tC, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tC, vUv + uPx).rgb) * .25, 1.0); }`;
const UP = `varying vec2 vUv; uniform sampler2D tC, tB; uniform vec2 uPx; vec3 s(float x, float y){ return texture2D(tB, vUv + uPx * vec2(x, y)).rgb; } void main(){ vec3 b = (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * .125 + (s(-.7, -.7) + s(.7, -.7) + s(-.7, .7) + s(.7, .7)) * .125; gl_FragColor = vec4(texture2D(tC, vUv).rgb * .75 + b * .8, 1.0); }`;
const LAY = `varying vec2 vUv; uniform sampler2D tC, tA, tB, tR, tM; uniform vec3 uTint, uMistC; uniform float uOcc, uGlow, uBeam, uMir; ${DEPTH} uniform vec2 uPx;
void main(){ vec3 c = texture2D(tC, vUv).rgb;
  if (uMir > 0.0){ vec4 m = vec4(0.0); for (int i = 0; i < 9; i++) m += texture2D(tM, vUv + vec2(float(i % 3) - 1.0, (float(i / 3) - 1.0) * 1.6) * uPx * 1.2) * vec4(1.0); m /= 9.0; c = mix(c, m.rgb, m.a); }
  if (uOcc > 0.0){ float z = log2(1.0 + far(vUv)) / 14.0, w = .0001; vec3 a = texture2D(tA, vUv).rga * .0001; for (int i = 0; i < 4; i++){ vec4 q = texture2D(tA, vUv + (vec2(i & 1, i >> 1) - .5) * uPx); float k = max(0.0, 1.0 - abs(q.b - z) * 45.0); a += q.rga * k; w += k; } a /= w; float l = dot(c, vec3(.3, .6, .1)); c *= mix(1.0, a.r, uOcc * (1.0 - .45 * l * l)); c = mix(c, uMistC, a.b); c = 1.0 - (1.0 - c) * (1.0 - min(vec3(1.0), uTint * a.g)); }
  if (uBeam > 0.0) c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(vec3(.9), uTint * texture2D(tR, vUv).r * uBeam));
  if (uGlow > 0.0) c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(vec3(1.0), texture2D(tB, vUv).rgb * uGlow));
  vec2 q = vUv - .5; c *= 1.0 - .34 * smoothstep(.16, .62, dot(q, q));      // the corners a little darker
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.0; gl_FragColor = vec4(c, 1.0); }`;

export class Look {
  constructor(renderer, { sun }){
    this.r = renderer; this.sun = sun; this.full = true; this.rest = false; this.on = { ao: true, air: true, bloom: true, mirror: true };      // on: render/settings.js
     this.occ = .68; this.air = 1; this.glow = 1.5; this.size = new THREE.Vector2(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.fogC = new THREE.Color(); this.bgC = new THREE.Color();
    const rt = (o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, ...o }); return t; }, m = (fragmentShader, u) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])) }), v2 = () => new THREE.Vector2();
    this.main = rt({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.main.isXRRenderTarget = true; this.main.texture.internalFormat = 'RGBA8'; this.main.texture.colorSpace = THREE.SRGBColorSpace;      // drawn as if it were the screen: toned, in display colour
    this.a = rt(); this.b = rt(); this.r1 = rt(); this.r2 = rt(); this.m = rt(); this.base = 0; this.L = [rt(), rt(), rt(), rt()]; this.U = [rt(), rt(), rt()]; const c = this.main.texture, d = this.main.depthTexture;
    this.mAir = m(AIR, { tD: d, uNF: v2(), uRay: v2(), uPx: v2(), uCam: new THREE.Matrix4(), uSun: new THREE.Matrix4(), tS: null, uDir: new THREE.Vector3(), uAir: 0, uOcc: 1, uMist: 0, uBase: 0 }); this.mBeam = m(BEAM, { tC: c, tD: d, uSunAt: v2(), uAsp: v2(), uStep: 1, uFirst: 1 }); this.mMir = m(MIRROR, { tC: c, tD: d, uNF: v2(), uRay: v2(), uPx: v2(), uCam: new THREE.Matrix4(), uWet: 0 }); this.mSmooth = m(SMOOTH, { tA: this.a.texture, uPx: v2() }); this.mPick = m(PICK, { tC: c, tD: d, uPx: v2() }); this.mDown = m(DOWN, { tC: null, uPx: v2() }); this.mUp = m(UP, { tC: null, tB: null, uPx: v2() }); this.mLay = m(LAY, { tC: c, tA: this.b.texture, tB: this.U[0].texture, tD: d, uNF: v2(), uPx: v2(), uTint: new THREE.Vector3(), uMistC: new THREE.Color(), tR: this.r2.texture, tM: this.m.texture, uBeam: 0, uMir: 0, uOcc: 1, uGlow: 1 }); renderer.info.autoReset = false;
  }
  fit(){ const s = this.r.getDrawingBufferSize(this.size), w = s.x, h = s.y; if (this.main.width === w && this.main.height === h) return; this.main.setSize(w, h); const at = (t, k) => t.setSize(Math.max(1, w / k | 0), Math.max(1, h / k | 0)); at(this.a, 2); at(this.b, 2); at(this.m, 2); at(this.r1, 4); at(this.r2, 4); this.L.forEach((t, i) => at(t, 4 << i)); this.U.forEach((t, i) => at(t, 4 << i)); }
  pass(m, to){ this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  draw(s, cam){
    const r = this.r, u = this.mAir.uniforms, y = this.mLay.uniforms, sun = this.sun; r.info.reset(); { const n = this.rest ? 0 : this.aa ?? 4; if (this.main.samples !== n){ this.main.samples = n; this.main.dispose(); } } this.fit(); const f = s.fog, bg = s.background?.isColor ? s.background : null; if (f){ this.fogC.copy(f.color); f.color.convertLinearToSRGB(); } if (bg){ this.bgC.copy(bg); bg.convertLinearToSRGB(); }      // three.js takes these two for a linear picture
    r.setRenderTarget(this.main); r.render(s, cam); if (f) f.color.copy(this.fogC); if (bg) bg.copy(this.bgC); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    const on = this.on, go = this.full && !this.rest; y.uOcc.value = go ? on.ao ? this.occ : 1e-4 : 0; y.uGlow.value = go && on.bloom ? this.glow : 0; u.uOcc.value = on.ao ? 1 : 0; y.uBeam.value = y.uMir.value = 0; const day = !this.night && !this.plain, wet = this.plain ? 0 : this.wet ?? 0;
    if (this.full && !this.rest){
      const t = Math.tan(cam.fov * Math.PI / 360) / cam.zoom; u.uNF.value.set(cam.near, cam.far); u.uRay.value.set(t * cam.aspect, t); u.uPx.value.set(1 / this.a.width, 1 / this.a.height); u.uCam.value.copy(cam.matrixWorld); const map = sun.castShadow && r.shadowMap.enabled && sun.shadow.map, k = sun.intensity / 3.4; u.uAir.value = on.air && map && k > .03 ? this.air * (day ? DAY.air : 1) : 0; u.uMist.value = day ? DAY.mist : 0; u.uBase.value = this.base; if (day) y.uMistC.value.copy(DAY.fogC).convertLinearToSRGB(); if (map){ u.tS.value = map.texture; u.uSun.value.copy(sun.shadow.matrix); u.uDir.value.copy(sun.position).sub(sun.target.position).normalize(); }
      if (on.air && day && DAY.rays > .02){ const at = this.sunAt ??= new THREE.Vector3(), q = this.mBeam.uniforms; at.copy(DAY.dir).transformDirection(cam.matrixWorldInverse); if (at.z < -.05){ const sx = at.x / -at.z / u.uRay.value.x, sy = at.y / -at.z / u.uRay.value.y, off = Math.max(Math.abs(sx), Math.abs(sy)), go = 1 - Math.min(1, Math.max(0, (off - 1) / .7)); if (go > 0){ q.uSunAt.value.set(sx * .5 + .5, sy * .5 + .5); q.uAsp.value.set(cam.aspect, 1); q.tC.value = this.main.texture; q.uFirst.value = 1; q.uStep.value = .8; this.pass(this.mBeam, this.r1); q.tC.value = this.r1.texture; q.uFirst.value = 0; q.uStep.value = .06; this.pass(this.mBeam, this.r2); y.uBeam.value = DAY.rays * go * .6; } } }
      if (on.mirror && wet > .02){ const q = this.mMir.uniforms; q.uNF.value.set(cam.near, cam.far); q.uRay.value.copy(u.uRay.value); q.uPx.value.copy(u.uPx.value); q.uCam.value.copy(cam.matrixWorld); q.uWet.value = wet; this.pass(this.mMir, this.m); y.uMir.value = 1; }
      const c = sun.color, e = Math.min(1, k) * this.air; y.uTint.value.set(c.r, c.g, c.b).multiplyScalar(e); this.pass(this.mAir, this.a); this.mSmooth.uniforms.uPx.value.copy(u.uPx.value); this.pass(this.mSmooth, this.b); y.uPx.value.copy(u.uPx.value); y.uNF.value.copy(u.uNF.value);
      if (on.bloom){ this.mPick.uniforms.uPx.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.mPick, this.L[0]); for (let i = 1; i < 4; i++){ const p = this.L[i - 1]; this.mDown.uniforms.tC.value = p.texture; this.mDown.uniforms.uPx.value.set(.75 / p.width, .75 / p.height); this.pass(this.mDown, this.L[i]); }
      let low = this.L[3]; for (let i = 2; i >= 0; i--){ const v = this.mUp.uniforms; v.tC.value = this.L[i].texture; v.tB.value = low.texture; v.uPx.value.set(1 / low.width, 1 / low.height); this.pass(this.mUp, this.U[i]); low = this.U[i]; } }
    }
    this.pass(this.mLay, null); r.shadowMap.autoUpdate = auto;
  }
}

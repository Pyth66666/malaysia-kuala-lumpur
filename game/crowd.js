// Real-looking people: 8 Microsoft Rocketbox avatars (MIT, see people/LICENSE-Microsoft-Rocketbox.md), baked by tools/bake_people.mjs into one
// small file each: two levels of mesh and the bone matrices of a walk, a standing and a run loop. The vertex shader does the bones, so
// a whole street costs at most 16 draw calls. Who walks where comes from game/people.js.
import * as THREE from 'three';

const WHO = ['female_adult_06', 'male_adult_01', 'business_female_01', 'male_adult_08', 'female_adult_05', 'male_adult_12', 'female_adult_01', 'business_male_06'], NEAR = 38, FAR = 190;
const HEAD = `#include <common>
attribute vec4 bone; attribute vec4 weight; attribute vec4 pose; uniform sampler2D uPose; uniform float uFrames;
vec4 rowOf(float r, float f, float base){ float i = floor(f), k = f - i; ivec2 a = ivec2(int(r), int(base + mod(i, uFrames))), b = ivec2(int(r), int(base + mod(i + 1.0, uFrames))); return mix(texelFetch(uPose, a, 0), texelFetch(uPose, b, 0), k); }
vec4 mixRow(float r){ vec4 s = vec4(0.0); float go = pose.z * (1.0 - pose.w); if (go > 0.01) s += rowOf(r, pose.x, 0.0) * go; if (pose.w > 0.01) s += rowOf(r, pose.x, uFrames * 2.0) * pose.z * pose.w; if (pose.z < 0.99) s += rowOf(r, pose.y, uFrames) * (1.0 - pose.z); return s; }
void boneRows(out vec4 a, out vec4 b, out vec4 c){ a = b = c = vec4(0.0); for (int k = 0; k < 4; k++){ if (weight[k] < 0.01) continue; float o = bone[k] * 3.0; a += mixRow(o) * weight[k]; b += mixRow(o + 1.0) * weight[k]; c += mixRow(o + 2.0) * weight[k]; } }`;
const withBones = (mat, u) => { mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', HEAD).replace('void main() {', 'void main() {\nvec4 bA, bB, bC; boneRows(bA, bB, bC);')
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(vec3(dot(bA.xyz, objectNormal), dot(bB.xyz, objectNormal), dot(bC.xyz, objectNormal)));')
  .replace('#include <begin_vertex>', 'vec4 rest = vec4(position * 2.0, 1.0); vec3 transformed = vec3(dot(bA, rest), dot(bB, rest), dot(bC, rest));'); }; return mat; };

async function load(name, base){
  const [buf, map] = await Promise.all([fetch(base + name + '.bin').then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(base + name + '.webp')]);
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n; map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
  const tex = new THREE.DataTexture(new Uint16Array(buf, o + h.pose, h.bones * 3 * h.frames * 3 * 4), h.bones * 3, h.frames * 3, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true; const u = { uPose: { value: tex }, uFrames: { value: h.frames } };
  const mat = withBones(new THREE.MeshStandardMaterial({ map, roughness: .82, alphaTest: h.opacity ? .45 : 0, side: h.opacity ? THREE.DoubleSide : THREE.FrontSide }), u), back = withBones(new THREE.MeshStandardMaterial({ map, roughness: .85, alphaTest: h.opacity ? .45 : 0, side: THREE.DoubleSide }), u), dark = withBones(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), u);
  const level = (q, max) => { const g = new THREE.BufferGeometry(), at = (k, T, c, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(new T(buf, o + q[s], q.n * c), c, norm)); at('position', Int16Array, 4, 'p', true); at('normal', Int8Array, 4, 'nn', true); at('uv', Uint16Array, 2, 'uv', true); at('bone', Uint8Array, 4, 'si', false); at('weight', Uint8Array, 4, 'sw', true); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + q.ix, q.tri * 3), 1));
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('pose', pose); const m = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.userData.noDrape = true; m.receiveShadow = true; m.customDepthMaterial = dark; if (max > 40) m.material = back; m.pose = pose; return m; };
  return { ...h, name, step: h.info.walk.go, leap: h.info.run.go, idle: h.info.idle.D, near: level(h.near, 40), far: level(h.far, 90) };
}

export class Crowd {
  constructor(scene, base = './game/people/'){ this.scene = scene; this.base = base; this.kinds = []; this.stand = []; this.shown = 0; }
  async load(n = WHO.length){ await Promise.all(WHO.slice(0, n).map(async w => { try { const k = await load(w, this.base); k.near.castShadow = true; this.scene.add(k.near, k.far); this.kinds.push(k); } catch (e){ console.warn('people:', e.message); } })); return this; }
  // list: people of game/people.js (x, z, y, yaw, speed, wait); ground(x, z): height to stand on
  update(dt, list, cam, ground){
    const K = this.kinds; if (!K.length) return; for (const k of K){ k.near.count = 0; k.far.count = 0; } this.shown = 0; const f = this.f ??= new THREE.Vector3(), M = this.m ??= new THREE.Matrix4(); cam.getWorldDirection(f);
    for (const L of [list, this.stand]) for (let i = 0; i < L.length; i++){ const p = L[i], dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz); if (d > FAR || d > 6 && dx * f.x + dz * f.z < -4) continue;
      const k = K[p.who ??= Math.floor((p.seed * 997 + i) % 8) % 8] ?? K[i % K.length], a = p.anim ??= { x: p.seed * 32, y: p.seed * 77 % 32, w: p.wait > 0 || !p.speed ? 0 : 1, s: .95 + p.seed * .1 % .1, h: null, px: p.x, pz: p.z, r: 0 }; const v = dt ? Math.min(9, Math.hypot(p.x - a.px, p.z - a.pz) / dt) : 0; a.px = p.x; a.pz = p.z;
      a.w += ((v > .15 ? 1 : 0) - a.w) * Math.min(1, dt * 6); a.r += ((v > 2.9 ? 1 : 0) - a.r) * Math.min(1, dt * 6); a.x = (a.x + v * dt / ((k.step + (k.leap - k.step) * a.r) * a.s) * 32) % 32; a.y = (a.y + dt / k.idle * 32) % 32;
      const g = p.fix ?? ground(p.x, p.z) + (p.y || 0); a.h = a.h === null || Math.abs(g - a.h) > 2 ? g : a.h + (g - a.h) * Math.min(1, dt * 10); const m = d < NEAR && k.near.count < 40 ? k.near : k.far; if (m.count >= (m === k.near ? 40 : 90)) continue; const c = Math.cos(p.yaw) * a.s, s = Math.sin(p.yaw) * a.s;
      M.set(c, 0, s, p.x, 0, a.s, 0, a.h, -s, 0, c, p.z, 0, 0, 0, 1); m.setMatrixAt(m.count, M); m.pose.setXYZW(m.count, a.x, a.y, a.w, a.r); m.count++; this.shown++; }
    for (const k of K) for (const m of [k.near, k.far]) if ((m.visible = m.count > 0)){ m.instanceMatrix.needsUpdate = true; m.pose.needsUpdate = true; }
  }
}

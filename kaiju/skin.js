// Shared by the cat and the kaiju: loads a sculpted model (tools/sculpt.mjs) and bends it with bones. A bone is a stretch from a to b
// with an "up"; the pose says where those lie now, and the shader carries every vertex along.
import * as THREE from 'three';

const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
const frame = (out, a, b, up) => { Z.subVectors(b, a); if (Z.lengthSq() < 1e-12) Z.set(0, 0, 1); Z.normalize(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); return out.makeBasis(X, Y, Z).setPosition(a); };
export async function loadSkin(url){
  const r = await fetch(url); if (!r.ok) throw Error(url + ' ' + r.status); const buf = await r.arrayBuffer(), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, g = new THREE.BufferGeometry(), at = h.at;
  g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(buf, o + at[0], h.n * 4), 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + at[1], h.n * 4), 4, true)); g.setAttribute('bone', new THREE.BufferAttribute(new Uint8Array(buf, o + at[2], h.n * 4), 4)); g.setAttribute('weight', new THREE.BufferAttribute(new Uint8Array(buf, o + at[3], h.n * 4), 4, true)); g.setAttribute('aux', new THREE.BufferAttribute(new Uint8Array(buf, o + at[4], h.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(h.wide ? new Uint32Array(buf, o + at[5], h.tri * 3) : new Uint16Array(buf, o + at[5], h.tri * 3), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), h.span * 2);
  const N = h.bones.length, V = a => new THREE.Vector3(...a), rest = h.bones.map(b => ({ a: V(b.a), b: V(b.b), up: V(b.up) })), inv = rest.map(b => frame(new THREE.Matrix4(), b.a, b.b, b.up).invert()), mats = Array.from({ length: N }, () => new THREE.Matrix4()), id = Object.fromEntries(h.bones.map((b, i) => [b.name, i]));
  const pose = rest.map(b => ({ a: b.a.clone(), b: b.b.clone(), up: b.up.clone() })), uniforms = { uBones: { value: mats }, uSpan: { value: h.span } };
  return { geometry: g, id, rest, pose, uniforms, N, bend(){ for (let i = 0; i < N; i++) mats[i].multiplyMatrices(frame(M, pose[i].a, pose[i].b, pose[i].up), inv[i]); },
    // matrix of a bone, for things fixed to it (eyes on the head)
    carry(name, out){ return out.copy(mats[id[name]]); },
    // adds the bones to a three.js material; more(shader) may change it further. vRest: where the point is on the unbent model
    material(m, more, extra = ''){ m.customProgramCacheKey = () => 'skin' + N + extra + more; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, uniforms); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 bone; attribute vec4 weight; attribute vec4 aux; uniform mat4 uBones[${N}]; uniform float uSpan; varying vec3 vRest; varying vec3 vRestN; varying float vAux;`).replace('void main() {', 'void main() {\nmat4 bend = uBones[int(bone.x)] * weight.x + uBones[int(bone.y)] * weight.y + uBones[int(bone.z)] * weight.z + uBones[int(bone.w)] * weight.w; vRest = position * uSpan; vRestN = normal; vAux = aux.x * 4.25;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mat3(bend) * objectNormal);').replace('#include <begin_vertex>', `vec3 transformed = (bend * vec4(vRest, 1.0)).xyz;\n${extra}`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; varying vec3 vRestN; varying float vAux;'); more?.(sh); }; return m; } };
}
export const NOISE3 = `
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

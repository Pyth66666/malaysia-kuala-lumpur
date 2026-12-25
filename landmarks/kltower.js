// Menara Kuala Lumpur (KL Tower), 1996. 421 m to the antenna tip, on Bukit Nanas. Same model as the documentary film
// (../menarakl-doc/film/tower.js, a separate project), shaped after photographs: fluted shaft, golden petal bowl, four white rings,
// stepped drums, lattice mast. Here the Sky Deck at 300 m is an open terrace, because the page has a spot to stand on it.
// Position: OSM node "Menara Kuala Lumpur" (-882.5, 546.4) m from the KLCC origin. +z faces south, y = 0 is the podium floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from '../render/util.js';

export const KLTOWER = { pos: [-883.3, 546.5], obsDeck: 276, restaurant: 282, skyDeck: 300, roof: 335, tip: 421, baseR: 31 };
const HEAD0 = 252, ROOF = KLTOWER.roof, TIP = KLTOWER.tip, PK = LITE ? 5 : 8;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const T2 = Math.PI * 2;
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); const C = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([C.r, C.g, C.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const lathe = (pts, c, n = 96) => paint(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), c);
const beam = (a, b, r, c, n = 5) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return paint(g, c); };
const torus = (r, t, y, c) => { const g = new THREE.TorusGeometry(r, t, 8, 96); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return paint(g, c); };
const shaftR = y => 6.8 + 3.4 * Math.exp(-y / 70) + 2 * Math.exp(-y / 9);
const RINGS = [[272.5, 19.2], [279, 21.9], [285.5, 23.1], [292, 22.6]];
const bowlR = y => { const k = clamp((y - HEAD0) / 17); return 7.2 + 10.7 * Math.pow(k, .74); };

function shaft(){                                       // 32 flutes, cut as rounded grooves
  const NA = LITE ? 128 : 256, NY = LITE ? 30 : 60, p = [], idx = [], F = 32; for (let j = 0; j <= NY; j++){ const y = HEAD0 * Math.pow(j / NY, 1.35), R = shaftR(y); for (let i = 0; i <= NA; i++){ const a = i / NA * T2, f = Math.abs(((i / NA * F) % 1) - .5) * 2, r = R * (1 - .035 * ss(.62, 1, f)); p.push(Math.cos(a) * r, y, Math.sin(a) * r); } }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++){ const q = j * (NA + 1) + i; idx.push(q, q + NA + 1, q + 1, q + 1, q + NA + 1, q + NA + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return paint(g, '#dedcd2');
}
function petals(){                                      // raised pointed arches on the bowl, two rows
  const o = [], N = 16; for (const [y0, y1, off, w] of [[HEAD0 + .3, HEAD0 + 11, 0, 1], [HEAD0 + 5, HEAD0 + 16.6, .5, 1]]) for (let i = 0; i < N; i++) for (const s of [-1, 1]){ let prev = null; for (let k = 0; k <= PK; k++){ const u = k / PK, y = mix(y0, y1, Math.pow(u, .8)), a = (i + off + s * .5 * w * (1 - Math.pow(u, 2.2))) / N * T2, r = bowlR(y) + .12, q = [Math.cos(a) * r, y, Math.sin(a) * r]; if (prev) o.push(beam(prev, q, .17, '#8c5a34', 4)); prev = q; } }
  return o;
}
function lattice(){                                     // square truss mast, 335 to 421
  const o = [], w = y => mix(2.5, 1.15, clamp((y - ROOF) / 62)), H = [...Array(22)].map((_, i) => ROOF - 1 + i * 63 / 21), P = (y, i) => { const a = i * Math.PI / 2 + Math.PI / 4, r = w(y) * 1.414; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, col = y => (y > 356 && y < 361) || (y > 374 && y < 380) ? '#b8402e' : '#cfd2d2';
  for (let j = 0; j < H.length - 1; j++) for (let i = 0; i < 4; i++){ const c = col(H[j] + 1); o.push(beam(P(H[j], i), P(H[j + 1], i), .17, c), beam(P(H[j], i), P(H[j + 1], i + 1), .09, c, 4), beam(P(H[j + 1], i), P(H[j + 1], i + 1), .09, c, 4)); }
  for (const y of [357, 376]) { const g = new THREE.BoxGeometry(6.2 - (y - 357) * .07, 1.1, 6.2 - (y - 357) * .07); g.translate(0, y, 0); o.push(paint(g, '#b8402e')); }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++){ const a = i * Math.PI / 2, g = new THREE.BoxGeometry(1.0, 1.9, .28); g.translate(0, 382 + k * 2.3, 2.1); g.rotateY(a); o.push(paint(g, '#e6e6e0')); }
  o.push(paint(new THREE.CylinderGeometry(1.35, 1.35, 13, 20).translate(0, 404, 0), '#e4e4de'), paint(new THREE.CylinderGeometry(.62, .8, 6, 14).translate(0, 413, 0), '#b8402e'), paint(new THREE.CylinderGeometry(.22, .34, 5, 8).translate(0, 418.5, 0), '#b8402e'));
  return o;
}
export function buildKLTower(){
  const G = new THREE.Group(); G.name = 'MenaraKL'; G.position.set(KLTOWER.pos[0], 0, KLTOWER.pos[1]);
  const uNight = { value: 0 }, uHue = { value: new THREE.Color(.75, .3, .95) };          // floodlights: off by day, slowly changing colour at night
  // vL = position on the tower itself, so the lighting does not depend on where the hill puts it
  const mat = (key, o, emis = '') => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, envMapIntensity: .8, side: THREE.DoubleSide, ...o });
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uNight, uHue }); sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = transformed;');
      sh.fragmentShader = 'varying vec3 vL; uniform float uNight; uniform vec3 uHue;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + (key === 'shaft' ? 'diffuseColor.rgb *= 0.93 + 0.07 * step(0.04, fract(vL.y / 3.6)); diffuseColor.rgb *= 0.92 + 0.08 * smoothstep(0.0, 40.0, vL.y);' : '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emis); };
    m.customProgramCacheKey = () => 'klt-' + key; return m; };
  const add = (list, m, par = G) => { const q = new THREE.Mesh(mergeGeometries(list), m); q.castShadow = q.receiveShadow = true; par.add(q); return q; };
  add([shaft()], mat('shaft', { roughness: .62 }, 'totalEmissiveRadiance += diffuseColor.rgb * uNight * uHue * (0.16 + 0.55 * exp(-max(vL.y - 8.0, 0.0) / 60.0) + 0.42 * smoothstep(130.0, 246.0, vL.y));'));
  add([lathe([...Array(17)].map((_, i) => { const y = HEAD0 + i / 16 * 17; return [bowlR(y), y]; }), '#b58670'), torus(7.5, .5, HEAD0 + .2, '#8c5a34'), ...petals()], mat('bowl', { roughness: .5 }, 'totalEmissiveRadiance += diffuseColor.rgb * uNight * vec3(1.0, 0.62, 0.22) * (0.75 + 2.2 * exp(-max(vL.y - 252.0, 0.0) / 5.0));'));
  // dark recessed glazing behind the rings
  add([lathe([[17.8, 268.6], [18.4, 270], [20.6, 276], [22, 283], [22, 290], [20.6, 295], [17.4, 298.6]], '#1d2529')], mat('glass', { roughness: .16, metalness: .55, envMapIntensity: 1.2 }, 'float az = atan(vL.z, vL.x) * 24.0 / 6.2832 * 3.0; float fl = floor(vL.y / 6.5); float lt = step(0.35, fract(sin(floor(az) * 12.9 + fl * 78.2) * 437.5)); totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * uNight * lt * 0.75 * smoothstep(0.08, 0.2, fract(az)) * step(268.5, vL.y);'));
  // white ring beams with scalloped soffits and struts
  { const o = []; for (const [y, r] of RINGS){ o.push(lathe([[r - 2.2, y - .5], [r + .55, y - .75], [r + .75, y + .1], [r + .55, y + .8], [r - 2.2, y + .55]], '#e9e8df', 120)); const N = 24; for (let i = 0; i < N; i++){ const a = i / N * T2, h = Math.PI / N * .62, pt = (b, rr, yy) => [Math.cos(b) * rr, yy, Math.sin(b) * rr], P = [pt(a - h, r + .35, y - .6), pt(a + h, r + .35, y - .6), pt(a + h * .55, r - .5, y - 2.6), pt(a - h * .55, r - .5, y - 2.6)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(k => P[k]), 3)); g.computeVertexNormals(); o.push(paint(g, '#e4deb8')); } }
    for (let k = 0; k < 24; k++){ const a = (k + .5) / 24 * T2; for (let j = 0; j < 3; j++){ const [y0, r0] = RINGS[j], [y1, r1] = RINGS[j + 1]; o.push(beam([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a) * r1, y1, Math.sin(a) * r1], .14, '#55585a', 4)); } }
    add(o, mat('ring', { roughness: .55 }, 'totalEmissiveRadiance += diffuseColor.rgb * uNight * uHue * 0.62;')); }
  { const o = []; for (const [y, r] of RINGS) for (let i = 0; i < 24; i++){ const a = i / 24 * T2, g = new THREE.SphereGeometry(.2, 6, 5); g.translate(Math.cos(a) * (r + .3), y - 1.3, Math.sin(a) * (r + .3)); o.push(paint(g, '#fff')); } add(o, mat('lamp', {}, 'totalEmissiveRadiance += vec3(1.0, 0.95, 0.8) * uNight * 5.0;')); }
  // roof, sky deck, stepped drums and dishes
  { const o = [lathe([[17.4, 298.6], [22.4, 298], [22.2, 299], [16, 299.5], [12.5, 299.7], [12.5, 300], [9.4, 300], [9.4, 316], [8.8, 316.6], [7.2, 317], [6.9, 324], [6.2, 324.6], [5, 325], [4.6, 334], [4.9, 334.2], [4.9, 335], [.1, 335.2]], '#8f938e')]; for (const [y, r] of [[310, 9.6], [316, 9.6], [324, 7.1]]) o.push(torus(r, .22, y, '#d9dad4')); for (let i = 0; i < 22; i++){ const a = i * 2.39, r = i % 2 ? 9.2 : 6.9, y = i % 2 ? 312 + (i % 3) : 319 + (i % 3), g = new THREE.SphereGeometry(.95, 10, 6, 0, T2, 0, 1.15); g.rotateZ(-Math.PI / 2); g.translate(r + .4, y, 0); g.rotateY(-a); o.push(paint(g, '#e8e8e2')); }
    for (let i = 0; i < 48; i++){ const a = i / 48 * T2, x = Math.cos(a) * 12.4, z = Math.sin(a) * 12.4; o.push(beam([x, 300, z], [x, 301.3, z], .05, '#d9dad4', 4)); } o.push(torus(12.4, .06, 301.3, '#d9dad4'));
    add(o, mat('roof', { roughness: .6 }, 'totalEmissiveRadiance += diffuseColor.rgb * uNight * uHue * 0.5;')); }
  const mast = new THREE.Group(); G.add(mast); add(lattice(), mat('mast', { roughness: .5, metalness: .25 }, 'totalEmissiveRadiance += diffuseColor.rgb * uNight * vec3(0.8, 0.85, 1.0) * 0.55;'), mast);
  const bc = new THREE.Mesh(mergeGeometries([[0, TIP, 0], [3.2, 376, 3.2], [-3.2, 376, -3.2], [3.2, 357, -3.2], [-3.2, 357, 3.2]].map(p => new THREE.SphereGeometry(p[1] === TIP ? .7 : .5, 8, 6).translate(...p))), new THREE.MeshBasicMaterial({ color: 0xff3a24, toneMapped: false })); mast.add(bc);
  // podium: round base building with an arched entrance on the south side
  { const pm = mat('pod', { roughness: .7 }, 'float a2 = atan(vL.z, vL.x) * 30.0 / 3.14159; float w2 = step(1.0, vL.y) * step(vL.y, 5.6) * smoothstep(0.08, 0.14, fract(a2)); totalEmissiveRadiance += vec3(1.0, 0.7, 0.36) * uNight * 0.8 * w2 * step(29.9, length(vL.xz));');  const o = [lathe([[30, -1], [30, 5.8], [31.2, 6], [31.2, 8.6], [30.6, 9], [12, 9.8], [11, 9.8]], '#d8cdb9', 120), lathe([[30.05, .8], [30.05, 5.5]], '#46606a', 120)]; for (let i = 0; i < 40; i++){ const a = i / 40 * T2; o.push(paint(new THREE.CylinderGeometry(.36, .42, 6.2, 8).translate(Math.cos(a) * 31, 3, Math.sin(a) * 31), '#e8dfcc')); } o.push(paint(new THREE.BoxGeometry(15, 12.5, 5).translate(0, 6.1, 32), '#e2d8c4')); const sh = new THREE.Shape(); sh.moveTo(-4, 0); sh.lineTo(-4, 5.4); sh.quadraticCurveTo(-3.6, 8.2, 0, 10); sh.quadraticCurveTo(3.6, 8.2, 4, 5.4); sh.lineTo(4, 0); o.push(paint(new THREE.ShapeGeometry(sh).translate(0, 0, 34.56), '#20323c')); add(o, pm); }

  const setNight = on => { uNight.value = on ? 1 : 0; };
  const update = t => { bc.visible = (t % 1.6) < .9; if (uNight.value) uHue.value.setHSL((t * .02 + .78) % 1, .8, .62); };      // aviation lights pulse, the show changes colour
  return { group: G, setNight, update };
}

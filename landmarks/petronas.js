// Petronas Twin Towers (Menara Berkembar Petronas), 451.9 m, 88 floors, Cesar Pelli 1998.
// Positions, tier heights, star orientation and annex ("bustle") positions are measured from the
// OSM building:part outlines (ways 137396351 etc.), in metres from the KLCC origin (x east, z south).
import * as THREE from 'three';
import { curtainWall, noiseTex } from './facade.js';
import { prism, cap, ledge, circle, strut, box } from './geom.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from '../render/util.js';

const DEG = Math.PI / 180;

// From OSM: tower centres, star rotation (tip angle, atan2(z,x)), point radius of the 325 m tier.
export const PETRONAS = {
  t1: [-30.78, 22.08], t2: [50.6, -47.8],
  tipDeg: 10.5, R325: 24.4,
  // [top height, outline width in OSM]  — every tier starts at ground, so each is a setback
  tiers: [[240, 57], [295, 53], [325, 47], [355, 37], [370, 25]],
  pinnacle: [[380, 15], [390, 11], [400, 7], [410, 5]],
  spireTop: 451.9,
  bustles: { t1: [[-55.2, -13.2, 185, 11.3], [-47.7, -2.3, 175, 10.6]], t2: [[18.5, -75.9, 185, 11.3], [28.4, -66.9, 175, 10.6]] },
  bridge: { y0: 170, y1: 180 },
};

// Eight-pointed star (two squares) with circular lobes in the inner corners (16-sided "Rub el Hizb").
// Lobes reach 95 % of the point radius — measured from the OSM outline.
export function petronasPlan(R, tipDeg = PETRONAS.tipDeg, perOctant = 48){
  const h = R / Math.SQRT2, a0 = tipDeg * DEG, d = 0.56 * R, rho = 0.39 * R;
  const N = 8 * perOctant, pts = [];
  for (let j = 0; j < N; j++){
    const phi = a0 + j / N * Math.PI * 2;
    let r = 0;
    for (const sq of [0, 45]){                         // two squares
      let dl = (phi - a0 - (sq + 45) * DEG) % (Math.PI / 2);
      if (dl > Math.PI / 4) dl -= Math.PI / 2; if (dl < -Math.PI / 4) dl += Math.PI / 2;
      r = Math.max(r, h / Math.cos(dl));
    }
    for (let k = 0; k < 8; k++){                       // lobes at the 8 inner corners
      const c = a0 + (22.5 + k * 45) * DEG;
      const D = phi - c, s = d * Math.sin(D);
      if (Math.cos(D) > 0 && Math.abs(s) < rho) r = Math.max(r, d * Math.cos(D) + Math.sqrt(rho * rho - s * s));
    }
    pts.push([Math.cos(phi) * r, Math.sin(phi) * r]);
  }
  return pts;
}

function physical(tx, opts = {}){
  return new THREE.MeshPhysicalMaterial({
    map: tx.map, roughnessMap: tx.ormMap, metalnessMap: tx.ormMap, normalMap: tx.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1, metalness: 1,
    emissiveMap: tx.emissiveMap || null, emissive: tx.emissiveMap ? 0xffffff : 0x000000, emissiveIntensity: 0,
    envMapIntensity: 1.1, ...opts,
  });
}

// A ring of metal around an outline: `prof` is a list of [metres outwards, height]. Corners sharper than 35 degrees stay sharp.
function hoop(P, prof){
  const n = P.length, pos = [], nor = [], uv = [], E = P.map((p, i) => { const q = P[(i + 1) % n], x = q[1] - p[1], z = p[0] - q[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
  const V = P.map((_, i) => { const a = E[(i - 1 + n) % n], b = E[i], x = a[0] + b[0], z = a[1] + b[1], l = Math.hypot(x, z) || 1, c = Math.max(.6, l / 2); return { m: [x / l / c, z / l / c], sharp: a[0] * b[0] + a[1] * b[1] < .82, s: [x / l, z / l] }; });
  let u = 0; for (let i = 0; i < n; i++){ const j = (i + 1) % n, A = V[i], B = V[j], na = A.sharp ? E[i] : A.s, nb = B.sharp ? E[i] : B.s, L = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
    for (let k = 0; k + 1 < prof.length; k++){ const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], dy = y1 - y0, dq = o1 - o0, l = Math.hypot(dy, dq) || 1, h = dy / l, v = -dq / l, at = (p, w, o, y) => [p[0] + w.m[0] * o, y, p[1] + w.m[1] * o];
      for (const [q, m, x, y] of [[at(P[i], A, o0, y0), na, u, y0], [at(P[j], B, o1, y1), nb, u + L, y1], [at(P[j], B, o0, y0), nb, u + L, y0], [at(P[i], A, o0, y0), na, u, y0], [at(P[i], A, o1, y1), na, u, y1], [at(P[j], B, o1, y1), nb, u + L, y1]]){ pos.push(...q); nor.push(m[0] * h, v, m[1] * h); uv.push(x / 3, y / 3); } } u += L; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const FLOOR = 4.2;
// one storey, as in the photographs: a bulging steel band, green glass, and a steel sunshade tube held in front of the glass
const BAND = { near: [[[.02, -.05], [.34, .12], [.42, .55], [.3, 1.0], [.02, 1.22]], [[.05, 3.42], [.72, 3.36], [.95, 3.55], [.72, 3.74], [.05, 3.72]]], mid: [[[.02, 0], [.4, .5], [.02, 1.22]], [[.05, 3.42], [.9, 3.5], [.05, 3.74]]] };

export function buildPetronas({ lod = 'high' } = {}){
  const P = PETRONAS;
  const root = new THREE.Group(); root.name = 'PetronasTowers';
  const nightMats = [];

  // --- materials ---------------------------------------------------------------------------
  const towerTx = curtainWall({
    tileW: 6, floorH: FLOOR, floors: 2, px: lod === 'high' ? 72 : 40, mullion: 1.5, mullionW: 0.07,
    bands: [{ h: 1.2, kind: 'steel', rough: 95 }, { h: 2.2, kind: 'glass', metal: 90 }, { h: 0.35, kind: 'fin', rough: 70 }, { h: .45, kind: 'glass', metal: 90 }],
    glass: '#2f5a55', glassVar: 0.28, steel: '#c6ccd0', litChance: 0.3, seed: 21, steelGlow: 0.5,
  });
  const towerMat = physical(towerTx); nightMats.push(towerMat);
  const steelMat = new THREE.MeshPhysicalMaterial({ color: 0xcfd4d8, metalness: 1, roughness: 0.3, envMapIntensity: 1.35,
    roughnessMap: noiseTex({ size: 128, base: '#808080', vary: 0.4, specks: 3000, seed: 4 }), emissive: 0xe6ecff, emissiveIntensity: 0 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: .92, roughness: .34, envMapIntensity: 1.3, emissive: 0xdfe8ff, emissiveIntensity: 0 });
  nightMats.push(steelMat, finMat);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3336, metalness: .5, roughness: .4 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.6, roughness: 0.55 });
  const lobbyTx = curtainWall({ tileW: 6, floorH: 9, floors: 1, px: 40, mullion: 1.5, mullionW: 0.1,
    bands: [{ h: 0.6, kind: 'steel' }, { h: 7.6, kind: 'glass' }, { h: 0.8, kind: 'steel' }],
    glass: '#4a625f', litChance: 1, warm: [255, 226, 180], seed: 5 });
  const lobbyMat = physical(lobbyTx, { emissiveIntensity: 0.25 }); nightMats.push(lobbyMat);
  const bridgeTx = curtainWall({ tileW: 3, floorH: 4.6, floors: 2, px: 48, mullion: 1.0,
    bands: [{ h: 0.9, kind: 'steel' }, { h: 3.0, kind: 'glass' }, { h: 0.7, kind: 'steel' }],
    glass: '#3f5c5c', litChance: 0.9, seed: 9, steelGlow: 0.6 });
  const bridgeMat = physical(bridgeTx); nightMats.push(bridgeMat);

  const tile = { tileW: towerTx.tileW, tileH: towerTx.tileH }, SEG = LITE ? 8 : 12;
  const k = P.R325 / 47;                                   // OSM width -> star point radius
  const join = list => mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x).map(stripUV));
  // the bands of every storey, as copies of one ring: full rings close by, simple ones further off, only the textured wall beyond that
  const floors = (group, sets) => { const L = new THREE.LOD(); for (const [kind, seg, from] of LITE ? [['mid', 6, 0]] : [['near', 12, 0], ['mid', 8, 330]]){ const G = new THREE.Group(); for (const s of sets){ const Q = s.plan(seg), m = new THREE.InstancedMesh(mergeGeometries(BAND[kind].map(p => hoop(Q, p))), finMat, s.n); for (let i = 0; i < s.n; i++) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, s.y + i * FLOOR, 0)); m.computeBoundingSphere(); m.receiveShadow = false; m.name = 'Storeys'; G.add(m); } L.addLevel(G, from); } L.addLevel(new THREE.Group(), LITE ? 420 : 1100); group.add(L); };

  function tower(cx, cz, name, bustles){
    const g = new THREE.Group(); g.name = name; g.position.set(cx, 0, cz);
    const wall = [], ledges = [], steel = [], dark = [], sets = [];
    // the foot: glass between sixteen steel columns
    const R0 = P.tiers[0][1] * k;
    g.add(new THREE.Mesh(prism(petronasPlan(R0 * .93), 0, 12.6, { tileW: 6, tileH: 9 }), lobbyMat));
    let y = 3 * FLOOR, prevPlan = null;
    for (const [top, w] of P.tiers){
      const R = w * k, plan = petronasPlan(R, P.tipDeg, SEG * 2);
      wall.push(prism(plan, y, top, tile));
      if (prevPlan) ledges.push(ledge(prevPlan, plan, y));
      const f0 = Math.ceil(y / FLOOR - .01), n = Math.floor((top - f0 * FLOOR) / FLOOR + .1); sets.push({ plan: s => petronasPlan(R, P.tipDeg, s), y: f0 * FLOOR, n });
      // at each setback a deep steel crown and a rail, the bright rings seen from the street
      steel.push(hoop(petronasPlan(R, P.tipDeg, SEG), [[.05, top - 2.2], [.8, top - 1.9], [1.0, top - .9], [.8, top + .3], [.1, top + 1.1], [-.5, top + 1.1], [-.5, top - .2]]));
      // long steel tubes run up both sides of every round bay
      for (let q = 0; q < 8; q++) for (const e of [-1, 1]){ const a = (P.tipDeg + 22.5 + q * 45 + e * 12.6) * DEG, r = R * .872; steel.push(strut([Math.cos(a) * r, y === 3 * FLOOR ? 0 : y, Math.sin(a) * r], [Math.cos(a) * r, top, Math.sin(a) * r], .62, .62, LITE ? 6 : 10)); }
      prevPlan = plan; y = top;
    }
    steel.push(hoop(petronasPlan(R0, P.tipDeg, SEG), [[-1.6, 11.2], [.9, 11.2], [1.5, 12], [.9, 13], [0, 13.2]]));
    // the crown: bare steel, still the same star, drawn in and flared again at every step, up to the ringed ball and the mast
    const crown = [[370, 22], [377, 21], [377.4, 22.8], [378.6, 22.6], [378.8, 18], [386, 17], [386.4, 18.8], [387.6, 18.6], [387.8, 13.8], [393, 12.8], [393.4, 14.4], [394.4, 14.2], [394.6, 10], [398.6, 9.2], [399, 10.6], [399.8, 10.4], [400, 6.6], [403.6, 5.8], [404, 7], [404.6, 6.8], [404.8, 4], [407.2, 3]];
    ledges.push(cap(prevPlan, y, true));
    for (let i = 0; i + 1 < crown.length; i++){ const [y0, w0] = crown[i], [y1, w1] = crown[i + 1], A = petronasPlan(w0 * k, P.tipDeg, 6), B = petronasPlan(w1 * k, P.tipDeg, 6), pos = []; for (let j = 0; j < A.length; j++){ const h = (j + 1) % A.length, p = (o, yy) => [o[0], yy, o[1]]; pos.push(...p(A[j], y0), ...p(B[h], y1), ...p(A[h], y0), ...p(A[j], y0), ...p(B[j], y1), ...p(B[h], y1)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.computeVertexNormals(); steel.push(q); }
    for (const [yy, w] of [[372.4, 21.8], [374.6, 21.5], [380.8, 17.8], [382.6, 17.6], [384.4, 17.3], [389.4, 13.6], [391.2, 13.2], [396, 9.8], [397.4, 9.5]]) steel.push(hoop(petronasPlan(w * k, P.tipDeg, 6), [[0, yy], [.45, yy + .2], [0, yy + .4]]));
    steel.push(strut([0, 406, 0], [0, 409.4, 0], 1.5, 1.2, 16)); for (let i = 0; i < 14; i++){ const a = (i + .5) / 14 * Math.PI, r = Math.sin(a) * 3.1; steel.push(new THREE.TorusGeometry(Math.max(.4, r - .2), .24, 8, 30).rotateX(Math.PI / 2).translate(0, 411.8 - Math.cos(a) * 3.1, 0)); } dark.push(new THREE.SphereGeometry(2.85, 24, 16).translate(0, 411.8, 0));
    steel.push(strut([0, 414.6, 0], [0, 418, 0], 1.55, 1.25, 16), strut([0, 418, 0], [0, 450, 0], 1.2, .5, 16), new THREE.SphereGeometry(.95, 18, 12).translate(0, 450.95, 0));
    // annexes of 44 floors: round, standing on tall columns, with a wide saucer canopy over the door
    const rounds = []; for (const [bx, bz, h, r] of bustles){
      const X = bx - cx, Z = bz - cz, ring = s => circle(r, s * 8 * (LITE ? .7 : .6) | 0, X, Z), foot = 6 * FLOOR; rounds.push([X, Z, r, h]);
      wall.push(prism(circle(r, 56, X, Z), foot, h, { ...tile, smoothDeg: 40 })); ledges.push(cap(circle(r, 56, X, Z), h, true)); sets.push({ plan: ring, y: foot, n: Math.floor((h - foot) / FLOOR) });
      steel.push(hoop(circle(r, 48, X, Z), [[.05, h - 2.2], [.8, h - 1.9], [1, h - .8], [.8, h + .4], [.1, h + 1.2], [-.6, h + 1.2], [-.6, h - .2]]), hoop(circle(r, 48, X, Z), [[-2, foot - 3.2], [.5, foot - 3.2], [.8, foot - 1.4], [.4, foot + .1], [0, foot + .2]]));
      dark.push(prism(circle(r - 2.4, 40, X, Z), 0, foot - 2, { tileW: 4, tileH: 4, smoothDeg: 40 })); for (let yy = 9.2; yy < foot - 4; yy += 1.15) steel.push(hoop(circle(r - 2.3, 32, X, Z), [[0, yy], [.55, yy + .12], [0, yy + .4]]));
      for (let i = 0; i < 12; i++){ const a = (i + .5) / 12 * Math.PI * 2, c = Math.cos(a) * (r - .9) + X, d = Math.sin(a) * (r - .9) + Z; steel.push(strut([c, 0, d], [c, foot - 2.6, d], .95, .95, LITE ? 8 : 16)); }
      steel.push(hoop(circle(r * 1.62, 56, X, Z), [[-r * .72, 6.9], [-.6, 7.4], [0, 7.7], [.25, 8.05], [0, 8.4], [-.6, 8.5], [-r * .75, 8.2]]));
    }
    const shaft = new THREE.Mesh(mergeGeometries(wall), towerMat); shaft.castShadow = shaft.receiveShadow = true; g.add(shaft);
    g.add(new THREE.Mesh(join(ledges), roofMat), new THREE.Mesh(join(dark), darkMat));
    const st = new THREE.Mesh(join(steel), steelMat); st.castShadow = true; g.add(st); floors(g, sets); 
    return g;
  }
  root.add(tower(P.t1[0], P.t1[1], 'Tower1', P.bustles.t1), tower(P.t2[0], P.t2[1], 'Tower2', P.bustles.t2));

  // --- skybridge: double-deck at levels 41-42, carried by a two-hinged arch from level 29 -----
  const [ax, az] = P.t1, [bx, bz] = P.t2;
  const dx = bx - ax, dz = bz - az, D = Math.hypot(dx, dz), ux = dx / D, uz = dz / D;
  const rAt = P.tiers[0][1] * k * 0.92;                     // tower face radius at bridge level
  const span = D - 2 * rAt + 4;                             // bridge bears slightly into each tower
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, ang = Math.atan2(-uz, ux);
  const bridge = new THREE.Group(); bridge.name = 'Skybridge';
  bridge.position.set(mx, 0, mz); bridge.rotation.y = ang;
  const deckW = 5.8;
  for (const [y0, y1] of [[170.2, 174.6], [175.4, 179.8]]){
    const deck = new THREE.Mesh(box(span, y1 - y0, deckW, 4.6), bridgeMat);
    // re-map the glass texture to metres along the bridge
    deck.position.y = (y0 + y1) / 2; deck.castShadow = true; bridge.add(deck);
  }
  const chord = new THREE.Mesh(box(span + 1, 0.8, deckW + 0.6), steelMat); chord.position.y = 170; bridge.add(chord);
  const chord2 = chord.clone(); chord2.position.y = 175; bridge.add(chord2);
  const chord3 = chord.clone(); chord3.position.y = 180.2; bridge.add(chord3);
  // arch legs: from level 29 (~ 126 m) on each tower face up to the bridge mid-span
  const legs = [];
  const half = span / 2, legY0 = 126, footIn = 2.5;
  for (const side of [-1, 1]) for (const lat of [-2.2, 2.2]){
    legs.push(strut([side * (half - footIn), legY0, lat * 1.6], [side * 1.6, 168.4, lat * .7], 0.62, 0.62, 12));
  }
  // the middle joint: a steel block over the roof and short stays to the deck
  { const b = box(5, 4.2, deckW + 1.4); b.translate(0, 181, 0); legs.push(b); for (const side of [-1, 1]) for (const lat of [-2.2, 2.2]) legs.push(strut([side * 1.6, 168.4, lat * .7], [side * 9, 170, lat], .4, .4, 8)); }
  // bearing hinges & the central "ball" joint
  const hinge = new THREE.SphereGeometry(1.4, 16, 12); hinge.translate(0, 169.2, 0); legs.push(hinge);
  for (const side of [-1, 1]){ const b = new THREE.SphereGeometry(1.3, 14, 10); b.translate(side * (half - footIn), legY0, 0); legs.push(b); }
  const legMesh = new THREE.Mesh(mergeGeometries(legs.map(x => x.index ? x.toNonIndexed() : x).map(stripUV)), steelMat);
  legMesh.castShadow = true; bridge.add(legMesh);
  root.add(bridge);

  // --- night: the towers are floodlit silver-white, office windows warm ---------------------
  function setNight(on){
    towerMat.emissiveIntensity = on ? .85 : 0; finMat.emissiveIntensity = on ? .5 : 0;
    bridgeMat.emissiveIntensity = on ? 1.2 : 0;
    lobbyMat.emissiveIntensity = on ? 1.4 : 0.25;
    steelMat.emissiveIntensity = on ? 0.55 : 0;
    towerMat.envMapIntensity = on ? 0.6 : 1.35;
  }
  return { group: root, setNight, materials: nightMats };
}

function stripUV(g){
  // merged helper geometries must share attribute sets: keep position+normal+uv
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')){
    const n = g.getAttribute('position').count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  return g;
}

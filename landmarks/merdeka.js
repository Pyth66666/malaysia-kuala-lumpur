// Dataran Merdeka (Independence Square) + Bangunan Sultan Abdul Samad (bsas.js).
// Outlines, flagpole, fountain and tree positions come from OSM (see merdeka_data.js), metres from KLCC.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PADANG, SQUARE, TREES, FOUNTAIN } from './merdeka_data.js';
import { rng } from './facade.js';
import { lawnMaterial, pavingMaterial } from '../render/ground.js';
import { polyCap, strut, lathe } from './geom.js';
import { bsasSteps } from './bsas.js';
import { buildPadang } from './padang.js';

export const MERDEKA = {
  clockTower: [-1926.0, 1011.0],                 // beside the 1894 foundation-stone plaque in OSM
  flagpole: [-2031.47, 1112.95], flagpoleH: 95,
};
// facade axis (north→south along Jalan Raja), from the two front turrets in OSM
const AX = [-0.208526, 0.978017];

function cnv(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c, srgb = true, rep = true){
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// Jalur Gemilang: 14 red/white stripes, blue canton with yellow crescent and 14-point star.
function malaysiaFlag(){
  const W = 1024, H = 512, c = cnv(W, H), g = c.getContext('2d');
  for (let i = 0; i < 14; i++){ g.fillStyle = i % 2 ? '#ffffff' : '#cc0001'; g.fillRect(0, i * H / 14, W, H / 14 + 1); }
  const cw = W / 2, ch = H * 8 / 14;
  g.fillStyle = '#010066'; g.fillRect(0, 0, cw, ch);
  const cy = ch / 2, R = ch * 0.38;
  g.fillStyle = '#ffcc00'; g.beginPath(); g.arc(cw * 0.36, cy, R, 0, 7); g.fill();
  g.fillStyle = '#010066'; g.beginPath(); g.arc(cw * 0.36 + R * 0.28, cy, R * 0.86, 0, 7); g.fill();
  g.fillStyle = '#ffcc00'; g.beginPath();
  const sx = cw * 0.68, ro = R * 0.62, ri = ro * 0.45;
  for (let i = 0; i < 28; i++){ const a = i / 28 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? ri : ro; g.lineTo(sx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  g.closePath(); g.fill();
  return canvasTex(c, true, false);
}

function nonIdx(list){ return list.map(g => { g = g.index ? g.toNonIndexed() : g; if (!g.getAttribute('normal')) g.computeVertexNormals(); if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }); }
const merge = list => mergeGeometries(nonIdx(list));

export function* merdekaSteps(groundAt){
  const M = MERDEKA;
  const root = new THREE.Group(); root.name = 'DataranMerdeka';
  const bsas = yield* bsasSteps(); yield; root.add(bsas.group);

  yield;
  // ---- the padang: mown cricket field with stripes along its long axis ---------------------
  const stripeC = cnv(64, 64), sg = stripeC.getContext('2d'), R = rng(5);
  sg.fillStyle = '#4f8a3a'; sg.fillRect(0, 0, 64, 64); sg.fillStyle = '#5f9a45'; sg.fillRect(0, 0, 32, 64);
  for (let i = 0; i < 700; i++){ sg.fillStyle = R() < 0.5 ? 'rgba(30,60,20,0.25)' : 'rgba(150,190,90,0.18)'; sg.fillRect(R() * 64, R() * 64, 1, 2); }
  const grassTex = canvasTex(stripeC);
  const along = (x, z) => [(x * AX[1] - z * AX[0]) / 16, (x * AX[0] + z * AX[1]) / 16];  // stripes parallel to the facade
  const padang = new THREE.Mesh(polyCap(PADANG, 0.34, true, along), lawnMaterial());
  padang.userData.followGround = true;
  padang.receiveShadow = true; root.add(padang);
  // paved square around it
  const paveC = cnv(128, 128), pg = paveC.getContext('2d');
  pg.fillStyle = '#b9b0a3'; pg.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 32){ pg.fillStyle = `rgb(${170 + R() * 30 | 0},${162 + R() * 28 | 0},${150 + R() * 26 | 0})`; pg.fillRect(x + (y / 16 % 2) * 16 + 1, y + 1, 30, 14); }
  const pave = new THREE.Mesh(polyCap(SQUARE, 0.16, true, (x, z) => [x / 4, z / 4]), pavingMaterial(0xf0ddd0));
  pave.userData.followGround = true;
  pave.receiveShadow = true; root.add(pave);

  yield;
  // ---- 95 m flagpole with the Jalur Gemilang ------------------------------------------------
  const [fx, fz] = M.flagpole, FH = M.flagpoleH;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe9ecef, metalness: 0.7, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 });
  const pole = new THREE.Mesh(merge([strut([fx, 0, fz], [fx, FH, fz], 0.75, 0.18, 16),
    (() => { const s = new THREE.SphereGeometry(0.45, 16, 10); s.translate(fx, FH + 0.3, fz); return s; })(),
    (() => { const b = lathe([[0, 0], [5.5, 0], [5.5, 0.5], [3.5, 0.9], [3.5, 1.6], [0, 1.6]], 8); b.translate(fx, 0, fz); return b; })()]), poleMat);
  pole.castShadow = true; root.add(pole);
  const FW = 18, FHt = 9;
  const flagGeo = new THREE.PlaneGeometry(FW, FHt, 36, 12); flagGeo.translate(FW / 2, -FHt / 2, 0);
  const flagBase = flagGeo.getAttribute('position').array.slice();
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: malaysiaFlag(), side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0, emissiveMap: null }));
  flag.position.set(fx + 0.2, FH - 0.4, fz); flag.rotation.y = -0.6; flag.castShadow = true; root.add(flag);

  yield;
  // ---- Queen Victoria Fountain (1897), cast iron tiers -------------------------------------
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x323b38, metalness: 0.45, roughness: 0.5 });
  const fnt = lathe([[0, 0], [3.4, 0], [3.4, 0.7], [3.0, 0.75], [0.6, 0.9], [0.5, 2.6], [1.9, 2.9], [2.0, 3.2], [0.4, 3.3], [0.3, 4.6], [1.0, 4.8], [1.05, 5.0], [0.25, 5.1], [0.2, 6.2], [0.45, 6.5], [0.05, 7.2]], 8);
  fnt.translate(FOUNTAIN[0], 0.16, FOUNTAIN[1]);
  root.add(new THREE.Mesh(merge([fnt]), ironMat));
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.95, 8), new THREE.MeshStandardMaterial({ color: 0x4f7f95, metalness: 0.2, roughness: 0.05 }));
  water.rotation.x = -Math.PI / 2; water.rotation.z = Math.PI / 8; water.position.set(FOUNTAIN[0], 0.86, FOUNTAIN[1]); root.add(water);

  yield; const around = buildPadang(groundAt, malaysiaFlag()); root.add(around.group);
  // the 30 mapped trees are drawn by render/foliage.js with the rest of the city's trees

  function setNight(on){
    bsas.setNight(on); around.setNight(on);
    poleMat.emissiveIntensity = on ? 0.25 : 0;
  }
  function update(t){                                    // flag waving in the breeze
    const p = flagGeo.getAttribute('position');
    for (let i = 0; i < p.count; i++){
      const x = flagBase[i * 3], y = flagBase[i * 3 + 1], k = x / FW;
      p.setZ(i, Math.sin(x * 0.45 - t * 4.2 + y * 0.12) * 1.1 * k + Math.sin(x * 0.9 - t * 6.5) * 0.3 * k);
      p.setY(i, y - k * k * 0.6);
    }
    p.needsUpdate = true; flagGeo.computeVertexNormals();
  }
  return { group: root, setNight, update, excludeOsmIds: [801337963] };
}

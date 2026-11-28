// An original mid-size sports coupé, modelled in code. Origin = centre of mass, +z forward, +y up.
// The body is lofted from superellipse cross-sections; wheel wells are carved by pulling the lower
// section inward under an arch curve around each wheel, so the arches follow the tyres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAR } from './vehicle.js';

const L = CAR.dims[2], HW = CAR.dims[0] / 2;
const ZF = CAR.wheelbase * (1 - CAR.frontBias), ZR = -CAR.wheelbase * CAR.frontBias;   // axle z (from CG)
const WR = CAR.wheelR, TYRE_W = 0.27;

function cnv(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// profiles along the car (z from -L/2 to +L/2), in metres above the road
const lerpTab = (tab, z) => {
  if (z <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (z <= tab[i][0]){ const [a, va] = tab[i - 1], [b, vb] = tab[i]; const t = (z - a) / (b - a); const s = t * t * (3 - 2 * t); return va + (vb - va) * s; }
  return tab[tab.length - 1][1];
};
const zs = v => v * L / 2;
const TOP = [[zs(-1), 0.70], [zs(-0.93), 0.86], [zs(-0.6), 0.92], [zs(-0.25), 0.86], [zs(0.3), 0.80], [zs(0.62), 0.74], [zs(0.9), 0.62], [zs(1), 0.46]];
const BOT = [[zs(-1), 0.30], [zs(-0.9), 0.16], [zs(-0.6), 0.13], [zs(0.75), 0.12], [zs(0.95), 0.14], [zs(1), 0.24]];
const WID = [[zs(-1), HW * 0.86], [zs(-0.9), HW * 0.97], [zs(-0.55), HW * 1.0], [zs(0), HW * 0.96], [zs(0.55), HW * 0.99], [zs(0.9), HW * 0.93], [zs(1), HW * 0.80]];

function archTop(z){                       // top of the wheel-well opening at this z (0 = no well)
  for (const zw of [ZF, ZR]){
    const d = z - zw, R = WR + 0.09;
    if (Math.abs(d) < R) return WR + Math.sqrt(R * R - d * d);
  }
  return 0;
}

function loft(sections, nRing, closeEnds){
  const pos = [], uv = [], idx = [];
  sections.forEach((ring, k) => ring.forEach(([x, y, z], j) => { pos.push(x, y, z); uv.push(j / (nRing - 1), k / (sections.length - 1)); }));
  for (let k = 0; k < sections.length - 1; k++) for (let j = 0; j < nRing - 1; j++){
    const a = k * nRing + j, b = a + 1, c = a + nRing, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (closeEnds){
    for (const k of [0, sections.length - 1]){
      const ring = sections[k]; let cx = 0, cy = 0, cz = 0; for (const p of ring){ cx += p[0]; cy += p[1]; cz += p[2]; }
      const n = ring.length; const ci = pos.length / 3; pos.push(cx / n, cy / n, cz / n); uv.push(0.5, k ? 1 : 0);
      for (let j = 0; j < n - 1; j++){ const a = k * nRing + j; if (k) idx.push(ci, a, a + 1); else idx.push(ci, a + 1, a); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
  }
  g.computeVertexNormals();
  return g;
}

function bodyGeometry(){
  const N = 40, secs = [];
  const S = 64;
  for (let k = 0; k <= S; k++){
    const z = -L / 2 + L * k / S;
    const top = lerpTab(TOP, z), bot = lerpTab(BOT, z), hw = lerpTab(WID, z);
    const midY = (top + bot) / 2, hh = (top - bot) / 2, arch = archTop(z);
    const ring = [];
    for (let j = 0; j < N; j++){
      // go round from bottom-centre (left side first), p = 4 superellipse
      const a = -Math.PI / 2 - j / (N - 1) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a), p = 2 / 4.2;
      let x = hw * Math.sign(c) * Math.pow(Math.abs(c), p), y = midY + hh * Math.sign(s) * Math.pow(Math.abs(s), p * 1.15);
      if (arch && y < arch && Math.abs(x) > CAR.track / 2 - TYRE_W / 2 - 0.05){
        const inner = CAR.track / 2 - TYRE_W / 2 - 0.06;
        x = Math.sign(x) * inner;                      // wheel well
      }
      ring.push([x, y, z]);
    }
    secs.push(ring);
  }
  return loft(secs, N, true);
}

function cabinGeometry(){
  // greenhouse: windscreen from z=0.55·L/2 rising to the roof, fastback down to the deck
  const N = 24, secs = [], S = 28;
  const z0 = zs(-0.62), z1 = zs(0.40);
  for (let k = 0; k <= S; k++){
    const t = k / S, z = z0 + (z1 - z0) * t;
    const base = lerpTab(TOP, z) - 0.02;
    const roof = 1.20 + 0.0 * t;
    const prof = t < 0.62 ? Math.pow(Math.sin(t / 0.62 * Math.PI / 2), 0.55) : Math.pow(Math.cos((t - 0.62) / 0.38 * Math.PI / 2), 0.9);
    const h = Math.max(0.005, (roof - base) * prof);
    const hw = lerpTab(WID, z) * (0.78 - 0.06 * prof);
    const ring = [];
    for (let j = 0; j < N; j++){
      const a = Math.PI - j / (N - 1) * Math.PI, c = Math.cos(a), s = Math.sin(a), p = 2 / 3.4;
      ring.push([hw * Math.sign(c) * Math.pow(Math.abs(c), p), base + h * Math.pow(Math.abs(s), p), z]);
    }
    secs.push(ring);
  }
  return loft(secs, N, false);
}

function paintTexture(base, stripe){
  const c = cnv(512, 512), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  // twin racing stripes over the top centre (u = 0.5 is the top of the ring in bodyGeometry)
  for (const u of [0.483, 0.517]){ g.fillStyle = stripe; g.fillRect(u * 512 - 6, 0, 12, 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function wheelGeometries(){
  // tyre: lathe of a rounded rectangle section; rim: dish + 5 spokes; disc + caliper
  const prof = [];
  const r0 = WR - 0.11, r1 = WR, w = TYRE_W / 2;
  for (let i = 0; i <= 12; i++){ const a = -Math.PI / 2 + i / 12 * Math.PI; prof.push(new THREE.Vector2(r1 - 0.035 + Math.cos(a) * 0.035, Math.sin(a) * w)); }
  prof.unshift(new THREE.Vector2(r0, -w * 0.92)); prof.push(new THREE.Vector2(r0, w * 0.92));
  const tyre = new THREE.LatheGeometry(prof, 40); tyre.rotateZ(Math.PI / 2);
  const rimParts = [];
  const barrel = new THREE.CylinderGeometry(r0 - 0.005, r0 - 0.005, TYRE_W * 0.86, 36, 1, true); barrel.rotateZ(Math.PI / 2); rimParts.push(barrel);
  const lip = new THREE.TorusGeometry(r0 - 0.01, 0.012, 6, 36); lip.rotateY(Math.PI / 2); lip.translate(w * 0.86, 0, 0); rimParts.push(lip);
  for (let i = 0; i < 5; i++){
    const sp = new THREE.BoxGeometry(0.035, r0 * 0.92, 0.055); sp.translate(0, r0 * 0.46, 0); sp.rotateX(i / 5 * Math.PI * 2); sp.translate(w * 0.72, 0, 0);
    rimParts.push(sp);
    const sp2 = new THREE.BoxGeometry(0.03, r0 * 0.9, 0.03); sp2.translate(0, r0 * 0.46, 0); sp2.rotateX(i / 5 * Math.PI * 2 + 0.12); sp2.translate(w * 0.70, 0, 0);
    rimParts.push(sp2);
  }
  const hub = new THREE.CylinderGeometry(0.07, 0.08, 0.06, 16); hub.rotateZ(Math.PI / 2); hub.translate(w * 0.72, 0, 0); rimParts.push(hub);
  const rim = mergeGeometries(rimParts.map(g => g.index ? g.toNonIndexed() : g).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
  const disc = new THREE.CylinderGeometry(r0 * 0.82, r0 * 0.82, 0.03, 32); disc.rotateZ(Math.PI / 2); disc.translate(w * 0.25, 0, 0);
  const caliper = new THREE.BoxGeometry(0.07, 0.2, 0.1); caliper.translate(w * 0.38, r0 * 0.62, 0);
  return { tyre, rim, disc, caliper };
}

export function buildCarModel({ color = '#c8102e', stripe = '#f4f4f4' } = {}){
  const root = new THREE.Group(); root.name = 'PlayerCar';
  const body = new THREE.Group(); root.add(body);          // sprung mass (pitches/rolls)
  const yOff = -CAR.cg;                                     // model built from the road up -> shift to CG

  const paint = new THREE.MeshPhysicalMaterial({ map: paintTexture(color, stripe), metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.55, metalness: 0.2 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.35, metalness: 0.4 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1418, metalness: 0.2, roughness: 0.04, envMapIntensity: 1.6, clearcoat: 1, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 1, roughness: 0.12 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf4f7ff, emissive: 0xe8f0ff, emissiveIntensity: 1.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x5a0508, emissive: 0xff1a12, emissiveIntensity: 0.8 });
  const brakeLightMat = tailMat;

  const bodyMesh = new THREE.Mesh(bodyGeometry(), paint); bodyMesh.position.y = yOff; bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; body.add(bodyMesh);
  const cabin = new THREE.Mesh(cabinGeometry(), glass); cabin.position.y = yOff; cabin.castShadow = true; body.add(cabin);
  // roof panel in paint over the glass (A-pillar to C-pillar), slightly above the glass
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.03, 1.05), paint); roof.position.set(0, 1.205 + yOff, zs(-0.17)); body.add(roof);

  const parts = [];
  const add = (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y + yOff, z); m.rotation.set(rx, ry, rz); m.castShadow = true; body.add(m); parts.push(m); return m; };
  // front splitter, side skirts, rear diffuser, grille
  add(new THREE.BoxGeometry(1.86, 0.035, 0.32), carbon, 0, 0.11, L / 2 - 0.14);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.09, 1.7), carbon, s * (HW * 0.985), 0.17, zs(0.0));
  add(new THREE.BoxGeometry(1.5, 0.16, 0.36), carbon, 0, 0.2, -L / 2 + 0.2);
  for (let i = -3; i <= 3; i++) add(new THREE.BoxGeometry(0.018, 0.14, 0.32), carbon, i * 0.2, 0.18, -L / 2 + 0.2);
  add(new THREE.BoxGeometry(1.0, 0.16, 0.05), black, 0, 0.32, L / 2 - 0.02);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.36, 0.12, 0.05), black, s * 0.62, 0.27, L / 2 - 0.08);
  // headlights: angled LED blades; tail: full-width bar + brake lamps
  for (const s of [-1, 1]){
    add(new THREE.BoxGeometry(0.42, 0.05, 0.12), headMat, s * 0.6, 0.56, L / 2 - 0.22, 0, -s * 0.35, 0);
    add(new THREE.BoxGeometry(0.34, 0.025, 0.05), headMat, s * 0.58, 0.47, L / 2 - 0.14, 0, -s * 0.3, 0);
  }
  const tailBar = add(new THREE.BoxGeometry(1.6, 0.05, 0.04), tailMat, 0, 0.74, -L / 2 + 0.02);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.3, 0.1, 0.04), brakeLightMat, s * 0.7, 0.7, -L / 2 + 0.05);
  // rear wing on two swan-neck stays
  add(new THREE.BoxGeometry(1.7, 0.035, 0.34), carbon, 0, 1.08, -L / 2 + 0.34, 0.08, 0, 0);
  for (const s of [-1, 1]){ add(new THREE.BoxGeometry(0.02, 0.24, 0.38), carbon, s * 0.86, 1.06, -L / 2 + 0.34); add(new THREE.BoxGeometry(0.04, 0.2, 0.06), carbon, s * 0.42, 0.98, -L / 2 + 0.42); }
  // mirrors, exhausts
  for (const s of [-1, 1]){ add(new THREE.BoxGeometry(0.18, 0.09, 0.12), paint, s * 0.93, 0.98, zs(0.42)); add(new THREE.BoxGeometry(0.16, 0.07, 0.01), glass, s * 0.93, 0.98, zs(0.42) - 0.065); }
  for (const s of [-1, 1]){ const ex = new THREE.CylinderGeometry(0.05, 0.05, 0.14, 14); ex.rotateX(Math.PI / 2); add(ex, chrome, s * 0.36, 0.22, -L / 2 + 0.03); }

  // wheels (unsprung): positioned each frame from the strut length
  const W = wheelGeometries();
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.9, roughness: 0.28 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.9, roughness: 0.4 });
  const calMat = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.4 });
  const wheels = [];
  for (const [s, z] of [[-1, ZF], [1, ZF], [-1, ZR], [1, ZR]]){
    const steerG = new THREE.Group(); steerG.position.set(s * CAR.track / 2, 0, z); root.add(steerG);
    const spin = new THREE.Group(); steerG.add(spin);
    const side = new THREE.Group(); side.scale.x = s; spin.add(side);    // mirror so rims face out
    for (const [g, m] of [[W.tyre, tyreMat], [W.rim, rimMat], [W.disc, discMat]]){ const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; side.add(mesh); }
    const cal = new THREE.Mesh(W.caliper, calMat); cal.scale.x = s; steerG.add(cal);
    wheels.push({ steerG, spin });
  }

  // set from the physics each frame
  function sync(veh){
    root.position.copy(veh.pos); root.quaternion.copy(veh.q);
    veh.wheels.forEach((w, i) => {
      const o = wheels[i];
      o.steerG.position.y = w.local.y - Math.min(w.len, CAR.rest);   // wheel centre below the anchor
      o.steerG.rotation.y = w.steer;
      o.spin.rotation.x = w.spin;
    });
  }
  function setLights({ brake = 0, night = false }){
    tailMat.emissiveIntensity = 0.6 + brake * 2.4 + (night ? 0.6 : 0);
    headMat.emissiveIntensity = night ? 2.2 : 1.0;
  }
  return { group: root, sync, setLights, paint };
}

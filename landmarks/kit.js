// Small building kit for hand-made landmark models: coloured boxes and cylinders merged into one mesh, and sign boards.
import * as THREE from 'three';
import { canvas, lin } from '../render/util.js';

const EU = new THREE.Euler(), PV = new THREE.Vector3(), tint = new Map(), shade = c => { let v = tint.get(c); if (!v) tint.set(c, v = lin(c)); return v; };
const BOX = new THREE.BoxGeometry(1, 1, 1), cyls = new Map();      // shared shapes: a model is thousands of boxes and posts
export const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
// Collects coloured pieces into one mesh. `at(x, z, ry)` moves the working frame: local x right, y up, z to the front.
export class Kit {
  constructor(){ this.p = []; this.n = []; this.c = []; this.f = new THREE.Matrix4(); }
  at(x, z, ry = 0, y = 0){ this.f.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), ONE); return this; }
  add(geo, x, y, z, col, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1){       // sx, sy, sz stretch the shape before it is turned (boxes only: normals are not corrected)
    const e = M4.compose(PV.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), ONE).premultiply(this.f).elements, P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index?.array, n = I ? I.length : P.length / 3, [r, g, b] = shade(col), p = this.p, m = this.n, c = this.c;
    for (let i = 0; i < n; i++){
      const k = (I ? I[i] : i) * 3, a = P[k] * sx, u = P[k + 1] * sy, v = P[k + 2] * sz, h = N[k], q = N[k + 1], w = N[k + 2];
      p.push(e[0] * a + e[4] * u + e[8] * v + e[12], e[1] * a + e[5] * u + e[9] * v + e[13], e[2] * a + e[6] * u + e[10] * v + e[14]);
      m.push(e[0] * h + e[4] * q + e[8] * w, e[1] * h + e[5] * q + e[9] * w, e[2] * h + e[6] * q + e[10] * w); c.push(r, g, b);
    } return this;
  }
  box(x, y, z, w, h, d, col, ry, rx, rz){ return this.add(BOX, x, y + h / 2, z, col, ry, rx, rz, w, h, d); }        // y = underside
  cyl(x, y, z, r, h, col, r2 = r, seg = 14){ const key = r2 + '|' + r + '|' + h + '|' + seg; let g = cyls.get(key); if (!g){ if (cyls.size > 400) cyls.clear(); cyls.set(key, g = new THREE.CylinderGeometry(r2, r, h, seg)); } return this.add(g, x, y + h / 2, z, col); }
  mesh(name, o = {}){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide, ...o })); m.name = name; m.castShadow = m.receiveShadow = true; return m; }
}
export function board(text, w, h, bg, fg, x, y, z, ry, sub){
  const c = canvas(1024, Math.round(1024 * h / w)), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = c.height * (sub ? .46 : .62); g.font = `800 ${s}px system-ui`; const tw = g.measureText(text).width; if (tw > 960) s *= 960 / tw; g.font = `800 ${s}px system-ui`; g.fillText(text, 512, c.height * (sub ? .36 : .53)); if (sub){ g.font = `600 ${c.height * .24}px system-ui`; g.fillText(sub, 512, c.height * .76); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 })); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'Sign ' + text; return m;
}

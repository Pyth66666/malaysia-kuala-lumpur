// Small building kit for hand-made landmark models: coloured boxes and cylinders merged into one mesh, and sign boards.
import * as THREE from 'three';
import { canvas, lin } from '../render/util.js';

export const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
// Collects coloured pieces into one mesh. `at(x, z, ry)` moves the working frame: local x right, y up, z to the front.
export class Kit {
  constructor(){ this.p = []; this.n = []; this.c = []; this.f = new THREE.Matrix4(); }
  at(x, z, ry = 0, y = 0){ this.f.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), ONE); return this; }
  add(geo, x, y, z, col, ry = 0, rx = 0, rz = 0){
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); M4.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), ONE).premultiply(this.f); g.applyMatrix4(M4);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = lin(col); for (let i = 0; i < p.count; i++){ this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(...c); } return this;
  }
  box(x, y, z, w, h, d, col, ry, rx, rz){ return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, col, ry, rx, rz); }        // y = underside
  cyl(x, y, z, r, h, col, r2 = r, seg = 14){ return this.add(new THREE.CylinderGeometry(r2, r, h, seg), x, y + h / 2, z, col); }
  mesh(name, o = {}){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide, ...o })); m.name = name; m.castShadow = m.receiveShadow = true; return m; }
}
export function board(text, w, h, bg, fg, x, y, z, ry, sub){
  const c = canvas(1024, Math.round(1024 * h / w)), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = c.height * (sub ? .46 : .62); g.font = `800 ${s}px system-ui`; const tw = g.measureText(text).width; if (tw > 960) s *= 960 / tw; g.font = `800 ${s}px system-ui`; g.fillText(text, 512, c.height * (sub ? .36 : .53)); if (sub){ g.font = `600 ${c.height * .24}px system-ui`; g.fillText(sub, 512, c.height * .76); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0 })); m.position.set(x, y, z); m.rotation.y = ry; m.name = 'Sign ' + text; return m;
}

// Traffic models: an unbranded family saloon and a city bus. Forward is -z, wheels touch y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, canvasTex } from './util.js';

const flat = list => mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
const box = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
// frustum between two rectangles: z range and half width at the bottom and at the top
function hull(y0, z0, z1, w0, y1, z2, z3, w1){
  const v = [[-w0, y0, z0], [w0, y0, z0], [w0, y0, z1], [-w0, y0, z1], [-w1, y1, z2], [w1, y1, z2], [w1, y1, z3], [-w1, y1, z3]], p = [], uv = [];
  for (const [a, b, c, d] of [[1, 0, 4, 5], [2, 1, 5, 6], [3, 2, 6, 7], [0, 3, 7, 4], [4, 7, 6, 5]]) for (const k of [a, b, c, a, c, d]){ p.push(...v[k]); uv.push(0, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
export function saloon(){
  const s = new THREE.Shape(), F = 1.34, R = .37; s.moveTo(-2.12, .30); s.lineTo(-F - R, .24); s.absarc(-F, .30, R, Math.PI, 0, true); s.lineTo(F - R, .22); s.absarc(F, .30, R, Math.PI, 0, true); s.lineTo(2.12, .32);
  s.quadraticCurveTo(2.2, .6, 2.14, .86); s.quadraticCurveTo(2.0, .97, 1.62, .97); s.lineTo(-.72, .95); s.quadraticCurveTo(-1.6, .90, -2.02, .72); s.quadraticCurveTo(-2.2, .56, -2.12, .30);
  const side = new THREE.ExtrudeGeometry(s, { depth: 1.62, bevelEnabled: true, bevelThickness: .07, bevelSize: .05, bevelSegments: 1, curveSegments: 3 }); side.translate(0, 0, -.81); side.rotateY(-Math.PI / 2);          // shape x -> world z
  const body = flat([side, hull(1.41, -.22, 1.02, .60, 1.45, -.12, .92, .55), ...[-1, 1].map(k => box(.16, .10, .10, k * .95, 1.0, -.58))]);
  const glass = flat([hull(.94, -.92, 1.78, .76, 1.415, -.20, 1.02, .60)]), wheel = new THREE.CylinderGeometry(.31, .31, .2, 10).rotateZ(Math.PI / 2);
  const wheels = flat([[-.78, -F], [.78, -F], [-.78, F], [.78, F]].map(([x, z]) => wheel.clone().translate(x, .31, z)).concat([box(1.5, .1, .06, 0, .36, -2.17), box(.5, .12, .03, 0, .52, 2.2)]));
  return { body, glass, wheels, head: flat([-.62, .62].map(x => box(.40, .12, .07, x, .66, -2.09, .25))), tail: flat([-.64, .64].map(x => box(.34, .14, .06, x, .78, 2.17))) };
}
export function bus(){
  const c = canvas(512, 128), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#20282e'; g.fillRect(10, 22, 492, 46); g.fillStyle = '#e8e8e6'; for (let x = 58; x < 500; x += 56) g.fillRect(x, 22, 5, 46); g.fillStyle = 'rgba(160,190,210,.25)'; g.fillRect(10, 22, 492, 12); g.fillStyle = '#2b3136'; g.fillRect(70, 24, 34, 88); g.fillRect(290, 24, 34, 88); g.fillStyle = '#33383c'; g.fillRect(0, 114, 512, 14); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 84, 512, 6);
  const wheel = new THREE.CylinderGeometry(.48, .48, .3, 12).rotateZ(Math.PI / 2), G = flat([new THREE.BoxGeometry(2.5, 2.75, 11.4).translate(0, .22, 0)]), col = n => new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3); G.setAttribute('color', col(G.getAttribute('position').count));
  const W = flat([[-1.1, -3.7], [1.1, -3.7], [-1.1, 3.4], [1.1, 3.4]].map(([x, z]) => wheel.clone().translate(x, -.87, z))); W.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(W.getAttribute('position').count * 3).fill(.03), 3)); return { geo: mergeGeometries([G, W]), map: canvasTex(c) };
}

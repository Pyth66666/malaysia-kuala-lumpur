// What the visitor wants the picture to cost: four presets and every switch behind them, kept in this browser. Nothing here draws; it sets render/look.js, the sun's
// shadow map, the sharpness (render/governor.js), the reach of the city (game/chunks.js) and how full the streets are (game/city.js).
import { LITE } from './util.js';
import { FINE } from './fine.js';
import { GRADES } from './tone.js';

const KEY = 'kl3d.graphics', dpr = () => Math.min(devicePixelRatio || 1, 2), fine = () => dpr() > 1.2;
// scale: share of the screen's own points that are drawn. detail: people, signs and full trees round the visitor. view: reach of the city
export const PRESETS = LITE ? {
  low: { scale: () => Math.min(1, 1.25 / dpr()), shadow: 1024, detail: 'low', view: 1 }, medium: { scale: () => Math.min(1, 1.5 / dpr()), shadow: 1024, detail: 'medium', view: 1 },
  high: { scale: () => 1, shadow: 2048, detail: 'high', view: 1 }, ultra: { scale: () => 1, shadow: 2048, detail: 'high', view: 1.3 } } : {
  low: { scale: () => fine() ? .5 : .6, shadow: 1024, aa: 0, ao: false, air: false, bloom: false, mirror: false, detail: 'low', view: 1 },
  medium: { scale: () => fine() ? Math.max(.65, 1 / dpr()) : 1, shadow: 2048, aa: 4, ao: true, air: true, bloom: true, mirror: true, detail: 'medium', view: 1 },
  high: { scale: () => 1, shadow: 3072, aa: 4, ao: true, air: true, bloom: true, mirror: true, detail: 'high', view: .75 },
  ultra: { scale: () => 1, shadow: 4096, aa: 8, ao: true, air: true, bloom: true, mirror: true, detail: 'high', view: 1.1 } };
const OWN = { auto: true, exposure: 0, fov: 70, calm: false, grade: 'warm', adapt: true };      // not part of a preset. auto: may the governor step in. calm: no lightning flashes. grade: colour style (render/tone.js). adapt: the eye gets used to the dark
// The browser only gives a name for the graphics chip. Those inside a processor are weak; a separate card is not.
export function chip(gl){ const e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); return { name: n.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).pop().trim().replace(/\s*\(0x.*$|\s*Direct3D.*$/, '') || n, weak: /Intel(?!.*Arc)|UHD|Iris|SwiftShader|llvmpipe|Basic Render|Radeon\(TM\) (Vega|Graphics)/i.test(n), strong: /GeForce|RTX|GTX|Quadro|Radeon (RX|Pro)|Arc\(TM\) [AB]\d|Apple M\d/i.test(n) }; }

export class Graphics {
  constructor({ renderer, look, sun, governor, setFov, playing }){
    Object.assign(this, { r: renderer, look, sun, governor, setFov, playing }); this.chip = chip(renderer.getContext()); this.best = LITE ? 'low' : this.chip.strong && !playing ? 'high' : 'medium'; this.gain = 1;
    let expo = renderer.toneMappingExposure; Object.defineProperty(renderer, 'toneMappingExposure', { get: () => expo * this.gain, set: v => { expo = v; } });      // the sky sets the exposure; the visitor's wish lies over it
    let was = {}; if (!playing) try { was = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} this.want = { preset: 'auto', ...OWN, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }; for (const [k, v] of Object.entries(was)) if (this.valid(k, v)) this.want[k] = v; this.now = this.sum();
  }
  valid(k, v){ return k === 'preset' ? v === 'auto' || v in PRESETS : k === 'detail' ? ['low', 'medium', 'high'].includes(v) : k === 'grade' ? Object.hasOwn(GRADES, v) : ['auto', 'calm', 'adapt', 'ao', 'air', 'bloom', 'mirror'].includes(k) ? typeof v === 'boolean' : k === 'shadow' ? [0, 1024, 2048, 3072, 4096].includes(v) : k === 'aa' ? [0, 2, 4, 8].includes(v) : typeof v === 'number' && (k === 'scale' ? v >= .5 && v <= 1 : k === 'view' ? v >= .5 && v <= 1.5 : k === 'exposure' ? Math.abs(v) <= 1.5 : k === 'fov' && v >= 50 && v <= 85); }
  sum(){ const p = PRESETS[this.want.preset === 'auto' ? this.best : this.want.preset], o = { ...p, scale: p.scale(), ...this.want }; return o; }
  get custom(){ return Object.keys(PRESETS.medium).some(k => k in this.want); }
  set(o){
    if ('preset' in o) for (const k of Object.keys(PRESETS.medium)) delete this.want[k];      // a preset starts clean
    for (const [k, v] of Object.entries(o)) if (this.valid(k, v)) this.want[k] = v; if (!this.playing) try { localStorage.setItem(KEY, JSON.stringify(this.want)); } catch {}
    this.apply(); this.onchange?.();
  }
  reset(){ this.want = { preset: 'auto', ...OWN }; try { localStorage.removeItem(KEY); } catch {} this.apply(); this.onchange?.(); }
  mount(city){ this.city = city; this.apply(false); }
  apply(rebuild = true){
    const n = this.now = this.sum(), L = this.look, s = this.sun.shadow, was = this.last ?? {}; this.last = n; this.gain = 2 ** n.exposure; if (n.fov !== was.fov && (was.fov || n.fov !== OWN.fov)) this.setFov(n.fov);
    if (L){ L.gain = this.gain; L.grade = GRADES[n.grade]; L.adapt = n.adapt; L.on = { ao: n.ao, air: n.air, bloom: n.bloom, mirror: n.mirror }; L.full = n.ao || n.air || n.bloom || n.mirror; L.aa = Math.min(n.aa, this.r.capabilities.maxSamples); }
    FINE.dots = n.detail === 'low' ? 3 : n.detail === 'high' ? 1.2 : 1.6;
    const size = Math.min(n.shadow || 1024, this.r.capabilities.maxTextureSize); this.sun.castShadow = n.shadow > 0; if (s.mapSize.x !== size){ s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } this.r.shadowMap.needsUpdate = true;
    const G = this.governor; G.auto = n.auto; G.reach = 1; if (n.scale !== was.scale || G.ratio !== n.scale * dpr()) G.setBase(n.scale * dpr()); if (n.auto && this.want.preset === 'auto' && this.chip.weak && !('scale' in this.want) && !LITE && !was.scale) G.apply(Math.min(G.max, .76));      // a weak chip starts softer and sharpens when there is time to spare
    if (this.city && (n.detail !== was.detail || n.view !== was.view || !rebuild)) this.city.setDetail(n.detail, n.view, rebuild && n.detail !== was.detail);
  }
}

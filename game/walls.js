// Real-scale facades for the explorer's merged building walls. The old UVs stretched one 18-row window texture over every
// wall, so storeys became thin horizontal stripes. This remaps wall UVs to METRES and uses textures that tile per metre:
//  - low-rise: 4 m x 6.4 m tile (2 floors, 1 window bay) with frames, sill, spandrel panel, shutters and stains
//  - towers:   6 m x 8 m tile (2 floors, 2 bays) of glass with mullions, spandrels and a few lit offices
// Wall UV layout from index.html: u = distance along the wall / tileW, v = height / tileH; we just change the tile sizes
// and swap the textures, so geometry and colours (vertex colours carry the per-building palette) are untouched.
import * as THREE from 'three';
import { rng } from '../landmarks/facade.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const mk = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };

// px per metre
const PX = 40;
export function lowriseTextures(){
  const W = 4 * PX, H = 6.4 * PX, R = rng(5), a = cv(W, H), g = a.getContext('2d'), e = cv(W, H), ge = e.getContext('2d'), b = cv(W, H), gb = b.getContext('2d');
  g.fillStyle = '#f3efe6'; g.fillRect(0, 0, W, H); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H); gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H);
  for (let f = 0; f < 2; f++){
    const y0 = f * 3.2 * PX, wx = 0.7 * PX, ww = 2.6 * PX, wy = y0 + 0.55 * PX, wh = 1.75 * PX;
    // spandrel band (slightly darker) + slab line
    g.fillStyle = 'rgba(120,110,96,.14)'; g.fillRect(0, y0 + 2.45 * PX, W, 0.75 * PX); g.fillStyle = 'rgba(80,72,62,.35)'; g.fillRect(0, y0 + 3.15 * PX, W, 0.05 * PX);
    // window recess shadow + frame + glass
    g.fillStyle = 'rgba(60,52,44,.55)'; g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    g.fillStyle = '#d9d5cb'; g.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);
    const sky = R() < 0.5; const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, sky ? '#9fc2dc' : '#6d8aa0'); gr.addColorStop(1, sky ? '#5f7f98' : '#3c5266'); g.fillStyle = gr; g.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
    g.fillStyle = '#d9d5cb'; g.fillRect(wx + ww / 2 - 2, wy + 3, 4, wh - 6); g.fillRect(wx + 3, wy + wh * 0.38, ww - 6, 3);
    if (R() < 0.45){ g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(wx + 6, wy + 6, ww * 0.22, wh - 12); }                           // curtain
    g.fillStyle = '#b9b3a6'; g.fillRect(wx - 4, wy + wh + 1, ww + 8, 5);                                                                  // sill
    if (R() < 0.3){ g.fillStyle = '#5b7a52'; g.fillRect(wx - 12, wy - 2, 11, wh + 4); g.fillRect(wx + ww + 1, wy - 2, 11, wh + 4); }       // shutters
    // night: lit window
    if (R() < 0.38){ const gr2 = ge.createLinearGradient(0, wy, 0, wy + wh); gr2.addColorStop(0, 'rgba(120,90,50,.45)'); gr2.addColorStop(1, `rgba(${215 + R() * 30 | 0},${160 + R() * 40 | 0},${90 + R() * 40 | 0},.8)`); ge.fillStyle = gr2; ge.fillRect(wx + 3, wy + 3, ww - 6, wh - 6); }
    gb.fillStyle = '#505050'; gb.fillRect(wx - 3, wy - 3, ww + 6, wh + 6); gb.fillStyle = '#909090'; gb.fillRect(wx - 1, wy - 1, ww + 2, wh + 2); gb.fillStyle = '#808080'; gb.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
  }
  for (let i = 0; i < 1400; i++){ g.fillStyle = `rgba(${R() < 0.5 ? '70,60,50' : '255,255,250'},${0.03 + R() * 0.07})`; g.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 3); }
  for (let i = 0; i < 6; i++){ const x = R() * W, w = 6 + R() * 18; const gr = g.createLinearGradient(0, 0, 0, H * 0.45); gr.addColorStop(0, 'rgba(50,44,36,.0)'); gr.addColorStop(1, 'rgba(50,44,36,.11)'); g.fillStyle = gr; g.fillRect(x, H * 0.55, w, H * 0.45); }   // rain streaks
  return { map: mk(a), emissiveMap: mk(e, false), bumpMap: mk(b, false), tileW: 4, tileH: 6.4 };
}
export function towerTextures(){
  const W = 6 * PX, H = 8 * PX, R = rng(9), a = cv(W, H), g = a.getContext('2d'), e = cv(W, H), ge = e.getContext('2d'), b = cv(W, H), gb = b.getContext('2d');
  g.fillStyle = '#e9edf0'; g.fillRect(0, 0, W, H); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H); gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H);
  for (let f = 0; f < 2; f++){ const y0 = f * 4 * PX;
    g.fillStyle = '#8d9aa4'; g.fillRect(0, y0 + 3.0 * PX, W, 1.0 * PX);                                                                    // spandrel
    for (let bay = 0; bay < 2; bay++){ const x0 = bay * 3 * PX, gx = x0 + 0.1 * PX, gw = 2.8 * PX, gy = y0 + 0.1 * PX, gh = 2.8 * PX;
      const gr = g.createLinearGradient(gx, gy, gx + gw, gy + gh); const k = R(); gr.addColorStop(0, k < 0.5 ? '#9cc3e0' : '#7fa4c0'); gr.addColorStop(0.5, k < 0.5 ? '#5f8aa8' : '#496c86'); gr.addColorStop(1, '#2f4b62'); g.fillStyle = gr; g.fillRect(gx, gy, gw, gh);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(gx, gy + gh * 0.7); g.lineTo(gx + gw * 0.6, gy); g.lineTo(gx + gw * 0.85, gy); g.lineTo(gx, gy + gh); g.fill();   // reflection streak
      g.fillStyle = '#cfd5da'; g.fillRect(x0, y0, 0.1 * PX, 4 * PX); g.fillRect(x0 + 1.5 * PX - 1, y0, 3, 3 * PX);                              // mullions
      if (R() < 0.16){ const gr2 = ge.createLinearGradient(0, gy, 0, gy + gh); const w = 130 + R() * 60 | 0; gr2.addColorStop(0, `rgba(${w},${w * 0.8 | 0},${w * 0.5 | 0},.35)`); gr2.addColorStop(1, `rgba(${w * 1.4 | 0},${w * 1.1 | 0},${w * 0.7 | 0},.75)`); ge.fillStyle = gr2; ge.fillRect(gx + 0.15 * PX, gy + 0.9 * PX, gw - 0.3 * PX, gh - 0.9 * PX); }
      gb.fillStyle = '#707070'; gb.fillRect(x0, y0, 0.1 * PX, 4 * PX); gb.fillStyle = '#909090'; gb.fillRect(gx, gy, gw, gh); }
    g.fillStyle = '#b4bdc4'; g.fillRect(0, y0 + 3.9 * PX, W, 0.1 * PX);
  }
  return { map: mk(a), emissiveMap: mk(e, false), bumpMap: mk(b, false), tileW: 6, tileH: 8 };
}

// replace the material textures and rescale the wall UVs (they were built for 12x19.2 m and 24x57.6 m tiles)
export function applyRealScale(meshLow, meshTall, geoLow, geoTall, matLow, matTall, winMats){
  const fix = (geo, oldW, oldH, T) => { const uv = geo.getAttribute('uv'); for (let i = 0; i < uv.count; i++){ uv.setXY(i, uv.getX(i) * oldW / T.tileW, uv.getY(i) * oldH / T.tileH); } uv.needsUpdate = true; };
  const L = lowriseTextures(), T = towerTextures();
  fix(geoLow, 12, 3.2 * 6, L); fix(geoTall, 24, 3.2 * 18, T);
  for (const [m, tx, glass] of [[matLow, L, false], [matTall, T, true]]){
    m.map = tx.map; m.emissiveMap = tx.emissiveMap; m.bumpMap = tx.bumpMap; m.bumpScale = 1.2; m.map.repeat.set(1, 1); m.emissiveMap.repeat.set(1, 1);
    m.roughness = glass ? 0.2 : 0.88; m.metalness = glass ? 0.55 : 0.03; m.envMapIntensity = glass ? 0.9 : 0.25; m.color.set(0xffffff); m.needsUpdate = true;
  }
  return { L, T };
}

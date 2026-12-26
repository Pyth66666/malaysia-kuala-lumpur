// Sky dome (tropical haze + drifting cumulus), the reflections it casts, and the light levels for day and night.
import * as THREE from 'three';
import { canvas, rng, NOISE } from './util.js';

// Light levels, matched by eye to midday photos of Jalan Sultan Ismail: bright, humid, slightly warm sun, pale horizon.
export const DAY = { bg: new THREE.Color(0xc6d3dc), fogC: new THREE.Color(0xc2d0da), fogNear: 500, fogFar: 7200, sunI: 3.4, ambI: 0.12, hemiI: 0.85, expo: 0.80 };
export const NIGHT = { bg: new THREE.Color(0x141622), fogC: new THREE.Color(0x1a1b26), fogNear: 500, fogFar: 5600, sunI: 0.0, ambI: 0.22, hemiI: 0.30, expo: 1.1 };

export const SKY_FRAGMENT = `
    varying vec3 vDir;
    uniform float uNight, uDusk, uStorm, uTime, uWar, uLinear, uSick;
    uniform vec3 dayTop, dayHorizon, nightTop, nightHorizon, sunDir, moonDir;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
    ${NOISE}
    #ifdef LITE
    float fbm(vec2 p){ return kn(p) * 0.50 + kn(p * 2.3 + 7.1) * 0.30 + kn(p * 6.1 + 3.7) * 0.20; }
    #else
    float fbm(vec2 p){ return kn(p) * 0.44 + kn(p * 2.03 + 7.1) * 0.25 + kn(p * 4.1 + 3.7) * 0.15 + kn(p * 8.3 + 1.9) * 0.09 + kn(p * 17.0) * 0.07; }
    #endif
    vec3 disp(vec3 c){ return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }       // uniforms are linear; this shader writes display colour
    void main(){
      vec3 dir = normalize(vDir); float h = clamp(dir.y, 0.0, 1.0);
      vec3 dayCol = mix(disp(dayHorizon), disp(dayTop), pow(h, 0.48));
      vec3 nightCol = mix(disp(nightHorizon), disp(nightTop), pow(h, 0.42));
      vec3 duskCol = mix(vec3(1.0, 0.62, 0.34), vec3(0.34, 0.32, 0.56), pow(h, 0.45));
      duskCol = mix(duskCol, mix(vec3(1.0, 0.63, 0.27), vec3(0.55, 0.23, 0.15), pow(h, 0.6)), uWar);      // uWar: burning orange (kaiju/war.js)
      dayCol = mix(dayCol, duskCol, uDusk);
      dayCol = mix(dayCol, mix(vec3(0.60, 0.63, 0.66), vec3(0.40, 0.43, 0.47), pow(h, 0.5)), uStorm);
      float sunAmt = max(dot(dir, sunDir), 0.0);
      if (h > 0.015){                                                           // cumulus, sampled on a flat layer so they shrink toward the horizon
        vec2 cp = dir.xz / (h + 0.16) * 1.9 + vec2(uTime * 0.0035, uTime * 0.0012);
        float n = fbm(cp), cover = mix(0.50, 0.30, uStorm), c = smoothstep(cover, cover + 0.15, n) * smoothstep(0.015, 0.14, h);
        #ifdef LITE
        float lit = clamp(1.25 - (n - cover) * 1.6, 0.0, 1.0);
        #else
        float lit = clamp(0.62 + (n - fbm(cp + sunDir.xz * 0.16)) * 3.2, 0.0, 1.0);
        #endif
        vec3 cl = mix(vec3(0.70, 0.74, 0.79), vec3(1.0, 0.995, 0.98), lit); cl = mix(cl, mix(vec3(0.52, 0.40, 0.50), vec3(1.0, 0.70, 0.50), lit), uDusk); cl = mix(cl, mix(vec3(0.17, 0.09, 0.09), vec3(0.98, 0.44, 0.17), lit * lit), uWar); cl = mix(cl, cl * 0.62, uStorm);
        dayCol = mix(dayCol, cl, c * 0.92); nightCol = mix(nightCol, vec3(0.20, 0.17, 0.18), c * 0.45);      // city glow under the clouds
      }
      dayCol = mix(dayCol, mix(vec3(0.53, 0.55, 0.45), vec3(0.40, 0.42, 0.37), smoothstep(0.0, 0.7, dir.y)), uSick * mix(1.0, 0.7, smoothstep(0.05, 0.6, dir.y)));      // uSick: grey green dust
      vec3 col = mix(dayCol, nightCol, uNight);
      vec3 daySun = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.55, 0.25), uDusk) * (pow(sunAmt, 900.0) * 3.0 + pow(sunAmt, 14.0) * (0.10 + 0.5 * uDusk)) * (1.0 - uStorm);
      float moonAmt = max(dot(dir, moonDir), 0.0);
      vec3 nightMoon = vec3(0.92, 0.94, 1.0) * (smoothstep(0.99965, 0.99985, moonAmt) * 1.6 + pow(moonAmt, 90.0) * 0.16);
      col += mix(daySun, nightMoon, uNight);
      if (uNight > 0.5 && dir.y > 0.2){ vec3 cell = floor(dir * 420.0); if (hash(cell) > 0.9988) col += vec3(0.5) * hash(cell + 1.0) * smoothstep(0.2, 0.6, dir.y); }   // few stars: KL is bright
      col += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 180.0;                  // dither, so the gradient does not band
      if (uLinear > 0.0) col = pow(max(col, 0.0), vec3(2.2)) * uLinear;      // drawn into a picture that is toned later
      gl_FragColor = vec4(col, 1.0);
    }`;

// What glass and wet roads reflect: sky, clouds, and a blurred skyline with greenery below it.
export function environment(renderer, night, war){
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d'), R = rng(77);
  const sky = g.createLinearGradient(0, 0, 0, H / 2); (night ? [[0, '#05060c'], [.7, '#12131d'], [1, '#3a2c26']] : war ? [[0, '#7a4030'], [.55, '#c97a4a'], [1, '#ffc088']] : [[0, '#5f8fc4'], [.55, '#a3bfd8'], [1, '#dfe6ea']]).forEach(([k, v]) => sky.addColorStop(k, v));
  g.fillStyle = sky; g.fillRect(0, 0, W, H / 2);
  if (!night) for (let i = 0; i < 120; i++){ const x = R() * W, y = H * (.08 + R() * .36), r = 14 + R() * 46, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, war ? 'rgba(70,30,24,.6)' : 'rgba(255,255,255,.55)'); gr.addColorStop(1, war ? 'rgba(70,30,24,0)' : 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r * .6, r * 2, r * 1.2); }
  const gnd = g.createLinearGradient(0, H / 2, 0, H); (night ? [[0, '#2a221d'], [1, '#0c0b0c']] : [[0, '#8f9288'], [.3, '#76776d'], [1, '#5c5b54']]).forEach(([k, v]) => gnd.addColorStop(k, v)); g.fillStyle = gnd; g.fillRect(0, H / 2, W, H / 2);
  for (let x = 0; x < W;){ const w = 6 + R() * 26, h = R() < .18 ? 60 + R() * 70 : 8 + R() * 34, v = night ? 14 + R() * 16 : 120 + R() * 90; g.fillStyle = `rgb(${v | 0},${v * 1.01 | 0},${v * (night ? 1.1 : 1.02) | 0})`; g.fillRect(x, H / 2 - h, w, h + 4); if (night) for (let k = 0; k < h * w / 34; k++){ g.fillStyle = R() < .7 ? '#ffcf8a' : '#dfe9ff'; g.fillRect(x + R() * w, H / 2 - R() * h, 1.6, 1.6); } x += w * (.8 + R() * .8); }
  if (!night) for (let i = 0; i < 90; i++){ g.fillStyle = `rgba(${50 + R() * 30 | 0},${78 + R() * 30 | 0},${42 + R() * 16 | 0},.8)`; g.beginPath(); g.ellipse(R() * W, H / 2 + 3, 10 + R() * 22, 5 + R() * 9, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); return rt.texture;
}

// Sky dome (tropical haze + drifting cumulus), the reflections it casts, and the light levels for day and night.
import * as THREE from 'three';
import { canvas, rng, NOISE } from './util.js';
import { ANIME, ANIME_SKIES, ANIME_CLOUDS } from './anime.js';

// The skies of Kuala Lumpur. Each is one full set of light: where the sun stands and its colour (sun*), the light of the sky from above and
// the glow of the ground from below (hemi*), haze (fog*, mist = low fog lying on the ground), the dome (top, hor, cloudA shade and cloudB lit side
// of the clouds, cover: lower is cloudier), glow around the sun, air = light hanging between buildings, rays = beams past roofs and leaves,
// wind, wet, and which lamps are on (win windows, cars, street). Near the equator the sun comes up almost due east and goes down almost due west.
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), K = h => new THREE.Color(h);
export const SKIES = {
  // about half past five: 21 degrees up in the west-south-west, warm and low, so shadows are long and every wall has a lit and a blue side
  day: { dir: V(-.80, .36, .48), sunC: K(0xffc98e), sunI: 4.7, ambC: K(0xd2d8e0), ambI: .22, hemiC: K(0xccd6e8), hemiG: K(0xa58d74), hemiI: 1.0, bg: K(0xe6d3ba), fogC: K(0xdccbb4), fogNear: 160, fogFar: 5200, expo: .84, top: K(0x4f86c0), hor: K(0xfcd9a6), cloudA: K(0xa79fa6), cloudB: K(0xfff0d2), cover: .50, over: 0, glow: K(0xffdb9e), halo: .26, mist: .09, air: .9, rays: .7, wind: .22, drift: 1, wet: 0, win: 0, cars: 0, street: 0 },
  // quarter past seven: mist still lies in the low streets, the sky is pale and peach, everything in the shade is lavender
  sunrise: { dir: V(.93, .17, .36), sunC: K(0xffb482), sunI: 3.5, ambC: K(0xaab6e4), ambI: .24, hemiC: K(0xd2c8dc), hemiG: K(0xa4836c), hemiI: .86, bg: K(0xe6c8b4), fogC: K(0xdfc0b0), fogNear: 140, fogFar: 4600, expo: .92, top: K(0x5b7db6), hor: K(0xf6cda8), cloudA: K(0x9a90b0), cloudB: K(0xffd6b8), cover: .55, over: 0, glow: K(0xffb070), halo: .42, mist: .55, air: 1.6, rays: 1, wind: .12, drift: .6, wet: 0, win: .12, cars: 0, street: 0 },
  // ten past seven in the evening: the clouds burn from below, the first windows and the street lamps come on
  sunset: { dir: V(-.90, .125, .42), sunC: K(0xff9450), sunI: 3.6, ambC: K(0xa79cd8), ambI: .24, hemiC: K(0xc8a8c4), hemiG: K(0xa06f56), hemiI: .82, bg: K(0xe2a081), fogC: K(0xd99a7e), fogNear: 260, fogFar: 5600, expo: .93, top: K(0x38467f), hor: K(0xffa868), cloudA: K(0x6d4e76), cloudB: K(0xff9f70), cover: .46, over: 0, glow: K(0xff8238), halo: .50, mist: .14, air: 1.5, rays: 1, wind: .22, drift: .8, wet: 0, win: .5, cars: 1, street: 1 },
  // the four o'clock downpour: the towers fade out within a kilometre and a half, the road is a mirror
  rain: { dir: V(-.80, .36, .48), sunC: K(0xcfd8e2), sunI: .30, ambC: K(0xb6c2d0), ambI: .20, hemiC: K(0xb2bdc9), hemiG: K(0x666a6c), hemiI: 1.02, bg: K(0x9ca5ad), fogC: K(0x939ca5), fogNear: 5, fogFar: 1150, expo: .90, top: K(0x667079), hor: K(0x9ca5ad), cloudA: K(0x59616b), cloudB: K(0xa3abb3), cover: .30, over: 1, glow: K(0xffffff), halo: 0, mist: .5, air: 0, rays: 0, wind: .6, drift: 3, wet: 1, win: .35, cars: 1, street: 0 },
  // the quarter of an hour before the storm: dark clouds race over, the sun still comes in under them, trees bend
  wind: { dir: V(-.80, .36, .48), sunC: K(0xffd9a4), sunI: 3.4, ambC: K(0xa8b8d4), ambI: .14, hemiC: K(0xc4c6c8), hemiG: K(0x9a8468), hemiI: .86, bg: K(0xc0c4c4), fogC: K(0xb4bbbf), fogNear: 260, fogFar: 5000, expo: .88, top: K(0x3b5878), hor: K(0xd6d4c8), cloudA: K(0x545d6d), cloudB: K(0xf0e6d2), cover: .37, over: .12, glow: K(0xffe0a8), halo: .13, mist: .05, air: .7, rays: .6, wind: 1, drift: 7, wet: 0, win: 0, cars: 0, street: 0 },
};
if (ANIME) for (const k in ANIME_SKIES) Object.assign(SKIES[k], ANIME_SKIES[k]);
// k of the way from sky a to sky b, written into out. `only`: just these values.
export function mixSky(a, b, k, out, only){ for (const n of only ?? Object.keys(a)){ const p = a[n], q = b[n]; if (typeof p === 'number') out[n] = p + (q - p) * k; else if (p.isColor) out[n].copy(p).lerp(q, k); else { out[n].copy(p).lerp(q, k); if (out[n].lengthSq() < .02) out[n].y += .3; out[n].y = Math.max(out[n].y, .1); out[n].normalize(); } } return out; }
export const copySky = a => Object.fromEntries(Object.entries(a).map(([n, v]) => [n, typeof v === 'number' ? v : v.clone()]));
// The sky of a time of day under a weather.
export function skyFor(time, weather){ const T = SKIES[time] ?? SKIES.day, o = copySky(T); if (weather === 'rain'){ mixSky(T, SKIES.rain, time === 'day' ? 1 : .86, o); o.dir.copy(T.dir); o.wet = 1; o.over = 1; o.street = T.street; } else if (weather === 'wind'){ mixSky(T, SKIES.wind, time === 'day' ? 1 : .35, o); o.dir.copy(T.dir); for (const n of ['wind', 'drift', 'cover']) o[n] = SKIES.wind[n]; o.cars = T.cars; } return o; }
export const DAY = copySky(SKIES.day);      // the sky of the moment: skyFor() is worked into it, and everything reads it here
export const NIGHT = { bg: new THREE.Color(0x231f33), fogC: new THREE.Color(0x352b38), fogNear: 260, fogFar: 4600, sunI: 0.0, ambI: 0.40, hemiI: 0.72, expo: 1.2 };

export const SKY_FRAGMENT = `
    varying vec3 vDir;
    uniform float uNight, uDusk, uStorm, uTime, uWar, uLinear, uSick, uCover, uHalo, uFlash;
    uniform vec2 uDrift; uniform vec3 cloudA, cloudB, glowC;
    uniform vec3 dayTop, dayHorizon, nightTop, nightHorizon, sunDir, moonDir;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
    ${NOISE}
    #include <kl_out>
    #ifdef LITE
    float fbm(vec2 p){ return kn(p) * 0.50 + kn(p * 2.3 + 7.1) * 0.30 + kn(p * 6.1 + 3.7) * 0.20; }
    #else
    float fbm(vec2 p){ return kn(p) * 0.44 + kn(p * 2.03 + 7.1) * 0.25 + kn(p * 4.1 + 3.7) * 0.15 + kn(p * 8.3 + 1.9) * 0.09 + kn(p * 17.0) * 0.07; }
    #endif
    vec3 disp(vec3 c){ return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }       // uniforms are linear; this shader writes display colour
    ${ANIME ? ANIME_CLOUDS : ''}
    void main(){
      vec3 dir = normalize(vDir); float h = clamp(dir.y, 0.0, 1.0);
      vec3 dayCol = mix(disp(dayHorizon), disp(dayTop), pow(h, 0.48));
      vec3 nightCol = mix(disp(nightHorizon), disp(nightTop), pow(h, 0.42));
      vec3 duskCol = mix(vec3(1.0, 0.62, 0.34), vec3(0.34, 0.32, 0.56), pow(h, 0.45));
      duskCol = mix(duskCol, mix(vec3(1.0, 0.63, 0.27), vec3(0.55, 0.23, 0.15), pow(h, 0.6)), uWar);      // uWar: burning orange (kaiju/war.js)
      dayCol = mix(dayCol, duskCol, uDusk);
      float sunAmt = max(dot(dir, sunDir), 0.0);
      ${ANIME ? 'if (h > 0.0){ vec3 hz = disp(dayHorizon); vec4 cl = clouds(dir, h, hz); cl.rgb += vec3(.5, .55, .65) * uFlash * cl.a; dayCol = mix(dayCol, cl.rgb, cl.a); nightCol = mix(nightCol, mix(vec3(.15, .15, .30), vec3(.30, .28, .46), smoothstep(.4, 1., dot(cl.rgb, vec3(.33)))), cl.a * .7); } if (false){' : 'if (h > 0.015){'}                                                           // cumulus, sampled on a flat layer so they shrink toward the horizon
        vec2 cp = dir.xz / (h + 0.16) * 1.9 + uDrift;
        float n = fbm(cp), cover = uCover, c = smoothstep(cover, cover + 0.15, n) * smoothstep(0.015, 0.14, h);
        #ifdef LITE
        float lit = clamp(1.25 - (n - cover) * 1.6, 0.0, 1.0);
        #else
        float lit = clamp(0.62 + (n - fbm(cp + sunDir.xz * 0.16)) * 3.2, 0.0, 1.0);
        #endif
        vec3 cl = mix(disp(cloudA), disp(cloudB), lit); cl = mix(cl, disp(dayHorizon), 0.45 * pow(1.0 - h, 6.0)); cl += disp(glowC) * uHalo * pow(sunAmt, 5.0) * (1.0 - lit) * 0.7; cl += vec3(0.5, 0.55, 0.65) * uFlash * n;      // thin edges near the sun glow; lightning lights the clouds
        // cl = mix(cl, mix(vec3(0.52, 0.40, 0.50), vec3(1.0, 0.70, 0.50), lit), uDusk); cl = mix(cl, mix(vec3(0.17, 0.09, 0.09), vec3(0.98, 0.44, 0.17), lit * lit), uWar);
        dayCol = mix(dayCol, cl, c * 0.92); nightCol = mix(nightCol, vec3(0.23, 0.20, 0.25), c * 0.55);      // city glow under the clouds
      }
      dayCol = mix(dayCol, mix(vec3(0.53, 0.55, 0.45), vec3(0.40, 0.42, 0.37), smoothstep(0.0, 0.7, dir.y)), uSick * mix(1.0, 0.7, smoothstep(0.05, 0.6, dir.y)));      // uSick: grey green dust
      vec3 col = mix(dayCol, nightCol, uNight);
      vec3 daySun = mix(disp(glowC), vec3(1.0, 0.55, 0.25), uDusk) * (pow(sunAmt, 2600.0) * 3.0 + pow(sunAmt, 14.0) * max(uHalo, 0.6 * uDusk) + pow(sunAmt, 3.0) * 0.4 * uHalo) * (1.0 - uStorm);
      float moonAmt = max(dot(dir, moonDir), 0.0);
      vec3 nightMoon = vec3(0.92, 0.94, 1.0) * (smoothstep(0.99965, 0.99985, moonAmt) * 1.6 + pow(moonAmt, 90.0) * 0.16);
      col += mix(daySun, nightMoon, uNight);
      if (uNight > 0.5 && dir.y > 0.2){ vec3 cell = floor(dir * 420.0); if (hash(cell) > 0.9988) col += vec3(0.5) * hash(cell + 1.0) * smoothstep(0.2, 0.6, dir.y); }   // few stars: KL is bright
      col += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 180.0;                  // dither, so the gradient does not band
      if (uLinear > 0.0) col = pow(max(col, 0.0), vec3(2.2)) * uLinear;      // drawn into a picture that is toned later
      gl_FragColor = vec4(klOut(col), 1.0 - smoothstep(0.9985, 0.9997, sunAmt) * (1.0 - uNight) * (1.0 - uStorm) * .8);      // alpha: the sun's disc glows (render/look.js)
    }`;

// What glass and wet roads reflect: sky, clouds, and a blurred skyline with greenery below it.
export function environment(renderer, night, war, tone){      // tone: one of SKIES, for its colours
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d'), R = rng(77);
  const sky = g.createLinearGradient(0, 0, 0, H / 2); (night ? [[0, '#05060c'], [.7, '#12131d'], [1, '#3a2c26']] : war ? [[0, '#7a4030'], [.55, '#c97a4a'], [1, '#ffc088']] : tone ? [[0, tone.top.getStyle()], [.5, tone.top.clone().lerp(tone.hor, .55).getStyle()], [1, tone.hor.getStyle()]] : [[0, '#4f7fb8'], [.55, '#a9bccf'], [1, '#f2dfc4']]).forEach(([k, v]) => sky.addColorStop(k, v));
  g.fillStyle = sky; g.fillRect(0, 0, W, H / 2);
  const lit = tone ? tone.cloudB.getStyle().replace(/[^\d,]/g, '') : '255,240,218';
  if (!night) for (let i = 0; i < 120; i++){ const x = R() * W, y = H * (.08 + R() * .36), r = 14 + R() * 46, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, war ? 'rgba(70,30,24,.6)' : `rgba(${lit},.55)`); gr.addColorStop(1, war ? 'rgba(70,30,24,0)' : `rgba(${lit},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r * .6, r * 2, r * 1.2); }
  const gnd = g.createLinearGradient(0, H / 2, 0, H); (night ? [[0, '#2a221d'], [1, '#0c0b0c']] : [[0, '#8f9288'], [.3, '#76776d'], [1, '#5c5b54']]).forEach(([k, v]) => gnd.addColorStop(k, v)); g.fillStyle = gnd; g.fillRect(0, H / 2, W, H / 2);
  for (let x = 0; x < W;){ const w = 6 + R() * 26, h = R() < .18 ? 60 + R() * 70 : 8 + R() * 34, v = night ? 14 + R() * 16 : 120 + R() * 90; g.fillStyle = `rgb(${v | 0},${v * 1.01 | 0},${v * (night ? 1.1 : 1.02) | 0})`; g.fillRect(x, H / 2 - h, w, h + 4); if (night) for (let k = 0; k < h * w / 34; k++){ g.fillStyle = R() < .7 ? '#ffcf8a' : '#dfe9ff'; g.fillRect(x + R() * w, H / 2 - R() * h, 1.6, 1.6); } x += w * (.8 + R() * .8); }
  if (!night) for (let i = 0; i < 90; i++){ g.fillStyle = `rgba(${50 + R() * 30 | 0},${78 + R() * 30 | 0},${42 + R() * 16 | 0},.8)`; g.beginPath(); g.ellipse(R() * W, H / 2 + 3, 10 + R() * 22, 5 + R() * 9, 0, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(t); pm.dispose(); t.dispose(); return rt.texture;
}

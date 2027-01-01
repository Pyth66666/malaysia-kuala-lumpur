// Anime edition (what Kuala Lumpur opens in; ?style=classic gives the plain picture): the same city, drawn by hand. Nothing here runs in the classic edition. It changes the picture at its roots: light falls in
// flat bands (every lit material), shade is blue and lavender, near things get a thin line in a darker shade of their own colour (render/look.js), and the sky
// has painted towers of cloud. The banded light and the ink line follow the author's own game Hollowbell (render/toon.js there).
import * as THREE from 'three';

const ask = new URLSearchParams(location.search);
export const ANIME = !ask.has('play') && (ask.has('style') ? ask.get('style') === 'anime' : (ask.get('city') ?? 'kl') === 'kl');
const K = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), C = THREE.ShaderChunk;

if (ANIME){
  // light in bands: shade, half light, full light, and a last step for what faces the sun. The steps are soft, so edges do not crawl.
  C.common += '\nfloat klCel(float l){ return .46 * smoothstep(.015, .07, l) + .34 * smoothstep(.34, .42, l) + .16 * smoothstep(.74, .82, l); }\n';
  const bands = s => s.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = klCel(dotNL) * directLight.color;');
  C.lights_physical_pars_fragment = bands(C.lights_physical_pars_fragment); C.lights_lambert_pars_fragment = bands(C.lights_lambert_pars_fragment);
  // the edge of a shadow is a line too, only a little soft
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, 'directLight.color *= (directLight.visible && receiveShadow) ? smoothstep(.12, .62, $1) : 1.0;');
  // photographs of stone and tar become paint: the grain is smoothed and only its large shapes stay
  C.map_fragment = C.map_fragment.replace('texture2D( map, vMapUv )', 'mix(texture2D(map, vMapUv, 2.2), texture2D(map, vMapUv, .3), KL_GRAIN)'); C.common += '\n#ifndef KL_GRAIN\n#define KL_GRAIN .45\n#endif\n';
}

// the light of each hour, by name of render/sky.js
export const ANIME_SKIES = {
  day: { dir: V(-.62, .66, .46), sunC: K(0xfff0d0), sunI: 4.5, ambC: K(0xb4c4f4), ambI: .36, hemiC: K(0xa9c4ff), hemiG: K(0xb9b0b8), hemiI: 1.35, bg: K(0xbfe3fb), fogC: K(0xa9d3f2), fogNear: 260, fogFar: 6200, expo: .86, top: K(0x1f6fe0), hor: K(0xbdeaff), cloudA: K(0x86a9e0), cloudB: K(0xffffff), glow: K(0xfff2c8), halo: .18, mist: .03, air: .5, rays: .6 },
  sunrise: { sunC: K(0xffb890), sunI: 3.7, ambC: K(0xb0aaf0), ambI: .36, hemiC: K(0xc6bcf6), hemiG: K(0xb890a0), hemiI: 1.15, bg: K(0xffd0cc), fogC: K(0xf2c2cc), top: K(0x5c86dc), hor: K(0xffd2b8), cloudA: K(0xa48fd0), cloudB: K(0xffdcc8), glow: K(0xffb080), halo: .36, mist: .4, air: 1.3, rays: 1 },
  sunset: { sunC: K(0xff9a4c), sunI: 4.1, ambC: K(0x9c8cf0), ambI: .36, hemiC: K(0xb0a2ec), hemiG: K(0xa89098), hemiI: 1.5, bg: K(0xffa884), fogC: K(0xee9c92), top: K(0x3450b4), hor: K(0xffb06a), cloudA: K(0x7a58ac), cloudB: K(0xffa488), glow: K(0xff8c40), halo: .46, mist: .1, air: 1.4, rays: 1 },
  rain: { ambC: K(0xa8bce0), ambI: .28, hemiC: K(0xa4b6d6), hemiG: K(0x6c7284), hemiI: 1.15, bg: K(0x8fa4bf), fogC: K(0x869cb8), top: K(0x4c5f80), hor: K(0x97abc6), cloudA: K(0x4d5d7c), cloudB: K(0x9aaac4) },
  wind: { sunC: K(0xffe6bc), ambC: K(0xa4b8ec), ambI: .3, hemiC: K(0xa8c0f0), hemiI: 1.15, bg: K(0xb4cce4), fogC: K(0xa4c0dc), top: K(0x2c62b4), hor: K(0xc8e0f0), cloudA: K(0x6480b0), cloudB: K(0xf4f6ff) },
};

// Painted cumulus. A bank is a row of heaps: each heap is made of round puffs that start on a flat base and pile up as high as the heap allows; a puff is a
// ball with a lit and a shaded side. cz: how many puffs fit round the horizon.
export const ANIME_CLOUDS = `
    vec2 ch2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float heap(float a, float n, float s){ float x = a * n, i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(ch2(vec2(mod(i, n), s)).x, ch2(vec2(mod(i + 1.0, n), s)).x, f); }
    // x: how much cloud, y: how much light on it (0..1)
    vec2 bank(vec2 az, float cz, float base, float tall, float seed, vec2 L, float many){
      vec2 p = vec2(az.x * cz, (az.y - base) * cz / 6.2832), g = floor(p); float a = 0.0, l = 0.0, sw = 0.0;
      if (p.y < -1.2 || p.y > tall * cz / 6.2832 + 1.5) return vec2(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 c = g + vec2(x, y); if (c.y < 0.0) continue; vec2 w = vec2(mod(c.x, cz), c.y), h = ch2(w + seed * 17.0), o = c + .5 + (h - .5) * .6;
        float env = heap(w.x / cz, floor(cz / 7.0), seed) * .65 + heap(w.x / cz, floor(cz / 2.6), seed + 3.0) * .35; env = pow(max(0.0, (env - many) / (1.0 - many)), .8) * tall * cz / 6.2832; if (c.y > env) continue;
        float r = mix(1.12, .60, clamp(c.y / max(env, 1.0), 0.0, 1.0)) * (.62 + h.y * .48); vec2 d = (p - o) / r; float q = dot(d, d); if (q > 1.0) continue; float e = smoothstep(1.0, .84, q), m = (1.0 - q) * (1.0 - q) * (.4 + h.x);
        vec3 N = vec3(d, sqrt(1.0 - q)); float s = dot(N, normalize(vec3(L, .55))) * .5 + .5; s = mix(s, clamp(c.y / max(env, 1.0), 0.0, 1.0), .35);
        l += s * m; sw += m; a = max(a, e); }
      return vec2(a * smoothstep(-.05, .18, p.y), l / max(sw, .0001)); }
    vec4 clouds(vec3 dir, float h, vec3 hor){      // rgb colour, a cover
      vec2 az = vec2(atan(dir.x, -dir.z) / 6.2832 + .5, asin(clamp(dir.y, -1.0, 1.0))), L = normalize(vec2(sin(atan(sunDir.x, -sunDir.z) - (az.x - .5) * 6.2832) * .8, .25 + sunDir.y)); vec4 o = vec4(0.0); vec3 A = disp(cloudA), B = disp(cloudB);
      float wob = (kn(az * vec2(260.0, 90.0)) - .5) * .010 + (kn(az * vec2(820.0, 260.0)) - .5) * .004; az.y += wob; az.x += wob * .12;
      // thin brushed streaks high up
      vec2 hp = dir.xz / (h + .25); float st = smoothstep(.52, .80, kn(hp * vec2(1.1, 4.4) + uDrift * .6) * .6 + kn(hp * vec2(2.6, 11.0) + uDrift) * .4) * smoothstep(.16, .5, h) * .45; o = vec4(mix(B, hor, .15), st);
      float full = 1.0 - uCover;      // weather: lower uCover, more cloud
      for (int i = 0; i < 3; i++){ float k = float(i); vec2 q = az; q.x = fract(q.x + uDrift.x * (.004 + .004 * k) + k * .37); vec2 b = bank(q, i == 0 ? 133.0 : i == 1 ? 77.0 : 49.0, .035 + k * .085 + k * k * .05, .24 + k * .15, k + 2.0, L, .66 - full * .36 + k * .05 - uStorm * .2); if (b.x <= 0.0) continue;
        float lit = smoothstep(.34, .46, b.y) * .5 + smoothstep(.60, .72, b.y) * .5; vec3 c = mix(A, B, lit); c = mix(c, mix(A, hor, .5), (1.0 - smoothstep(.0, .09, az.y - .035 - k * .085 - k * k * .05)) * .55); c = mix(c, hor, .50 - .22 * k); c += disp(glowC) * uHalo * pow(max(dot(dir, sunDir), 0.0), 6.0) * (1.0 - lit) * .5; o = mix(o, vec4(c, 1.0), b.x); }
      return o; }`;

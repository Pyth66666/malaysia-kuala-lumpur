#!/usr/bin/env python3
"""Build a bare-ground height grid for the KL scene from the Copernicus GLO-30 DEM.

Copernicus GLO-30 is a *surface* model (rooftops and tree canopy included), so:
  1. sample the DEM onto a 15 m grid in scene coordinates (metres from KLCC, x east, z south)
  2. mask every OSM building footprint (from data/kl_scene.bin roofs), dilated by one cell
  3. erode remaining canopy/clutter with a local-minimum filter, then fill masked cells by
     diffusion from surrounding street-level ground, then smooth
  4. write data/kl_terrain.bin (float32, row-major [z][x], metres relative to ground at KLCC)
     + data/kl_terrain.json (grid description + absolute datum)

Usage:  python tools/make_terrain.py   (run from kl3d/)
"""
import json, math, sys
import numpy as np
import tifffile

DEM = 'data/Copernicus_DSM_COG_10_N03_00_E101_00_DEM.tif'
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cities import NAME, CITY, LAT0, LON0, data
STEP = 15.0            # grid spacing, metres
MARGIN = 600.0         # beyond the data bounds
def mpl(lat): return 111132.92 - 559.82*math.cos(2*math.radians(lat)) + 1.175*math.cos(4*math.radians(lat))
def mplon(lat): return 111412.84*math.cos(math.radians(lat)) - 93.5*math.cos(3*math.radians(lat))
MLAT, MLON = mpl(LAT0), mplon(LAT0)

if CITY.get('flat'):      # a town on a level plain: one flat sheet reaching 500 m past the map
    b, m = CITY['box'], CITY['crop'] + 250; ax, az, bx, bz = (b[1]-LON0)*MLON - m, -(b[2]-LAT0)*MLAT - m, (b[3]-LON0)*MLON + m, -(b[0]-LAT0)*MLAT + m
    S = CITY.get('grid', 20.0); ax, az = math.floor(ax / S) * S, math.floor(az / S) * S; w, d = math.ceil((bx - ax) / S) + 1, math.ceil((bz - az) / S) + 1
    H, src = np.zeros((d, w), np.float32), 'level plain (no elevation data)'
    if CITY.get('hill'):      # one real hill on the plain: the DEM above the tree tops of the plain, only where it joins the hilltop
        px, pz, foot = CITY['hill']; dem = tifffile.imread('data/Copernicus_DSM_COG_10_N02_00_E101_00_DEM.tif').astype(np.float64); n = dem.shape[0]
        X, Z = np.meshgrid(ax + np.arange(w) * S, az + np.arange(d) * S); c, r = (LON0 + X / MLON - 101) * n, (3 - (LAT0 - Z / MLAT)) * n
        c0, r0 = np.floor(c).astype(int), np.floor(r).astype(int); fc, fr = c - c0, r - r0
        s = (dem[r0, c0] * (1 - fc) + dem[r0, c0 + 1] * fc) * (1 - fr) + (dem[r0 + 1, c0] * (1 - fc) + dem[r0 + 1, c0 + 1] * fc) * fr
        p = np.pad(s, 1, mode='edge'); s = (4 * s + 2 * (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]) / 16      # one soft pass: single tall trees
        on = s > foot; hill = np.zeros_like(on); hill[int(round((pz - az) / S)), int(round((px - ax) / S))] = True
        while True:           # everything joined to the hilltop
            q = np.pad(hill, 1); g = (hill | q[:-2, 1:-1] | q[2:, 1:-1] | q[1:-1, :-2] | q[1:-1, 2:]) & on
            if g.sum() == hill.sum(): break
            hill = g
        t = np.clip((s - 25) / 90, 0, 1); H = np.where(hill, s - foot + (foot - 3) * t * t * (3 - 2 * t), 0).astype(np.float32)      # the canopy is thinner on the ridge
        at = lambda x, z: round(float(H[int(round((z - az) / S)), int(round((x - ax) / S))]), 1)
        src = 'level plain; the hill from Copernicus GLO-30 DEM (ESA)'; print('hill: highest', round(float(H.max()), 1), 'top', at(px, pz), 'rest place', at(-8407, -3203), 'lighthouse', at(-9377, -2446), 'covers', round(hill.sum() * S * S / 1e4), 'ha')
    H.tofile(data('_terrain.bin'))
    json.dump({'binary': NAME + '_terrain.bin', 'minX': ax, 'minZ': az, 'step': S, 'nx': w, 'nz': d, 'flat': True, 'mesh': S, 'source': src}, open(data('_terrain.json'), 'w'), indent=1)
    print('flat terrain', w, 'x', d); sys.exit()

# ---- DEM ------------------------------------------------------------------------------------
with tifffile.TiffFile(DEM) as tf:
    page = tf.pages[0]
    dem = page.asarray().astype(np.float64)
    tie = page.tags['ModelTiepointTag'].value          # (i, j, k, X, Y, Z)
    scale = page.tags['ModelPixelScaleTag'].value      # (sx, sy, sz)
    geokeys = page.tags.get('GeoKeyDirectoryTag')
    keys = list(geokeys.value) if geokeys else []
    pixel_is_point = False
    for i in range(4, len(keys), 4):
        if keys[i] == 1025: pixel_is_point = keys[i + 3] == 2   # GTRasterTypeGeoKey
H, W = dem.shape
lon_origin, lat_origin, sx, sy = tie[3], tie[4], scale[0], scale[1]
off = 0.0 if pixel_is_point else 0.5                  # value sits at the pixel centre
print(f'DEM {W}x{H}, origin lon {lon_origin} lat {lat_origin}, px {sx:.8f}°, pixel_is_point={pixel_is_point}')

def sample(lat, lon):
    """bilinear sample of the DEM at arrays of lat/lon"""
    c = (lon - lon_origin) / sx - off
    r = (lat_origin - lat) / sy - off
    c0 = np.clip(np.floor(c).astype(int), 0, W - 2); r0 = np.clip(np.floor(r).astype(int), 0, H - 2)
    fc = np.clip(c - c0, 0, 1); fr = np.clip(r - r0, 0, 1)
    a = dem[r0, c0]; b = dem[r0, c0 + 1]; cc = dem[r0 + 1, c0]; d = dem[r0 + 1, c0 + 1]
    return (a * (1 - fc) + b * fc) * (1 - fr) + (cc * (1 - fc) + d * fc) * fr

# ---- scene bounds + building footprints -----------------------------------------------------
meta = json.load(open(data('_scene_meta.json')))
raw = open('data/' + meta.get('binary', 'kl_scene.bin'), 'rb').read()
def arr(key):
    info = meta['arrays'][key]
    return np.frombuffer(raw, dtype=np.float32, count=info['byteLength'] // 4, offset=info['byteOffset'])
B = arr('buildings').reshape(-1, 3, 3)                 # [tri][vertex][xyz]
allx = np.concatenate([B[:, :, 0].ravel(), arr('roads')[0::3]]); allz = np.concatenate([B[:, :, 2].ravel(), arr('roads')[2::3]])
minX, maxX = float(allx.min()) - MARGIN, float(allx.max()) + MARGIN
minZ, maxZ = float(allz.min()) - MARGIN, float(allz.max()) + MARGIN
nx = int(math.ceil((maxX - minX) / STEP)) + 1; nz = int(math.ceil((maxZ - minZ) / STEP)) + 1
print(f'grid {nx}x{nz} @ {STEP} m, x {minX:.0f}..{maxX:.0f}, z {minZ:.0f}..{maxZ:.0f}')

gx = minX + np.arange(nx) * STEP; gz = minZ + np.arange(nz) * STEP
X, Z = np.meshgrid(gx, gz)
lat = LAT0 - Z / MLAT; lon = LON0 + X / MLON
dsm = sample(lat, lon)

# roofs: triangles whose 3 vertices share one height > 2 m
ys = B[:, :, 1]
roof = (np.abs(ys[:, 0] - ys[:, 1]) < 1e-3) & (np.abs(ys[:, 1] - ys[:, 2]) < 1e-3) & (ys[:, 0] > 2)
R = B[roof]
mask = np.zeros((nz, nx), bool)
# mark cells at vertices and at triangle centroids, then scan-fill each triangle's bbox
ci = lambda x: np.clip(np.round((x - minX) / STEP).astype(int), 0, nx - 1)
cj = lambda z: np.clip(np.round((z - minZ) / STEP).astype(int), 0, nz - 1)
for v in range(3): mask[cj(R[:, v, 2]), ci(R[:, v, 0])] = True
mask[cj(R[:, :, 2].mean(1)), ci(R[:, :, 0].mean(1))] = True
for tri in R:
    xs, zs = tri[:, 0], tri[:, 2]
    i0, i1 = ci(xs.min()), ci(xs.max()); j0, j1 = cj(zs.min()), cj(zs.max())
    if i1 - i0 < 1 and j1 - j0 < 1: continue
    px, pz = np.meshgrid(gx[i0:i1 + 1], gz[j0:j1 + 1])
    (ax, az), (bx, bz), (cx, cz) = (xs[0], zs[0]), (xs[1], zs[1]), (xs[2], zs[2])
    d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz)
    d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz)
    d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az)
    inside = ~(((d1 < 0) | (d2 < 0) | (d3 < 0)) & ((d1 > 0) | (d2 > 0) | (d3 > 0)))
    mask[j0:j1 + 1, i0:i1 + 1] |= inside
# dilate by one cell (walls, podiums, the DEM's 30 m footprint blur)
m = mask.copy()
m[1:, :] |= mask[:-1, :]; m[:-1, :] |= mask[1:, :]; m[:, 1:] |= mask[:, :-1]; m[:, :-1] |= mask[:, 1:]
mask = m
print(f'building mask covers {mask.mean() * 100:.1f}% of the grid')

def window(a, r, fn):
    p = np.pad(a, r, mode='edge')
    v = np.lib.stride_tricks.sliding_window_view(p, (2 * r + 1, 2 * r + 1))
    return fn(v, axis=(2, 3))

# ---- bare ground ----------------------------------------------------------------------------
g = dsm.copy()
g[mask] = np.nan
# local minimum over ±15 m (1 cell) trims tree crowns (wider windows shave hilltops) and street furniture between buildings
filled = np.where(np.isnan(g), np.inf, g)
gmin = window(filled, int(sys.argv[1]) if len(sys.argv) > 1 else 1, np.min)
g = np.where(np.isnan(g), np.nan, np.minimum(g, gmin + 0.0))
g[np.isinf(g)] = np.nan
# fill masked cells by diffusion from known ground
known = ~np.isnan(g)
if not known.any(): sys.exit('no open ground found')
fillv = np.where(known, g, np.nanmean(g))
for it in range(600):
    p = np.pad(fillv, 1, mode='edge')
    avg = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4
    fillv = np.where(known, g, avg)
# gentle smoothing (~30 m) so streets don't show DEM pixel steps
k = np.array([1, 4, 6, 4, 1], float); k /= k.sum()
sm = fillv
for axis in (0, 1):
    p = np.pad(sm, [(2, 2) if a == axis else (0, 0) for a in (0, 1)], mode='edge')
    sm = sum(k[i] * np.take(p, range(i, i + sm.shape[axis]), axis=axis) for i in range(5))
ground = sm

# ---- grade the ground along the streets ------------------------------------------------------
# What the masks miss (towers bigger than their footprint in a 30 m DEM, tree rows, viaducts) shows up as humps in the
# streets. Real streets are graded, so near them the ground becomes a plane fitted to the surroundings, with points that
# stick out above it counted less and less. Slopes and hills wider than the window stay; away from streets nothing changes.
def grade(ground, roads, sigma=48.0, rounds=7, soft=1.1):
    r = int(3 * sigma / STEP); t = np.arange(-r, r + 1) * STEP; G = np.exp(-t * t / (2 * sigma * sigma)); kern = [G, G * t, G * t * t]
    def conv(a, k, axis):                       # sum of a(x + t) k(t)
        p = np.pad(a, [(r, r) if i == axis else (0, 0) for i in (0, 1)], mode='edge'); out = np.zeros_like(a)
        for i, v in enumerate(k): out += v * np.take(p, range(i, i + a.shape[axis]), axis=axis)
        return out
    def fit(w):                                 # weighted plane through the window, value in the middle
        def mom(a):
            x = [conv(a, k, 1) for k in kern]; return [conv(x[i], kern[j], 0) for i, j in ((0, 0), (1, 0), (0, 1), (2, 0), (1, 1), (0, 2))]
        s, sx, sz, sxx, sxz, szz = mom(w); wh = w * ground; h0 = [conv(wh, k, 1) for k in kern[:2]]; b, bx, bz = conv(h0[0], kern[0], 0), conv(h0[1], kern[0], 0), conv(h0[0], kern[1], 0)
        e = 1e-3 * s * sigma * sigma; sxx, szz = sxx + e, szz + e; A = sxx * szz - sxz * sxz; B = sxz * sz - sx * szz; C = sx * sxz - sxx * sz
        return (A * b + B * bx + C * bz) / (s * A + sx * B + sz * C)
    w = np.ones_like(ground); f = fit(w)
    for _ in range(rounds):
        d = ground - f; w = np.where(d > 0, 1 / (1 + (d / soft) ** 2), 1 / (1 + (d / (4 * soft)) ** 2)); f = fit(w)
    near = np.zeros(ground.shape, bool)
    for q in roads:
        q = np.array(q).reshape(-1, 2)
        for a, b in zip(q, q[1:]):
            n = int(np.hypot(*(b - a)) // 7) + 1; p = a + (b - a) * np.linspace(0, 1, n + 1)[:, None]; near[cj(p[:, 1]), ci(p[:, 0])] = True
    m = near.astype(float); reach = near.copy()                                     # full strength within two cells of a street, fading over the next four
    for ring in range(6):
        p = np.pad(reach, 1); reach = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]; v = 1.0 if ring < 2 else 1 - (ring - 1) / 5; m = np.where(reach & (m == 0), v, m)
    for x, z, r in CITY.get('hills', []): m = m * np.clip((np.hypot(X - x, Z - z) - r) / 90, 0, 1)      # real steep hills keep their shape
    return ground * (1 - m) + f * m
NOT_GRADED = {'footway', 'path', 'pedestrian', 'cycleway', 'track', 'bridleway'}
if os.path.exists(data('_roads.json')):
    ground = grade(ground, [w['p'] for w in json.load(open(data('_roads.json'), encoding='utf8'))['ways'] if not w.get('t') and w['h'] not in NOT_GRADED])

# level building platforms: the DEM sees tree tops and roofs, but these landmarks stand on graded sites
for (px, pz, ang, x0, x1, z0, z1, *lift) in CITY.get('pads', []):      # box in a frame turned by ang around px, pz
    c, sn = math.cos(ang), math.sin(ang); U = (X - px) * c + (Z - pz) * sn; V = -(X - px) * sn + (Z - pz) * c
    out_d = np.hypot(np.maximum(np.maximum(x0 - U, U - x1), 0), np.maximum(np.maximum(z0 - V, V - z1), 0))
    lvl = float(np.median(ground[out_d == 0])) + (lift[0] if lift else 0); t = np.clip((out_d - 12) / 45, 0, 1); t = t * t * (3 - 2 * t)
    print(f'  platform at {px:.0f},{pz:.0f}: {lvl:.1f} m ASL'); ground = lvl * (1 - t) + ground * t

def at(x, z):
    i = (x - minX) / STEP; j = (z - minZ) / STEP
    i0, j0 = int(i), int(j); fi, fj = i - i0, j - j0
    return float((ground[j0, i0] * (1 - fi) + ground[j0, i0 + 1] * fi) * (1 - fj) + (ground[j0 + 1, i0] * (1 - fi) + ground[j0 + 1, i0 + 1] * fi) * fj)
def raw_at(x, z):
    return float(sample(np.array([LAT0 - z / MLAT]), np.array([LON0 + x / MLON]))[0])

datum = at(0, 0)   # ground at the KLCC origin = scene y 0
checks = {
    'KLCC (origin)': (0, 0), 'KL Tower base (Bukit Nanas)': (-883, 546), 'Dataran Merdeka padang': (-2000, 1000),
    'Masjid Jamek (river confluence)': (-1780, 989), 'Merdeka 118': (-1219, 1780), 'Bukit Bintang': (-80, 1249),
    'KL Sentral': (-2812, 2592), 'Jalan Ampang (Bukit Nanas foot)': (-700, 420),
}
print(f'datum (ground at KLCC) = {datum:.1f} m above sea level')
for name, (x, z) in checks.items():
    print(f'  {name:36s} ground {at(x, z):6.1f} m ASL   (raw surface {raw_at(x, z):6.1f})   scene y {at(x, z) - datum:+6.1f}')

out = (ground - datum).astype(np.float32)
out.tofile(data('_terrain.bin'))
json.dump({'binary': 'kl_terrain.bin', 'minX': minX, 'minZ': minZ, 'step': STEP, 'nx': nx, 'nz': nz,
           'datumASL': round(datum, 2), 'source': 'Copernicus GLO-30 DEM (ESA), buildings masked, canopy suppressed'},
          open(data('_terrain.json'), 'w'), indent=1)
print('wrote data/kl_terrain.bin', out.nbytes // 1024, 'KB; min', round(float(out.min()), 1), 'max', round(float(out.max()), 1))

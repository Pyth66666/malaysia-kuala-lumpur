#!/usr/bin/env python3
"""Roads with real vertical structure: bridges, stacked flyovers, ramps and tunnels.

For every OSM highway in the scene bbox this writes the centre line with a height per point
(metres above local ground), so the page can draw elevated decks on piers at the right level:

  * a bridge (or a way with layer >= 1) that crosses a lower road or railway sits at
    layer x 6.5 m (one deck = ~5 m clearance + ~1.5 m structure); a small bridge that crosses
    nothing (a river or a drain) stays near street level
  * heights spread from every deck along the connected road network with a 5.5 % grade,
    so approach ramps rise and fall like the real ones and a layer-2 link that joins a layer-1
    deck climbs between them
  * tunnels (tunnel=yes / layer < 0) are marked so they are not drawn on the surface

Usage (from kl3d/):  python tools/make_roads3d.py   -> data/kl_roads.json
"""
import json, math, heapq, os, sys
import osmium as o

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '.'))
from cities import CITY, LAT0, LON0, NAME, data
BBOX = CITY['box']
PBF = sys.argv[1] if len(sys.argv) > 1 else data('.osm.pbf')
DECK = 6.5        # metres per layer
GRADE = 0.055     # ramp gradient
def mpl(lat): return 111132.92 - 559.82*math.cos(2*math.radians(lat)) + 1.175*math.cos(4*math.radians(lat))
def mplon(lat): return 111412.84*math.cos(math.radians(lat)) - 93.5*math.cos(3*math.radians(lat))
MLAT, MLON = mpl(LAT0), mplon(LAT0)
def xz(lat, lon): return ((lon - LON0) * MLON, -(lat - LAT0) * MLAT)
def inb(lat, lon): return BBOX[0] <= lat <= BBOX[2] and BBOX[1] <= lon <= BBOX[3]

BASE_W = {"motorway": 18, "trunk": 16, "primary": 14, "secondary": 10, "tertiary": 8, "residential": 6,
          "unclassified": 6, "service": 4, "footway": 2.5, "pedestrian": 4, "living_street": 5}
LANE_W = 3.5
FOOT = {'footway', 'path', 'pedestrian', 'cycleway', 'steps', 'bridleway', 'track'}
def width(t):
    hw = t.get('highway', '').replace('_link', '')
    if 'width' in t:
        try: return max(2.0, min(40.0, float(t['width'].split(';')[0].replace('m', '').strip())))
        except ValueError: pass
    lanes = None
    try: lanes = int(t.get('lanes', '').split(';')[0])
    except ValueError: pass
    oneway = t.get('oneway') in ('yes', '1', '-1') or hw == 'motorway' or 'junction' in t
    if t.get('highway', '').endswith('_link'): return LANE_W * (lanes or 1) + 1.5
    if lanes: return lanes * LANE_W + (2.5 if hw in ('motorway', 'trunk') else 1.0)
    if oneway and hw in ('motorway', 'trunk', 'primary', 'secondary'): return {'motorway': 12.5, 'trunk': 9.5, 'primary': 8, 'secondary': 7}[hw]
    return BASE_W.get(hw, 3)

def layer_of(t):
    try: return int(float(t.get('layer', '0').split(';')[0]))
    except ValueError: return 0

ways, rails = [], []
class H(o.SimpleHandler):
    def way(self, w):
        t = w.tags
        hw, rw = t.get('highway'), t.get('railway')
        if not hw and rw not in ('rail', 'light_rail', 'subway', 'monorail'): return
        try: nodes = [(n.ref, n.lat, n.lon) for n in w.nodes]
        except o.InvalidLocationError: return
        if len(nodes) < 2 or not any(inb(la, lo) for _, la, lo in nodes): return
        d = dict(t)
        pts = [xz(la, lo) for _, la, lo in nodes]
        if hw:
            if hw in ('proposed', 'construction', 'raceway', 'bus_guideway', 'platform', 'steps', 'corridor', 'elevator'): return
            if d.get('area') == 'yes' or d.get('indoor') == 'yes': return
            ways.append({'id': w.id, 'hw': hw, 'nodes': [n for n, _, _ in nodes], 'pts': pts, 'w': width(d),
                         'layer': layer_of(d), 'hasLayer': 'layer' in d,
                         'bridge': d.get('bridge', 'no') not in ('no',) or d.get('man_made') == 'bridge',
                         'tunnel': d.get('tunnel', 'no') not in ('no',) or d.get('covered') == 'yes' and layer_of(d) < 0,
                         'oneway': d.get('oneway') in ('yes', '1') or hw == 'motorway' or 'junction' in d,
                         'name': d.get('name', '')})
        else:
            rails.append({'pts': pts, 'layer': layer_of(d), 'bridge': d.get('bridge', 'no') != 'no', 'tunnel': d.get('tunnel', 'no') != 'no'})

RAISED = CITY.get('raised', {})
if CITY.get('crop'):                    # cut the ways at the edge of the map
    M = CITY['crop'] / MLAT; _b = BBOX
    def inb(lat, lon): return _b[0]-M <= lat <= _b[2]+M and _b[1]-M <= lon <= _b[3]+M
print('reading', PBF, flush=True)
H().apply_file(PBF, locations=True, idx='flex_mem')
if CITY.get('crop'):
    a0, a1 = xz(BBOX[2], BBOX[1]), xz(BBOX[0], BBOX[3]); c_ = CITY['crop']; ins = lambda p: a0[0]-c_ <= p[0] <= a1[0]+c_ and a0[1]-c_ <= p[1] <= a1[1]+c_
    cutw = []
    for w in ways:
        run = []
        for n, p in list(zip(w['nodes'], w['pts'])) + [(None, (1e9, 1e9))]:
            if ins(p): run.append((n, p)); continue
            if len(run) > 1: cutw.append({**w, 'nodes': [q[0] for q in run], 'pts': [q[1] for q in run]})
            run = []
    ways[:] = cutw
fix = __import__(NAME + '_local') if CITY.get('flat') else None; LINE = fix.bridge(ways, xz) if hasattr(fix, 'bridge') else None      # a long bridge with its own model
print(len(ways), 'highways,', len(rails), 'railways', flush=True)

# ---- which elevated ways actually pass over something lower? -------------------------------------
CELL = 60.0
grid = {}
def cells(a, b):
    x0, x1 = sorted((a[0], b[0])); z0, z1 = sorted((a[1], b[1]))
    for i in range(int(math.floor(x0 / CELL)), int(math.floor(x1 / CELL)) + 1):
        for j in range(int(math.floor(z0 / CELL)), int(math.floor(z1 / CELL)) + 1):
            yield (i, j)
def lvl(w): return -1 if w['tunnel'] else (max(w['layer'], 1) if w['bridge'] else w['layer'])
for k, w in enumerate(ways):
    for s in range(len(w['pts']) - 1):
        for c in cells(w['pts'][s], w['pts'][s + 1]): grid.setdefault(c, []).append((lvl(w), w['pts'][s], w['pts'][s + 1], k, w['hw'] in FOOT))
for r in rails:
    L = -1 if r['tunnel'] else (max(r['layer'], 1) if r['bridge'] else r['layer'])
    for s in range(len(r['pts']) - 1):
        for c in cells(r['pts'][s], r['pts'][s + 1]): grid.setdefault(c, []).append((L, r['pts'][s], r['pts'][s + 1], -1, False))
def cross(p, q, r, s):
    def o_(a, b, c): return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    d1, d2, d3, d4 = o_(p, q, r), o_(p, q, s), o_(r, s, p), o_(r, s, q)
    return (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0)

# A small street never lifts a much bigger one it joins (a hotel ramp must not raise the avenue): the ramp comes down instead.
RANK = {'motorway': 6, 'trunk': 5, 'primary': 4, 'secondary': 3, 'tertiary': 2, 'residential': 1, 'unclassified': 1, 'living_street': 1}
rank = lambda w: RANK.get(w['hw'].replace('_link', ''), 0)
nrank = {}
for w in ways:
    if w['tunnel'] or w['hw'] in FOOT: continue
    for n in w['nodes']: nrank[n] = max(nrank.get(n, 0), rank(w))
boss = lambda n, r: not CITY.get('flat') and r <= 1 and nrank.get(n, 0) >= r + 2
lift = {}             # node id -> rank of the deck that holds it up
target = {}           # node id -> wanted height
for k, w in enumerate(ways):
    if w['tunnel']: continue
    if 'Y' in w: w['H'] = max(w['Y']); continue
    if w['id'] in RAISED:                                        # river bridge that climbs: full height mid-way, ramps on both sides
        run = [0]
        for a, b in zip(w['pts'], w['pts'][1:]): run.append(run[-1] + math.dist(a, b))
        w['H'] = RAISED[w['id']]
        for n, s in zip(w['nodes'], run): target[n] = max(0.0, min(w['H'], w['H'] - GRADE * (abs(s - run[-1] * CITY.get('mid', .5)) - 75)))
        continue
    L = lvl(w)
    if L < 1: continue
    if CITY.get('flat') and not CITY.get('decks') and not (w['hw'] == 'footway' and sum(math.dist(a, b) for a, b in zip(w['pts'], w['pts'][1:])) > 40):
        w['H'] = 0.35                                            # nothing here passes over a road: these are culverts and drain bridges
        for n in w['nodes']: target[n] = max(target.get(n, 0), 0.0 if w['hw'] in FOOT else 0.35)
        continue
    below = -99
    for s in range(len(w['pts']) - 1):
        a, b = w['pts'][s], w['pts'][s + 1]
        for c in cells(a, b):
            for (L2, p, q, k2, foot) in grid.get(c, ()):
                if k2 == k or L2 >= L or L2 < 0 or foot: continue   # tunnels and footpaths need no clearance
                if cross(a, b, p, q): below = max(below, L2)
    if w['hw'] in FOOT:                                          # footbridges: one clear span over the road, never
        h = DECK if below > -99 else 0.0                         # mall-level corridors tagged layer=2..4
    elif below > -99 or L >= 2: h = DECK * L                    # flyover: absolute level (stacks above lower decks)
    else: h = 0.8                                              # small bridge over a river / drain
    w['H'] = h
    for n in w['nodes'][1:-1] if len(w['nodes']) > 2 else []:
        if w['hw'] in FOOT or not boss(n, rank(w)): target[n] = max(target.get(n, 0), h); lift[n] = max(lift.get(n, 0), rank(w))
    if w['hw'] not in FOOT:                                      # footbridge ends land on stairs at street level
        for n in (w['nodes'][0], w['nodes'][-1]):
            if not boss(n, rank(w)): target[n] = max(target.get(n, 0), h); lift[n] = max(lift.get(n, 0), rank(w))

# ---- spread heights along the network with a ramp gradient (max-cone, Dijkstra) -------------------
FIXED = {n: y for w in ways if 'Y' in w for n, y in zip(w['nodes'], w['Y'])}; target.update(FIXED)      # heights of a bridge model stay as they are
adj = {}
pos = {}
for w in ways:
    if w['tunnel']: continue
    for i, n in enumerate(w['nodes']): pos[n] = w['pts'][i]
    if w['hw'] in FOOT: continue
    for i, n in enumerate(w['nodes']):
        if i: adj.setdefault(n, []).append(w['nodes'][i - 1]); adj.setdefault(w['nodes'][i - 1], []).append(n)
height = dict(target)
pq = [(-h, n) for n, h in target.items()]
heapq.heapify(pq)
while pq:
    nh, n = heapq.heappop(pq); h = -nh
    if h < height.get(n, 0) - 1e-6: continue
    for m in adj.get(n, ()):
        if m in FIXED or boss(m, lift.get(n, 9)): continue
        d = math.dist(pos[n], pos[m])
        c = h - GRADE * d
        if c > height.get(m, 0) + 0.05 and c > 0.3:
            height[m] = c; lift[m] = lift.get(n, 9); heapq.heappush(pq, (-c, m))
if not CITY.get('flat'):                                         # small ramps come down to the bigger street, at most 16 % steep
    pq = [(height.get(n, 0), n) for n, k in nrank.items() if k >= 2]; heapq.heapify(pq); top = {n: h for h, n in pq}
    while pq:
        h, n = heapq.heappop(pq)
        if h > top[n] + 1e-6 or h > 14: continue
        for m in adj.get(n, ()):
            if nrank.get(m, 0) >= 2: continue
            c = h + 0.16 * math.dist(pos[n], pos[m])
            if c < top.get(m, 1e9) - 0.02: top[m] = c; heapq.heappush(pq, (c, m))
    low = [n for n in height if n in nrank and height[n] > top.get(n, 1e9) + 0.05]
    for n in low: height[n] = top[n]
    print(len(low), 'ramp points brought down to the street they join')

# ---- densify long elevated segments so ramps curve smoothly; write ----------------------------
out = []
n_el = 0
for w in ways:
    if w['tunnel']: out.append({'h': w['hw'], 'w': round(w['w'], 1), 't': 1, 'p': [round(v, 1) for p in w['pts'] for v in p]}); continue
    P, Y = [], []
    for i in range(len(w['nodes'])):
        x, z = w['pts'][i]; y = height.get(w['nodes'][i], 0.0)
        if i:
            px, pz = w['pts'][i - 1]; py = height.get(w['nodes'][i - 1], 0.0)
            L = math.hypot(x - px, z - pz)
            if (py > 0.3 or y > 0.3) and L > 25:
                k = int(L // 20)
                for j in range(1, k + 1):
                    f = j / (k + 1); P += [px + (x - px) * f, pz + (z - pz) * f]; Y.append(py + (y - py) * f)
        P += [x, z]; Y.append(y)
    e = max(Y) > 1.5
    n_el += e
    rec = {'h': w['hw'], 'w': round(w['w'], 1), 'p': [round(v, 1) for v in P]}
    if max(Y) > 0.05: rec['y'] = [round(v, 2) for v in Y]
    if w['oneway']: rec['o'] = 1
    if w.get('own'): rec['own'] = 1                  # drawn by a landmark model, here only for the traffic
    if w['name'] and w['hw'] not in FOOT: rec['n'] = w['name']           # street names (race routing, labels)
    out.append(rec)
# ---- a footpath that crosses a street is not paved over the asphalt: 'x' = [from, to, ...] metres along the way to leave out
CAR = [w for w in out if w['h'] not in FOOT and not w.get('t')]
sg = {}
for w in CAR:
    P, Y, h = w['p'], w.get('y'), w['w'] / 2
    for i in range(len(P) // 2 - 1):
        if Y and max(Y[i], Y[i + 1]) > 0.6: continue
        ax, az, bx, bz = P[2 * i:2 * i + 4]
        for c in range(int((min(ax, bx) - h) // 20), int((max(ax, bx) + h) // 20) + 1):
            for d in range(int((min(az, bz) - h) // 20), int((max(az, bz) + h) // 20) + 1): sg.setdefault((c, d), []).append((ax, az, bx - ax, bz - az, h))
def on_road(x, z):
    for ax, az, dx, dz, h in sg.get((int(x // 20), int(z // 20)), ()):
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
        if (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 < h * h: return True
    return False
for w in out:
    if w['h'] not in FOOT or w.get('t'): continue
    P, Y, run, cut, st = w['p'], w.get('y'), 0.0, [], None
    for i in range(len(P) // 2 - 1):
        ax, az, bx, bz = P[2 * i:2 * i + 4]; L = math.hypot(bx - ax, bz - az); n = max(1, math.ceil(L / 0.5)); low = not Y or max(Y[i], Y[i + 1]) < 0.6
        for k in range(n):
            on, q = low and on_road(ax + (bx - ax) * k / n, az + (bz - az) * k / n), run + L * k / n
            if on and st is None: st = q
            if not on and st is not None: cut += [round(st, 1), round(q, 1)]; st = None
        run += L
    if st is not None: cut += [round(st, 1), round(run + 1, 1)]
    if cut: w['x'] = cut
# ---- no walls across a junction of raised roads: 'l' / 'r' = [from, to, ...] metres along the way where another road at the same height opens that side
dg = {}
for k, w in enumerate(CAR):
    P, Y, h = w['p'], w.get('y') or [0] * (len(w['p']) // 2), w['w'] / 2
    for i in range(len(P) // 2 - 1):
        ax, az, bx, bz = P[2 * i:2 * i + 4]
        for c in range(int((min(ax, bx) - h) // 20), int((max(ax, bx) + h) // 20) + 1):
            for d in range(int((min(az, bz) - h) // 20), int((max(az, bz) + h) // 20) + 1): dg.setdefault((c, d), []).append((k, ax, az, bx - ax, bz - az, h, Y[i], Y[i + 1]))
def opened(k, x, z, y):
    for q, ax, az, dx, dz, h, y0, y1 in dg.get((int(x // 20), int(z // 20)), ()):
        if q == k: continue
        t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz or 1)))
        if abs(y0 + (y1 - y0) * t - y) < 1.6 and (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 < (h - 0.15) ** 2: return True
    return False
for k, w in enumerate(CAR):
    P, Y = w['p'], w.get('y')
    if not Y or max(Y) < 0.6 or w.get('own'): continue
    n = len(P) // 2; seg = []
    for i in range(n - 1): dx, dz = P[2 * i + 2] - P[2 * i], P[2 * i + 3] - P[2 * i + 1]; q = math.hypot(dx, dz) or 1; seg.append((-dz / q, dx / q, q))
    nrm = []
    for i in range(n):                                           # the same mitred sides as roads3d.js
        a, b = seg[max(0, i - 1)], seg[min(n - 2, i)]; x, z = a[0] + b[0], a[1] + b[1]; q = math.hypot(x, z) or 1; x /= q; z /= q; c = max(0.5, x * b[0] + z * b[1]); nrm.append((x / c, z / c))
    for key, side in (('l', 1), ('r', -1)):
        run, cut, st = 0.0, [], None; off = side * (w['w'] / 2 + 0.2)
        for i in range(n - 1):
            m = max(1, math.ceil(seg[i][2]))
            for j in range(m):
                f = j / m; mix = lambda a, b: a + (b - a) * f; ex = mix(P[2 * i] + nrm[i][0] * off, P[2 * i + 2] + nrm[i + 1][0] * off); ez = mix(P[2 * i + 1] + nrm[i][1] * off, P[2 * i + 3] + nrm[i + 1][1] * off)
                on = max(Y[i], Y[i + 1]) >= 0.6 and opened(k, ex, ez, mix(Y[i], Y[i + 1])); q = run + seg[i][2] * f
                if on and st is None: st = q
                if not on and st is not None: cut += [round(st, 1), round(q, 1)]; st = None
            run += seg[i][2]
        if st is not None: cut += [round(st, 1), round(run + 1, 1)]
        if cut: w[key] = cut
json.dump({**({'bridge': LINE} if LINE else {}), 'deck': DECK, 'grade': GRADE, 'source': 'OpenStreetMap highway bridge/layer/tunnel tags', 'ways': out},
          open(data('_roads.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
names = sorted({w['name'] for w in ways if w.get('H', 0) > 5 and w['name']})
print('wrote', data('_roads.json'), len(out), 'ways,', n_el, 'elevated,', sum(1 for w in ways if w['tunnel']), 'tunnels')
print('elevated roads:', ', '.join(names[:60]))

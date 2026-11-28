#!/usr/bin/env python3
"""Route the KL City Circuit over the real road network (data/kl_roads.json) and write data/kl_track.json.

The circuit is a sequence of waypoints, each snapped onto a named street; consecutive waypoints are
joined by the cheapest path along vehicle roads (Dijkstra, preferring big roads, ignoring one-way
rules because the streets are closed for the race). A road used once can't be used again, so the
loop never runs back over itself. The result is resampled every 2 m, corners are rounded to a
driveable radius, and each point keeps the road's height above ground (flyovers stay elevated).

Usage (from kl3d/):  python tools/make_track.py [--png out.png]
"""
import json, math, heapq, sys
from collections import defaultdict

R = json.load(open('data/kl_roads.json', encoding='utf8'))
VEH = {'motorway': 1.3, 'trunk': 1.0, 'primary': 1.0, 'secondary': 1.0, 'tertiary': 1.15, 'unclassified': 1.7, 'residential': 1.9,
       'motorway_link': 1.6, 'trunk_link': 1.4, 'primary_link': 1.3, 'secondary_link': 1.3, 'tertiary_link': 1.4, 'living_street': 3}

# ---- graph -------------------------------------------------------------------------------------
key = lambda x, z: (round(x, 1), round(z, 1))
adj = defaultdict(list)          # node -> [(node2, cost, length, edge_id)]
node_xyz = {}
edges = []                       # edge_id -> (a, b, name, width, ha, hb)
for w in R['ways']:
    if w.get('t') or w['h'] not in VEH: continue
    p, y = w['p'], w.get('y') or [0.0] * (len(w['p']) // 2)
    pts = [(p[i], p[i + 1], y[i // 2]) for i in range(0, len(p), 2)]
    for i in range(len(pts) - 1):
        a, b = key(pts[i][0], pts[i][1]), key(pts[i + 1][0], pts[i + 1][1])
        if a == b: continue
        node_xyz[a] = pts[i]; node_xyz[b] = pts[i + 1]
        L = math.dist(a, b); eid = len(edges)
        edges.append((a, b, w.get('n', ''), w['w'], pts[i][2], pts[i + 1][2]))
        c = L * VEH[w['h']]
        adj[a].append((b, c, L, eid)); adj[b].append((a, c, L, eid))

def snap(name, x, z):
    best = None
    for eid, (a, b, n, *_ ) in enumerate(edges):
        if n != name: continue
        for v in (a, b):
            d = math.dist(v, (x, z))
            if best is None or d < best[0]: best = (d, v)
    if not best: sys.exit(f'no road named {name!r}')
    return best[1]

used = set()
def route(src, dst):
    dist = {src: 0}; prev = {}; pq = [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == dst: break
        if d > dist[u]: continue
        for v, c, L, eid in adj[u]:
            nd = d + c * (40 if eid in used else 1)
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = (u, eid); heapq.heappush(pq, (nd, v))
    if dst not in prev: sys.exit(f'no route {src} -> {dst}')
    path, eids, v = [dst], [], dst
    while v != src: u, eid = prev[v]; path.append(u); eids.append(eid); v = u
    path.reverse(); eids.reverse()
    for e in eids: used.add(e)
    return path, eids

# KL City Circuit, clockwise from the grid on Jalan Ampang beside KLCC
WAYPOINTS = [
    ('Jalan Ampang', -230, -60, 'Start / finish - Jalan Ampang'),
    ('Jalan Ampang', -760, 380, 'Jalan Ampang under KL Tower'),
    ('Jalan Ampang', -1400, 860, 'Jalan Ampang west'),
    ('Jalan Raja', -1975, 880, 'Jalan Raja north'),
    ('Jalan Raja', -1985, 1000, 'Dataran Merdeka / Sultan Abdul Samad'),
    ('Jalan Raja', -1990, 1140, 'Jalan Raja south'),
    ('Jalan Tun Tan Cheng Lock', -1600, 1420, 'Pasar Seni'),
    ('Jalan Hang Jebat', -1150, 1820, 'Merdeka 118'),
    ('Jalan Hang Tuah', -820, 1850, 'Jalan Hang Tuah'),
    ('Jalan Bukit Bintang', -250, 1300, 'Bukit Bintang'),
    ('Jalan Sultan Ismail', -200, 800, 'Jalan Sultan Ismail'),
    ('Jalan P. Ramlee', -330, 300, 'Jalan P. Ramlee'),
]
nodes = [snap(n, x, z) for n, x, z, _ in WAYPOINTS]
full, eids_all, legs = [], [], []
for i in range(len(nodes)):
    a, b = nodes[i], nodes[(i + 1) % len(nodes)]
    path, eids = route(a, b)
    legs.append((WAYPOINTS[i][3], sum(math.dist(path[k], path[k + 1]) for k in range(len(path) - 1))))
    full += path[:-1]; eids_all += eids
full.append(full[0])

# ---- per-point road width / height, resample, round the corners ---------------------------------
pts = []
for k in range(len(full) - 1):
    a, b, n, wdt, ha, hb = edges[eids_all[k]]
    if a != full[k]: ha, hb = hb, ha
    pts.append((full[k][0], full[k][1], ha, wdt, n))
def resample(P, step):
    out = []; carry = 0.0
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        L = math.dist(a[:2], b[:2])
        t = carry
        while t < L:
            f = t / L; out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3], a[4]))
            t += step
        carry = t - L
    return out
P = resample(pts, 1.0)
# corner rounding: repeated moving average of x/z over ±W m (≈ radius 15-20 m at a city junction)
def smooth(P, W, passes, idx):
    n = len(P)
    for _ in range(passes):
        Q = []
        for i in range(n):
            acc = [0.0] * len(idx)
            for j in range(-W, W + 1):
                q = P[(i + j) % n]
                for k, c in enumerate(idx): acc[k] += q[c]
            v = list(P[i])
            for k, c in enumerate(idx): v[c] = acc[k] / (2 * W + 1)
            Q.append(tuple(v))
        P = Q
    return P
P = smooth(P, 9, 3, [0, 1])
P = smooth(P, 14, 2, [2])           # heights: no steps where a deck meets a ramp
P = resample(P, 2.0)
n = len(P)
length = n * 2.0
# curvature -> kerbs; tightest corner radius for the report
def curv(i):
    a, b, c = P[i - 3], P[i], P[(i + 3) % n]
    a1 = math.atan2(b[1] - a[1], b[0] - a[0]); a2 = math.atan2(c[1] - b[1], c[0] - b[0])
    d = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
    return d / 6.0                   # heading change per metre (chords 6 m apart)
K = [curv(i) for i in range(n)]
names = []
for i in range(n):
    if not names or names[-1][1] != P[i][4]: names.append([i, P[i][4]])
out = {
    'name': 'KL City Circuit', 'length': round(length), 'step': 2.0,
    'p': [round(v, 2) for q in P for v in (q[0], q[1])],
    'h': [round(q[2], 2) for q in P],
    'w': [round(min(17.0, max(12.0, q[3] + 2.0)), 1) for q in P],
    'k': [round(v, 4) for v in K],
    'streets': [[i, nm] for i, nm in names if nm],
    'waypoints': [[min(range(n), key=lambda i: (P[i][0] - node_xyz[v][0]) ** 2 + (P[i][1] - node_xyz[v][1]) ** 2), WAYPOINTS[j][3]] for j, v in enumerate(nodes)],
}
json.dump(out, open('data/kl_track.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print(f"KL City Circuit: {length/1000:.2f} km, {n} points, max height {max(out['h']):.1f} m, tightest radius {1/max(abs(k) for k in K):.0f} m")
for nm, L in legs: print(f'  {nm:42s} {L:6.0f} m')
seen = []
for i, nm in out['streets']:
    if not seen or seen[-1] != nm: seen.append(nm)
print('streets:', ' -> '.join(seen))
# U-turns / hooks: heading reverses within 40 m
for i in range(0, n, 5):
    a, b = P[i], P[(i + 10) % n]; c = P[(i + 20) % n]
    h1 = math.atan2(b[1] - a[1], b[0] - a[0]); h2 = math.atan2(c[1] - b[1], c[0] - b[0])
    if abs((h2 - h1 + math.pi) % (2 * math.pi) - math.pi) > 2.2: print('  hook near', round(b[0]), round(b[1]), b[4])

if '--png' in sys.argv:
    from PIL import Image, ImageDraw
    xs = [e[0][0] for e in edges]; zs = [e[0][1] for e in edges]
    x0, x1, z0, z1 = -2600, 700, -500, 2700
    S = 0.35; img = Image.new('RGB', (int((x1 - x0) * S), int((z1 - z0) * S)), (20, 24, 32)); dr = ImageDraw.Draw(img)
    T = lambda x, z: ((x - x0) * S, (z - z0) * S)
    for a, b, *_ in edges: dr.line([T(*a), T(*b)], fill=(70, 76, 90), width=1)
    dr.line([T(q[0], q[1]) for q in P] + [T(P[0][0], P[0][1])], fill=(255, 80, 60), width=3)
    for i, nm in out['waypoints']: x, z = T(P[i][0], P[i][1]); dr.ellipse([x - 4, z - 4, x + 4, z + 4], fill=(255, 220, 80)); dr.text((x + 6, z - 6), nm, fill=(255, 230, 160))
    for lx, lz, nm in [(10, -13, 'KLCC'), (-883, 546, 'KL Tower'), (-1219, 1780, 'M118'), (-1926, 1011, 'SAS')]:
        x, z = T(lx, lz); dr.rectangle([x - 5, z - 5, x + 5, z + 5], outline=(120, 220, 255)); dr.text((x + 7, z + 4), nm, fill=(120, 220, 255))
    img.save(sys.argv[sys.argv.index('--png') + 1]); print('map ->', sys.argv[sys.argv.index('--png') + 1])

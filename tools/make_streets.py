#!/usr/bin/env python3
"""The surface of the streets as one connected thing, worked out from data/kl_roads.json (after smooth_roads.py):

  fill   the rounded corners of junctions (asphalt that the plain road ribbons leave out)
  pave   pavements with their corners, without gaps or overlaps, cut away from buildings, water and raised roads
  green  the planted strips between two carriageways
  kerb   the lines where pavement meets asphalt (kind 1: painted black and white, along main streets; 2: round a green strip)
  walk   where people walk: along the middle of the pavements, on footpaths, and over the street only at crossings
  cross  the crossings: both ends, width, and whether traffic lights stand there

Writes data/kl_streets.bin: uint32 header length, JSON {name: [type, byte offset, count]}, arrays (decimetres, delta coded).
Usage (from kl3d/):  python tools/make_streets.py     about 2 minutes
"""
import gzip, json, math, sys, time
import numpy as np, shapely
from shapely import LineString, MultiLineString, MultiPolygon, Point, Polygon, STRtree, box, unary_union
from shapely.ops import substring, linemerge
T0 = time.time(); say = lambda *a: print(round(time.time() - T0), 's', *a, flush=True)
R = json.load(open('data/kl_roads.json', encoding='utf8'))['ways']; PL = json.load(open('data/kl_places.json', encoding='utf8'))['places']
SW = dict(motorway=0, trunk=3, primary=3.2, secondary=3, tertiary=2.6, residential=2.1, unclassified=2.0, living_street=2.2, trunk_link=2, primary_link=2.2, secondary_link=2.2, tertiary_link=2, motorway_link=0, service=0)
MAIN = {'trunk', 'primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'}; WALKS = {'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'track'}
RANK = dict(motorway=6, trunk=5, primary=4, secondary=3, tertiary=2, residential=1, unclassified=1, living_street=1, service=0)
LOW = .6; BX = [min(v for w in R for v in w['p'][::2]) - 30, min(v for w in R for v in w['p'][1::2]) - 30]

def runs(w):                              # the stretches of a way at street level, and those above it
    P = list(zip(w['p'][::2], w['p'][1::2])); Y = w.get('y') or [0] * len(P); lo, hi, c, up = [], [], [P[0]], None
    for i in range(1, len(P)):
        u = max(Y[i - 1], Y[i]) > LOW
        if up is not None and u != up: (hi if up else lo).append(c); c = [P[i - 1]]
        up = u; c.append(P[i])
    if len(c) > 1: (hi if up else lo).append(c)
    return [c for c in lo if len(c) > 1], [(c) for c in hi if len(c) > 1]
key = lambda p: (round(p[0] * 2), round(p[1] * 2)); road, sides, high, info, node = [], [], [], [], {}
for w in R:
    if w.get('t') or w['h'] not in SW or w.get('own'): continue
    h = w['w'] / 2; lo, hi = runs(w); sw = SW[w['h']] if w['w'] >= 5 or w['h'].endswith('_link') else 0
    for c in lo:
        L = LineString(c); road.append(L.buffer(h, cap_style='flat', join_style='round', quad_segs=4)); info.append((L, w, h))
        if sw: sides.append(L.buffer(h + sw, cap_style='flat', join_style='round', quad_segs=4))
        for i, p in enumerate(c):
            for j in (i - 1, i + 1):
                if 0 <= j < len(c): node.setdefault(key(p), {})[key(c[j])] = (p, c[j], w, h)
    for c in hi: high.append(LineString(c).buffer(h + .5, cap_style='flat', quad_segs=2))
say(len(road), 'stretches at street level')

# ---- corners: between two arms of a junction the kerb runs on a curve
fills = []
for k, arms in node.items():
    if len(arms) < 3: continue
    A = []
    for p, q, w, h in arms.values(): A.append((math.atan2(q[1] - p[1], q[0] - p[0]), p, w, h, math.dist(p, q)))
    A.sort(key=lambda a: a[0]); n = len(A)
    for i in range(n):
        a, b = A[i], A[(i + 1) % n]; d = (b[0] - a[0]) % (2 * math.pi)
        if not .6 < d < 2.75: continue
        ra, rb = RANK.get(a[2]['h'].replace('_link', ''), 0), RANK.get(b[2]['h'].replace('_link', ''), 0); lk = a[2]['h'].endswith('_link') or b[2]['h'].endswith('_link')
        r = 9 if min(ra, rb) >= 2 or lk and max(ra, rb) >= 2 else 6 if min(ra, rb) >= 1 else 3.5
        p = a[1]; ea = (math.cos(a[0]), math.sin(a[0])); eb = (math.cos(b[0]), math.sin(b[0])); na, nb = (-ea[1], ea[0]), (eb[1], -eb[0])      # the two sides that face each other
        # corner of the two edges, then the arc of radius r that touches both
        den = ea[0] * eb[1] - ea[1] * eb[0]
        if abs(den) < .3: continue
        A0, B0 = (na[0] * a[3], na[1] * a[3]), (nb[0] * b[3], nb[1] * b[3]); t = ((B0[0] - A0[0]) * eb[1] - (B0[1] - A0[1]) * eb[0]) / den; C = (A0[0] + ea[0] * t, A0[1] + ea[1] * t)
        r = min(r, 3 + 1.2 * r * math.sin(d)) if d < 1.2 else r; cut = r / math.tan(d / 2)
        if cut > 14: cut = 14; r = cut * math.tan(d / 2)
        bis = ((ea[0] + eb[0]), (ea[1] + eb[1])); q = math.hypot(*bis); O = (C[0] + bis[0] / q * r / math.sin(d / 2), C[1] + bis[1] / q * r / math.sin(d / 2))
        s, e = (C[0] + ea[0] * cut, C[1] + ea[1] * cut), (C[0] + eb[0] * cut, C[1] + eb[1] * cut); f0, f1 = math.atan2(s[1] - O[1], s[0] - O[0]), math.atan2(e[1] - O[1], e[0] - O[0]); df = (f1 - f0 + math.pi) % (2 * math.pi) - math.pi; m = max(3, round(abs(df) * r / 1.1))
        arc = [(O[0] + r * math.cos(f0 + df * j / m), O[1] + r * math.sin(f0 + df * j / m)) for j in range(m + 1)]
        g = Polygon([(p[0] + x, p[1] + z) for x, z in [(C[0] - bis[0] / q * .4, C[1] - bis[1] / q * .4), *arc]])
        if g.is_valid and g.area > .4: fills.append(g)
ribbon = unary_union(road); say(len(fills), 'junction corners')
bl = [Polygon(b['o']).buffer(0) for b in json.load(open('data/kl_buildings.json', encoding='utf8'))['b'] if len(b['o']) > 3 and b['t'] != 'roof']; bt = STRtree(bl); fills = [f.difference(unary_union([bl[i] for i in bt.query(f)])) for f in fills]
full = unary_union([ribbon, *fills]).buffer(.7, quad_segs=3).buffer(-2.0, quad_segs=5).buffer(1.3, quad_segs=5).simplify(.03)      # no sharp corners, inside or out
full = shapely.union_all([Polygon(g.exterior, [r for r in g.interiors if Polygon(r).area > 9]) for g in shapely.get_parts(full) if g.geom_type == 'Polygon'])      # crumbs between the lanes of a junction are asphalt
class Cells:                               # one big shape cut into squares: quick to ask about a small place
    def __init__(s, g, C=120):
        X0, Z0, X1, Z1 = g.bounds; s.g = []
        def go(p, x0, z0, x1, z1):
            if p.is_empty: return
            if x1 - x0 <= C: s.g.append(p); return
            m, n = (x0 + x1) / 2, (z0 + z1) / 2
            for q in ((x0, z0, m, n), (m, z0, x1, n), (x0, n, m, z1), (m, n, x1, z1)): go(shapely.clip_by_rect(p, *q), *q)
        go(g, X0, Z0, X0 + C * 128, Z0 + C * 128); s.g = [q for p in s.g for q in shapely.get_parts(p) if q.geom_type == 'Polygon']; s.t = STRtree(s.g)
    def has(s, p): return len(s.t.query(p, predicate='intersects')) > 0
    def cut(s, g): i = s.t.query(g); return g.difference(shapely.union_all([s.g[k] for k in i])) if len(i) else g
fill = shapely.get_parts(full.difference(ribbon)); fill = fill[(shapely.area(fill) > .15) & ~shapely.is_empty(shapely.buffer(fill, -.06, quad_segs=1))]      # only real corners, each reaching a little under the ribbons
fill = MultiPolygon([q for q in shapely.get_parts(shapely.simplify(shapely.buffer(fill, .08, join_style='mitre', mitre_limit=2), .05)) if q.geom_type == 'Polygon']); say('asphalt', round(full.area / 1e4), 'ha, corners', round(fill.area / 1e4, 1), 'ha,', len(fill.geoms), 'pieces')

# ---- green strips between the two carriageways of one street
one = {}
for L, w, h in info:
    if w.get('o') and w['h'] in ('trunk', 'primary', 'secondary', 'tertiary') and w.get('n'): one.setdefault(w['n'], []).append(L.buffer(h, cap_style='flat', quad_segs=3))
G = []
for n, L in one.items():
    u = unary_union(L); G.append(u.buffer(5.5, quad_segs=3).buffer(-5.6, quad_segs=3).difference(u))
water = []
try:
    raw = gzip.open('data/kl_city.pk').read(); hl = int.from_bytes(raw[:4], 'little'); H = json.loads(raw[4:4 + hl]); t, o, n, zz, pr = H['water']; s = np.dtype(t).itemsize
    u = sum(np.frombuffer(raw, np.uint8, n, 4 + hl + o + n * i).astype(np.int64) << (8 * i) for i in range(s)); u = u.reshape(2, -1).T if pr else u.reshape(-1, 2); u = (u >> 1) ^ -(u & 1); w3 = (np.cumsum(u, axis=0) / 100).reshape(-1, 3, 2); water = [g for g in shapely.polygons(w3) if g.is_valid and g.area > .5]
except Exception as e: say('no water', e)
say(len(water), 'water pieces')
block = unary_union([*[b.buffer(.15, join_style='mitre') for b in bl], *high, *water]); say('obstacles')
clean = lambda g, k, a: [p for p in shapely.get_parts(g.buffer(-k, join_style='mitre').buffer(k * .98, join_style='mitre').simplify(.06)) if p.geom_type == 'Polygon' and p.area > a]
body = unary_union(sides).difference(full)
green = clean(unary_union(G).intersection(shapely.union_all([body, *G]).difference(full)).difference(block), .45, 14); gu = unary_union(green)
pave = clean(body.difference(block).difference(gu.buffer(.05)), .4, 9); say(len(pave), 'pavements', round(sum(p.area for p in pave) / 1e4), 'ha,', len(green), 'green strips')

# ---- kerbs
tm = STRtree([L for L, w, h in info]); maj = [w['h'] in MAIN for L, w, h in info]; hs = [h for L, w, h in info]
el = []
for l in shapely.get_parts(shapely.get_parts(full.boundary)):
    c = list(l.coords); el += [LineString(c[k:k + 21]) for k in range(0, len(c) - 1, 20)]
et = STRtree(el); FC = Cells(full); say('cells'); kerbs = []
def kerb(polys, forced):
    parts = []
    for p in polys:
        i = et.query(p.buffer(.3)); near = p.boundary.intersection(shapely.union_all([el[k] for k in i]).buffer(.22, quad_segs=2)) if len(i) else None
        g = [g for g in shapely.get_parts(near) if g.geom_type == 'LineString'] if near is not None else []
        if g: parts += list(shapely.get_parts(linemerge(g))) if len(g) > 1 else g
    for l in parts:
        if l.length < 1: continue
        l = l.simplify(.05); C = list(l.coords); m = l.interpolate(.5, normalized=True); j = [i for i in tm.query(m.buffer(14)) if tm.geometries[i].distance(m) < hs[i] + 6]; kd = forced or (1 if any(maj[i] for i in j) else 0); q = l.interpolate(.5, normalized=True); a, b = l.interpolate(max(0, l.length / 2 - .2)), l.interpolate(l.length / 2 + .2); nx, nz = -(b.y - a.y), b.x - a.x; k = math.hypot(nx, nz) or 1; s = Point(q.x + nx / k * .5, q.y + nz / k * .5)
        if FC.has(s): C.reverse()          # pavement on the left-hand normal (-dz, dx)
        kerbs.append((kd, C))
kerb(pave, 0); kerb(green, 2); say(len(kerbs), 'kerbs', round(sum(LineString(c).length for _, c in kerbs) / 1000), 'km')

# ---- where people walk
pt = STRtree(pave); lines = []                    # along the middle of each pavement: its kerb line moved inwards
ring = full.buffer(1.25, quad_segs=3).boundary; inner = unary_union([p.buffer(-.35, quad_segs=2) for p in pave]); lines = [l.simplify(.12) for l in shapely.get_parts(linemerge([g for g in shapely.get_parts(ring.intersection(inner)) if g.geom_type == 'LineString'])) if l.length > 3]; say(len(lines), 'walking lines', round(sum(l.length for l in lines) / 1000), 'km')
foot = []
for w in R:
    if w.get('t') or w['h'] not in WALKS: continue
    for c in runs(w)[0]:
        g = LineString(c)
        if g.length > 1: foot.append(g)
wt = STRtree(lines); cross = []; sig = [(p['x'], p['z']) for p in PL if p['k'] == 'signal']; sg = STRtree([Point(p) for p in sig]); rt = STRtree(road)
def over(p, d, reach, mapped, kind):              # a straight way over the street at p, square to the direction d; ends on the walking lines of both sides
    n = (-d[1], d[0]); E = []
    for s in (1, -1):
        ray = LineString([p, (p[0] + n[0] * s * reach, p[1] + n[1] * s * reach)]); best = None
        for i in wt.query(ray):
            x = ray.intersection(lines[i])
            for g in shapely.get_parts(x):
                if g.geom_type != 'Point': continue
                e = Point(p).distance(g)
                if best is None or e < best[0]: best = (e, (g.x, g.y))
        if not best: why['no pavement'] = why.get('no pavement', 0) + 1; return False
        E.append(best[1])
    m = ((E[0][0] + E[1][0]) / 2, (E[0][1] + E[1][1]) / 2); L = math.dist(*E)
    if any(math.dist(m, c['m']) < 9 for c in near_c(m)) or L < 4: return False
    if block.distance(LineString(E)) == 0: return False
    s = [i for i in sg.query(Point(p).buffer(32))]; s = min(s, key=lambda i: math.dist(sig[i], p)) if s else None
    c = dict(e=E, m=m, k=kind, s=-1 if s is None or kind == 0 else s, d=d); cross.append(c); cg.setdefault((int(m[0] // 20), int(m[1] // 20)), []).append(c); return True
cg = {}; near_c = lambda m: [c for a in (-1, 0, 1) for b in (-1, 0, 1) for c in cg.get((int(m[0] // 20) + a, int(m[1] // 20) + b), ())]
def street(p, r=14, main=False):
    b = None
    for i in tm.query(Point(p).buffer(r)):
        if main and not maj[i]: continue
        L = info[i][0]; e = L.distance(Point(p))
        if e < r and (b is None or e < b[0]): b = (e, i)
    if not b: return None
    L = info[b[1]][0]; s = L.project(Point(p)); a, c = L.interpolate(max(0, s - 2)), L.interpolate(min(L.length, s + 2)); q = math.hypot(c.x - a.x, c.y - a.y) or 1; o = L.interpolate(s); return (o.x, o.y), ((c.x - a.x) / q, (c.y - a.y) / q), b[1]
shapely.prepare(block); nm = 0; why = {}
for p in PL:                                       # mapped crossings
    if p['k'] != 'crossing' or p['tags'].get('crossing') in ('no', 'unmarked'): continue
    s = street((p['x'], p['z'])); why['no street' if not s else 'tried'] = why.get('no street' if not s else 'tried', 0) + 1
    if s: nm += over(s[0], s[1], 26, True, 2 if p['tags'].get('crossing') == 'traffic_signals' else 1)
ns = nj = 0
for k, arms in node.items():
    if len(arms) < 3: continue
    A = list(arms.values()); p = A[0][0]; lit = any(math.dist(p, sig[i]) < 14 for i in sg.query(Point(p).buffer(14))); H = max(a[3] for a in A); big = max(RANK.get(a[2]['h'].replace('_link', ''), 0) for a in A)
    for p, q, w, h in A:
        rk = RANK.get(w['h'].replace('_link', ''), 0); L = math.dist(p, q); d = ((q[0] - p[0]) / (L or 1), (q[1] - p[1]) / (L or 1))
        if lit and rk >= 2 and big >= 2: ns += over((p[0] + d[0] * (H + 7), p[1] + d[1] * (H + 7)), d, 26, False, 2)
        elif rk <= 1 and w['w'] <= 9: nj += over((p[0] + d[0] * (H + 1.3), p[1] + d[1] * (H + 1.3)), d, h + 7, False, 0)          # straight on over the mouth of a side street
# a pavement cut by an entrance or a side street goes on at the other side: join the two open ends
used = STRtree([LineString(c['e']) for c in cross]); ends = []; ng = 0
for i, l in enumerate(lines):
    if l.is_ring: continue
    for a, b in ((l.coords[0], l.interpolate(min(4, l.length)).coords[0]), (l.coords[-1], l.interpolate(max(0, l.length - 4)).coords[0])):
        if len(used.query(Point(a).buffer(5), predicate='intersects')) == 0: q = math.dist(a, b) or 1; ends.append((a, ((a[0] - b[0]) / q, (a[1] - b[1]) / q)))
en = STRtree([Point(a) for a, _ in ends]); gone = set(); PR = []
for i, (a, d) in enumerate(ends):
    for j in en.query(Point(a).buffer(24)):
        if j <= i: continue
        b, e = ends[j]; L = math.dist(a, b)
        if .3 < L < 24:
            u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); f = u[0] * d[0] + u[1] * d[1]; g = -(u[0] * e[0] + u[1] * e[1])
            if (L < 2.5 or f > .5 and g > .5) and not block.intersects(LineString([a, b])): PR.append((L * (2 - f), i, int(j)))
for _, i, j in sorted(PR):
    if i in gone or j in gone: continue
    gone |= {i, j}; a, b = ends[i][0], ends[j][0]; cross.append(dict(e=[a, b], m=((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), k=0, s=-1, d=(0, 0))); ng += 1
say(ng, 'pavements joined over an entrance'); say(why); say(nm, 'mapped crossings,', ns, 'at lights,', nj, 'over side streets')
# the net: walking lines, footpaths off the asphalt, crossings; joined where they meet
keepf = []
for g in foot:
    for q in shapely.get_parts(FC.cut(g)):
        if q.geom_type == 'LineString' and q.length > .8: keepf.append(q)
wl = [b.buffer(-.6) for b in bl]; keepf = [q for g in keepf for q in shapely.get_parts(g.difference(shapely.union_all([wl[k] for k in bt.query(g)]))) if q.geom_type == 'LineString' and q.length > 1]
lt = STRtree(lines); snap = []
for g in keepf:                                    # a path that ends at a pavement joins it
    for e in (g.coords[0], g.coords[-1]):
        P = Point(e); c = [(lines[i].distance(P), i) for i in lt.query(P.buffer(4.5))]
        if c and .05 < min(c)[0] < 4.5: i = min(c)[1]; o = lines[i].interpolate(lines[i].project(P)); snap.append(LineString([e, (o.x, o.y)]))
CR = [LineString([(a[0] + (a[0] - b[0]) / math.dist(a, b) * .05, a[1] + (a[1] - b[1]) / math.dist(a, b) * .05), (b[0] + (b[0] - a[0]) / math.dist(a, b) * .05, b[1] + (b[1] - a[1]) / math.dist(a, b) * .05)]) for a, b in (c['e'] for c in cross)]
net = shapely.set_precision(unary_union([*lines, *keepf, *[LineString([a, (b[0] + (b[0] - a[0]) * .02, b[1] + (b[1] - a[1]) * .02)]) for a, b in (s.coords for s in snap)]]), .1)
crx = shapely.set_precision(unary_union(CR), .1); net = unary_union([net, crx]); ct = STRtree(CR); NID, NP, ED = {}, [], []
def nid(p):
    k = (round(p[0] * 10), round(p[1] * 10))
    if k not in NID: NID[k] = len(NP); NP.append(k)
    return NID[k]
for l in shapely.get_parts(net):
    m = l.interpolate(.5, normalized=True); c = -1
    for i in ct.query(m.buffer(.4)):
        if CR[i].distance(m) < .15 and CR[i].distance(Point(l.coords[0])) < .2 and CR[i].distance(Point(l.coords[-1])) < .2 and (l.length > .4 or c < 0): c = i
    I = [nid(p) for p in l.coords]
    ED += [(a, b, c) for a, b in zip(I, I[1:]) if a != b]
# leave out crumbs that lead nowhere
par = list(range(len(NP)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
ln = {}
for a, b, _ in ED: par[find(a)] = find(b)
for a, b, _ in ED: ln[find(a)] = ln.get(find(a), 0) + math.dist(NP[a], NP[b]) / 10
ED = [e for e in ED if ln[find(e[0])] > 60]; use = sorted({v for e in ED for v in e[:2]}, key=lambda i: (NP[i][0] // 600, NP[i][1] // 600, NP[i])); ren = {v: i for i, v in enumerate(use)}; ED = sorted((min(ren[a], ren[b]), max(ren[a], ren[b]), c) for a, b, c in ED); big = max(ln.values()); say(len(use), 'walk points,', len(ED), 'links; longest net', round(big / 1000), 'of', round(sum(ln.values()) / 1000), 'km')

# ---- write
out = {}
def squares(p, C=60):                              # triangles of a long pavement, a square at a time (all at once takes minutes)
    x0, z0, x1, z1 = p.bounds
    if len(p.exterior.coords) + sum(len(r.coords) for r in p.interiors) < 300: return [p]
    return [q for a in range(int(x0 // C), int(x1 // C) + 1) for b in range(int(z0 // C), int(z1 // C) + 1) for q in shapely.get_parts(shapely.clip_by_rect(p, a * C, b * C, a * C + C, b * C + C)) if q.geom_type == 'Polygon' and q.area > .01]
def tris(polys):
    V = []
    for p in polys:
        for q in squares(p):
            for t in shapely.get_parts(shapely.constrained_delaunay_triangles(q)): V += t.exterior.coords[:3]
    return np.rint(np.array(V) * 10).astype(np.int32)
def mesh(name, polys):                             # corners once, triangles as numbers
    V = tris(polys); o = np.lexsort((V[:, 1] // 600, V[:, 0] // 600)) if 0 else None; u, i = np.unique(V, axis=0, return_inverse=True); i = i.ravel(); first = {}; order = []
    for k in i.tolist():
        if k not in first: first[k] = len(order); order.append(k)
    out[name + 'V'] = np.diff(u[order], axis=0, prepend=0).astype(np.int32); out[name + 'I'] = np.diff(np.array([first[k] for k in i.tolist()], np.int64), prepend=0).astype(np.int32); say(name, len(u), 'corners', len(V) // 3, 'triangles')
parts = [p for p in shapely.get_parts(fill) if p.geom_type == 'Polygon' and p.area > .3]; grid = lambda p: (int(p.centroid.x // 60), int(p.centroid.y // 60))
mesh('fill', sorted(parts, key=grid)); mesh('pave', sorted(pave, key=grid)); mesh('green', sorted(green, key=grid))
kerbs.sort(key=lambda k: (int(k[1][0][0] // 60), int(k[1][0][1] // 60))); out['kerbN'] = np.array([len(c) * 4 + k for k, c in kerbs], np.uint16); out['kerbP'] = np.diff(np.rint(np.array([p for _, c in kerbs for p in c]) * 10).astype(np.int32), axis=0, prepend=0)
out['walkV'] = np.diff(np.array([NP[v] for v in use], np.int32), axis=0, prepend=0); e = np.array([(a, b - a) for a, b, _ in ED], np.int32); e[:, 0] = np.diff(e[:, 0], prepend=0); out['walkE'] = e; out['walkC'] = np.array([c + 1 for *_, c in ED], np.uint16)
out['cross'] = np.array([[round(v * 10) for p in c['e'] for v in p] + [c['k'], round(sig[c['s']][0] * 10) if c['s'] >= 0 else 0, round(sig[c['s']][1] * 10) if c['s'] >= 0 else 0] for c in cross], np.int32)
head, blob = {}, b''
for k, a in out.items():
    f = a.T.ravel() if a.ndim == 2 else a; s = f.dtype.itemsize; zz = f.dtype.kind == 'i'; w = f.astype(np.int64); u = (((w << 1) ^ (w >> 63)) if zz else w)
    m = int(u.max()) if len(u) else 0; s = 1 if m < 256 else 2 if m < 65536 else 4 if m > 16777215 else 3
    head[k] = [s, len(blob), int(a.size), int(zz), a.shape[1] if a.ndim == 2 else 1]; blob += b''.join(((u >> (8 * i)) & 255).astype(np.uint8).tobytes() for i in range(s))
h = json.dumps(head, separators=(',', ':')).encode(); z = gzip.compress(len(h).to_bytes(4, 'little') + h + blob, 9, mtime=0); open('data/kl_streets.pk', 'wb').write(z); say('data/kl_streets.pk', len(z) // 1024, 'KB')
import pickle; pickle.dump(dict(full=full, pave=pave, green=green, kerbs=kerbs, cross=cross, fill=fill, NP=NP, use=use, ED=ED), open(sys.argv[1], 'wb')) if len(sys.argv) > 1 else None

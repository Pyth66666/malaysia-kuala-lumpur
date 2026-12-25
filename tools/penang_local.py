"""The Penang Bridge as a line with heights, and hand corrections for the map of its two shores.

Metres from the middle of the main span, x east, z south. The bridge has its own frame: x along the deck towards the mainland,
z across it, turned ANGLE from the map. The profile follows the published numbers (main span 225 m, deck about 36 m up there,
33 m clearance, viaduct about 8.5 m); how it comes down at both ends is estimated.
"""
import math

I0, I1 = (100.345439, 5.354056), (100.347449, 5.35374)            # the two tower islands in OSM
ROOF, OSM_LEVELS, FACE, NAMES = {}, {}, {}, {}
GREEN, BARE, TARMAC, PLACES = [], [], [], []
ISLETS = 250                                                      # coastline rings this near the middle are the rock islands of the towers: they belong to the model
WEST, EAST = [23108661], [336762725, 706111877]                   # OSM ways of the two carriageways, by the direction they are driven in
LANE = 6.08                                                       # middle of a three-lane carriageway, from the middle of the deck
STEP = 20.0

def ss(a, b, v): t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t)
def bridge(ways, xz):
    """Puts both carriageways on the deck of the model, cuts them where the deck ends, and returns the line of the deck."""
    a, b = xz(I0[1], I0[0]), xz(I1[1], I1[0]); ang = math.atan2(b[1] - a[1], b[0] - a[0]); c, s = math.cos(ang), math.sin(ang)
    oz = 0.0                                                      # the road runs a few metres north of the origin: the frame is moved onto it
    loc = lambda p: (p[0] * c + p[1] * s, -p[0] * s + p[1] * c - oz); glob = lambda x, z: (x * c - (z + oz) * s, x * s + (z + oz) * c)
    by = {w['id']: w for w in ways}; E = [loc(p) for i in EAST for p in by[i]['pts']]; W = [loc(p) for i in WEST for p in by[i]['pts']][::-1]
    def at(L, x):
        for p, q in zip(L, L[1:]):
            if p[0] <= x <= q[0]: return p[1] + (q[1] - p[1]) * (x - p[0]) / max(1e-6, q[0] - p[0])
        return None
    n0, n1 = math.ceil(max(E[0][0], W[0][0]) / STEP) + 1, math.floor(min(E[-1][0], W[-1][0]) / STEP) - 1; xs = [k * STEP for k in range(n0, n1 + 1)]
    gap = [at(W, x) - at(E, x) for x in xs]; print('deck from', xs[0], 'to', xs[-1], 'm; carriageways', round(min(map(abs, gap)), 1), 'to', round(max(map(abs, gap)), 1), 'm apart; eastbound on side', 'z-' if gap[len(gap) // 2] > 0 else 'z+')
    m = [(at(W, x) + at(E, x)) / 2 for x in xs]
    for _ in range(14): m = [(m[max(0, i - 1)] + 2 * v + m[min(len(m) - 1, i + 1)]) / 4 for i, v in enumerate(m)]
    oz = m[-n0]; m = [(v - oz) * ss(230, 500, abs(x)) for x, v in zip(xs, m)]                         # dead straight between the side piers
    A, B = xs[0], xs[-1]
    def yd(x): y = 8.5 + 27.5 * (1 - ss(90, 1050, abs(x))); y += 4.5 * (1 - ss(A, A + 260, x)); return y + (.3 - y) * ss(B - 420, B, x)
    line = [(x, z, yd(x)) for x, z in zip(xs, m)]
    def off(i, k): p, q = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]; l = math.hypot(q[0] - p[0], q[1] - p[1]); return glob(line[i][0] - (q[1] - p[1]) / l * k, line[i][1] + (q[0] - p[0]) / l * k)
    side = -1 if gap[len(gap) // 2] > 0 else 1; new = []
    for ids, k, name in ((EAST, side, 'E'), (WEST, -side, 'W')):
        first = by[ids[0]]; pts = [off(i, k * LANE) for i in range(len(line))]; nodes = [-(1 + i) - (100000 if name == 'W' else 0) for i in range(len(line))]; Y = [p[2] for p in line]
        if name == 'W': pts, nodes, Y = pts[::-1], nodes[::-1], Y[::-1]
        L = [(n, p) for i in ids for n, p in zip(by[i]['nodes'], by[i]['pts'])]; fwd = 1 if name == 'E' else -1
        inside = lambda p, m_: A - m_ <= loc(p)[0] <= B + m_
        ends = {}
        pre = [q for q in L if (loc(q[1])[0] - (A if fwd > 0 else B)) * fwd < -3]; post = [q for q in L if (loc(q[1])[0] - (B if fwd > 0 else A)) * fwd > 3]
        base = {k_: v for k_, v in first.items()}
        new.append({**base, 'nodes': nodes, 'pts': pts, 'w': 12.5, 'own': 1, 'Y': Y})
        if pre: new.append({**base, 'nodes': [q[0] for q in pre] + nodes[:1], 'pts': [q[1] for q in pre] + pts[:1], 'bridge': False, 'layer': 0})
        if post: new.append({**base, 'nodes': nodes[-1:] + [q[0] for q in post], 'pts': pts[-1:] + [q[1] for q in post], 'bridge': False, 'layer': 0})
    # the motorcycle lanes are part of the same deck: keep only what lies on land
    keep = []
    for w in ways:
        if w['id'] in WEST + EAST: continue
        P = [loc(p) for p in w['pts']]; over = [A <= x <= B and abs(z - m[round((x - A) / STEP)]) < 60 for x, z in P]
        far = [q[0] for q, v in zip(P, over) if v]
        if w['hw'] != 'path' or not far or max(far) - min(far) < 1000: keep.append(w); continue
        i, j = over.index(True), len(over) - over[::-1].index(True)
        for a_, b_ in ((0, i), (j, len(P))):
            if b_ - a_ > 1: keep.append({**w, 'nodes': w['nodes'][a_:b_], 'pts': w['pts'][a_:b_], 'bridge': False, 'layer': 0})
    ways[:] = keep + new
    return {'ang': round(ang, 5), 'oz': round(oz, 2), 'x0': A, 'step': STEP, 'z': [round(p[1], 2) for p in line], 'y': [round(p[2], 2) for p in line]}

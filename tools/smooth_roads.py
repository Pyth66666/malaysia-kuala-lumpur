#!/usr/bin/env python3
"""Round the bends of the streets in data/kl_roads.json: OSM draws a curve with a few corners, a real street has none.

Every original point stays where it is (junctions keep joining); points are added between them on a curve that leaves the straight
line by at most 0.7 m. Corners sharper than 55 degrees are left to the kerb radius of tools/make_streets.py.
The stretches in l / r (metres along the way) move with the new length. Runs once: the file is then marked "smooth".
Usage (from kl3d/, after make_roads3d.py):  python tools/smooth_roads.py
"""
import json, math, sys
F = 'data/kl_roads.json'; J = json.load(open(F, encoding='utf8'))
if J.get('smooth'): sys.exit('already smooth')
FOOT = {'footway', 'path', 'pedestrian', 'steps', 'cycleway', 'track', 'corridor', 'bus_stop'}
W = [w for w in J['ways'] if w['h'] not in FOOT and not w.get('own')]
key = lambda x, z: (round(x * 2), round(z * 2)); ends = {}
def unit(a, b): d = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; return ((b[0] - a[0]) / d, (b[1] - a[1]) / d, d)
pts = lambda w: list(zip(w['p'][::2], w['p'][1::2]))
for w in W:
    P = pts(w)
    if len(P) > 1: ends.setdefault(key(*P[0]), []).append((id(w), 0, unit(P[0], P[1]))); ends.setdefault(key(*P[-1]), []).append((id(w), 1, unit(P[-1], P[-2])))
def cont(w, e, d):                       # the street that carries on past this end: its direction away from here
    P = pts(w); best = None
    for i, s, u in ends.get(key(*P[-1 if e else 0]), ()):
        if i == id(w): continue
        c = -(u[0] * d[0] + u[1] * d[1])
        if c > .82 and (not best or c > best[0]): best = (c, u)
    return best and best[1]
new, added = {}, 0
for w in W:
    P, Y = pts(w), w.get('y'); n = len(P)
    if n < 2: continue
    S = [unit(P[i], P[i + 1]) for i in range(n - 1)]; T = []
    for i in range(n):
        a = S[i - 1] if i else None; b = S[i] if i < n - 1 else None
        if not a: c = cont(w, 0, b); a = c and (-c[0], -c[1], c[2])
        if not b: c = cont(w, 1, (-a[0], -a[1])); b = c
        if not a or not b: T.append(None); continue
        if a[0] * b[0] + a[1] * b[1] < .57: T.append(None); continue
        x, z = a[0] * b[2] + b[0] * a[2], a[1] * b[2] + b[1] * a[2]; q = math.hypot(x, z) or 1; T.append((x / q, z / q))
    Q, V, at, run = [P[0]], [Y[0]] if Y else None, [0.0], 0.0
    for i, (dx, dz, L) in enumerate(S):
        t0, t1 = T[i] or (dx, dz), T[i + 1] or (dx, dz); an = lambda t: abs(math.atan2(dx * t[1] - dz * t[0], dx * t[0] + dz * t[1])); turn = an(t0) + an(t1)
        k = 0 if turn < .1 or L < 4 else min(6, math.ceil(turn / .13), int(L / 2)); C = []
        for j in range(1, k + 1):
            t = j / (k + 1); h1, h2 = t * (1 - t) ** 2 * L, t * t * (t - 1) * L; C.append((h1 * (t0[0] - dx) + h2 * (t1[0] - dx), h1 * (t0[1] - dz) + h2 * (t1[1] - dz), t))
        m = max([math.hypot(a, b) for a, b, _ in C] or [0]); f = min(1, .7 / m) if m else 1; base = Q[-1]
        for a, b, t in C:
            q = (round(P[i][0] + dx * L * t + a * f, 1), round(P[i][1] + dz * L * t + b * f, 1)); Q.append(q); added += 1
            if Y: V.append(round(Y[i] + (Y[i + 1] - Y[i]) * t, 2))
        Q.append(P[i + 1])
        if Y: V.append(Y[i + 1])
        at.append(sum(math.dist(Q[j], Q[j + 1]) for j in range(len(Q) - 1)) if i % 12 == 0 or i == n - 2 or k else at[-1] + L)
    old = [0.0]
    for s in S: old.append(old[-1] + s[2])
    def move(v):
        for i in range(n - 1):
            if v <= old[i + 1]: return round(at[i] + (v - old[i]) / (S[i][2] or 1) * (at[i + 1] - at[i]), 1)
        return round(v - old[-1] + at[-1], 1)
    new[id(w)] = {'p': [c for q in Q for c in q], **({'y': V} if Y else {}), **{s: [move(v) for v in w[s]] for s in 'lr' if s in w}}
for w in W: w.update(new.get(id(w), {}))
J['smooth'] = 1; json.dump(J, open(F, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False); print(len(W), 'streets,', added, 'points added')

#!/usr/bin/env python3
"""Fill in the buildings OSM does not have, from Microsoft Global ML Building Footprints (ODbL) -> data/<city>_extra.json.

Only for cities with a data/<city>_msft.json (Banting). The outlines are real; the use and the number of storeys are worked out
from where a building stands: rows along the main streets and in the shopping area are shoplots, big boxes and anything on
industrial land are factories, the rest are houses. Outlines that overlap an OSM building are dropped, OSM knows better.
Usage (from kl3d/, before pbf_to_scene.py):  python tools/make_footprints.py banting
"""
import json, math, os, sys
import osmium as o
from shapely import STRtree
from shapely.geometry import LineString, Polygon
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cities import CITY, LAT0, LON0, NAME, data
fix = __import__(NAME + '_local')          # hand corrections: tools/<city>_local.py
B = CITY['box']
MA = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0)); MO = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
xz = lambda la, lo: ((lo - LON0) * MO, -(la - LAT0) * MA)
osm, zone, main, minor = [], {}, [], []
class H(o.SimpleHandler):
    def area(self, a):
        t = a.tags; k = 'building' if 'building' in t else t.get('landuse') or ('school' if t.get('amenity') in ('school', 'college', 'hospital') else None)
        if k in ('building', 'retail', 'commercial', 'industrial', 'school'):
            for r in a.outer_rings():
                p = Polygon([xz(n.lat, n.lon) for n in r]).buffer(0)
                (osm if k == 'building' else zone.setdefault(k, [])).append(p)
    def way(self, w):
        h = w.tags.get('highway')
        if h in ('trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'): (main if h in ('trunk', 'primary', 'secondary') else minor).append(LineString([xz(n.lat, n.lon) for n in w.nodes]))
H().apply_file(data('.osm.pbf'), locations=True)
tree, mt, nt = STRtree(osm), STRtree(main), STRtree(main + minor)
near = lambda T, g, d: len(T.query(g, predicate='dwithin', distance=d)) > 0
inz = lambda p, *ks: any(z.contains(p) for k in ks for z in zone.get(k, []))
hsh = lambda x, z: abs(math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
out, drop, cut, split = [], 0, 0, 0
def square(p):                             # the outlines wobble: a nearly rectangular one becomes its rectangle
    r = p.minimum_rotated_rectangle; return r if p.area > .84 * r.area else p
def rows(p):                               # neighbouring shop rows come as one slab: cut it lengthways into rows with a back lane between
    r = list(p.minimum_rotated_rectangle.exterior.coords); a, b, c = r[0], r[1], r[2]
    if math.dist(a, b) < math.dist(b, c): a, b, c = b, c, r[3]
    d = math.dist(b, c); n = round(d / 23)
    if p.area < 900 or d < 31 or n < 2: return [square(p)]
    q = []
    for i in range(n):
        s, t = (i / n * d + (1.4 if i else 0)) / d, ((i + 1) / n * d - (1.4 if i < n - 1 else 0)) / d; v = (c[0] - b[0], c[1] - b[1])
        g = p.intersection(Polygon([(a[0] + v[0]*s, a[1] + v[1]*s), (b[0] + v[0]*s, b[1] + v[1]*s), (b[0] + v[0]*t, b[1] + v[1]*t), (a[0] + v[0]*t, a[1] + v[1]*t)]))
        q += [square(k) for k in getattr(g, 'geoms', [g]) if k.geom_type == 'Polygon' and k.area > 90]
    return q
added = [Polygon(r).buffer(0) for _, _, _, r in fix.ADD]; at = STRtree(added)
for i, b in enumerate(json.load(open(data('_msft.json')))['b']):
    if not any(B[0] <= y <= B[2] and B[1] <= x <= B[3] for x, y in b['o']): continue
    p = Polygon([xz(y, x) for x, y in b['o']]).buffer(0).simplify(.4)
    if p.geom_type != 'Polygon': p = max(p.geoms, key=lambda q: q.area)
    if p.area < 28 or i in fix.DROP or any(added[j].intersection(p).area > .25 * p.area for j in at.query(p, predicate='intersects')): continue
    if any(osm[j].intersection(p).area > .2 * min(p.area, osm[j].area) for j in tree.query(p, predicate='intersects')): drop += 1; continue
    if any((main + minor)[j].intersection(p).length > 5 for j in nt.query(p, predicate='intersects')): cut += 1; continue      # stands across a road: a roof over it, or an outline in the wrong place
    c = p.centroid; a = p.area; r = p.minimum_rotated_rectangle.exterior.coords; e = sorted((math.dist(r[0], r[1]), math.dist(r[1], r[2]))); H1 = hsh(round(c.x / 60), round(c.y / 60)); H2 = hsh(c.x, c.y)
    town = fix.in_town(c.x, c.y) and i not in fix.SHED
    if inz(c, 'school'): t, lv = ('school', 1 + (a > 350) + (a > 350 and H2 > .5))
    elif town and a > 85: t, lv = 'retail', 2 if H1 < .8 or a < 200 else 3
    elif i in fix.SHED or inz(c, 'industrial') or a > 2300: t, lv = 'industrial', 2 + (H2 > .6)
    elif a > 85 and (inz(c, 'retail', 'commercial') or near(mt, p, 26)): t, lv = 'retail', (2 if H1 < .62 else 3) if a > 140 else 1 + (H2 > .4)
    elif a > 1100 and e[0] > 24: t, lv = 'industrial', 2 + (H2 > .6)
    elif a > 260 and e[1] / max(e[0], 1) > 1.8: t, lv = 'terrace', 1 + (H1 > .45)
    else: t, lv = 'house', 1 + (a > 90 and H1 > .55)
    lv = fix.LEVELS.get(i, lv); pieces = rows(p) if town else [square(p)]; split += len(pieces) > 1
    h = {'industrial': 7.5 + 2 * H2, 'retail': lv * 3.4 + .6, 'school': lv * 3.4 + .4}.get(t, lv * 3.05 + .5)
    for k, p in enumerate(pieces):
        out.append({'id': 9_000_000_000 + i + k * 1_000_000, 't': t, 'lv': lv, 'h': round(h + .013, 2), 'a': round(p.area), 'r': fix.ROOF.get(i, 0), 'o': [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords]})
for k, ((t, lv, r, _), p) in enumerate(zip(fix.ADD, added)):
    out.append({'id': 9_900_000_000 + k, 't': t, 'lv': lv, 'h': round({'industrial': 6.5, 'apartments': lv * 3.1 + 1, 'hospital': lv * 3.6 + .5}.get(t, lv * 3.4 + .6) + .013, 2), 'a': round(p.area), 'r': r, 'o': [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords]})
from collections import Counter
json.dump({'source': 'Microsoft Global ML Building Footprints 2026-02-03 (ODbL); use and storeys estimated', 'b': out}, open(data('_extra.json'), 'w'), separators=(',', ':'))
print(len(out), 'added;', drop, 'already in OSM;', cut, 'across a road;', split, 'slabs cut into rows;', len(added), 'by hand;', Counter((d['t'], d['lv']) for d in out).most_common())

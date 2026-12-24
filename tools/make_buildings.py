#!/usr/bin/env python3
"""Extract building footprints + tags from the PBF -> data/kl_buildings.json (one pass, run in the background, ~15 min):
   python -I -X utf8 tools/make_buildings.py
Item: {id, t: building tag, h, mh (min_height), lv, rf (roof shape), rc (roof colour), c (colour), n (name), a (area m2), x, z (centroid), o: [[x,z]...]}
`part: true` for building:part ways. z points SOUTH like everything else in the scene."""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '.'))
from cities import CITY, LAT0, LON0, data
BBOX = CITY['box']
def mpl(lat): return 111132.92 - 559.82*math.cos(2*math.radians(lat)) + 1.175*math.cos(4*math.radians(lat))
def mplon(lat): return 111412.84*math.cos(math.radians(lat)) - 93.5*math.cos(3*math.radians(lat))
MLAT, MLON = mpl(LAT0), mplon(LAT0)
def xy(lat, lon): return (round((lon-LON0)*MLON, 1), round(-(lat-LAT0)*MLAT, 1))
def num(v):
    try: return float(str(v).split(';')[0].replace('m', '').strip())
    except Exception: return None
def area(r):
    s = 0.0
    for i in range(len(r)-1): s += r[i][0]*r[i+1][1] - r[i+1][0]*r[i][1]
    return abs(s)/2
def thin(r, n=40):
    if len(r) <= n: return r
    k = math.ceil(len(r)/n); t = r[::k]
    if t[-1] != r[0]: t.append(r[0])
    return t

class H(o.SimpleHandler):
    def __init__(s): super().__init__(); s.out = []
    def way(s, w):
        t = w.tags
        b = t.get('building'); p = t.get('building:part')
        if not b and not p: return
        try: pts = [(n.lat, n.lon) for n in w.nodes if n.location.valid()]
        except Exception: return
        if len(pts) < 4 or pts[0] != pts[-1]: return
        if not any(BBOX[0] <= a <= BBOX[2] and BBOX[1] <= c <= BBOX[3] for a, c in pts): return
        ring = [xy(a, c) for a, c in pts]; ar = area(ring)
        if ar < 15: return
        d = {'id': w.id, 't': b or p, 'a': round(ar), 'x': round(sum(q[0] for q in ring)/len(ring), 1), 'z': round(sum(q[1] for q in ring)/len(ring), 1), 'o': thin(ring)}
        if p: d['part'] = True
        for k, src in (('h', 'height'), ('mh', 'min_height'), ('lv', 'building:levels')):
            v = num(t.get(src));
            if v is not None: d[k] = v
        for k, src in (('rf', 'roof:shape'), ('rc', 'roof:colour'), ('c', 'building:colour'), ('n', 'name'), ('am', 'amenity'), ('sh', 'shop'), ('rl', 'religion'), ('rm', 'roof:material')):
            if t.get(src): d[k] = t.get(src)
        s.out.append(d)
h = H(); h.apply_file(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', data('.osm.pbf')), locations=True)
extra = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', data('_extra.json'))
if os.path.exists(extra):               # outlines OSM does not have (tools/make_footprints.py)
    for b in json.load(open(extra))['b']:
        r = b['o'][:-1]; h.out.append({'id': b['id'], 't': b['t'], 'a': b['a'], 'x': round(sum(q[0] for q in r)/len(r), 1), 'z': round(sum(q[1] for q in r)/len(r), 1), 'o': [[round(x, 1), round(z, 1)] for x, z in b['o']], 'h': b['h'], 'lv': b['lv']})
from collections import Counter
print('buildings', len(h.out), Counter(d['t'] for d in h.out).most_common(14), 'parts', sum(1 for d in h.out if d.get('part')))
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', data('_buildings.json'))
json.dump({'origin': [LAT0, LON0], 'b': h.out}, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print('wrote', out, os.path.getsize(out)//1024, 'KB')

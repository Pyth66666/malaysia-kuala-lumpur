#!/usr/bin/env python3
"""KLCC Park, thing by thing, from the PBF -> landmarks/klccpark_data.js:   python -X utf8 tools/make_klccpark.py [--list]
Metres from KLCC, x east, z south, like everything else in the scene."""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cities import LAT0, LON0, data
MA = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0)); MO = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
f = lambda n: (round((n.lon-LON0)*MO, 1), round(-(n.lat-LAT0)*MA, 1))
def inside(x, z, r):
    on = False; j = len(r)-1
    for k in range(len(r)):
        if (r[k][1] > z) != (r[j][1] > z) and x < (r[j][0]-r[k][0])*(z-r[k][1])/(r[j][1]-r[k][1])+r[k][0]: on = not on
        j = k
    return on
N, W, A = [], [], []
for x in o.FileProcessor(data('.osm.pbf') if callable(data) else 'data/kl.osm.pbf').with_locations().with_areas():
    t = dict(x.tags)
    if not t: continue
    if x.is_node():
        p = f(x.location)
        if 0 < p[0] < 760 and 20 < p[1] < 460: N.append((x.id, t, p))
    elif x.is_way():
        try: P = [f(n.location) for n in x.nodes]
        except Exception: continue
        if any(0 < p[0] < 760 and 20 < p[1] < 460 for p in P): W.append((x.id, t, P))
    elif x.is_area():
        for r in x.outer_rings():
            P = [f(n.location) for n in r]
            if any(0 < p[0] < 760 and 20 < p[1] < 460 for p in P): A.append((x.orig_id(), t, P, [[f(n.location) for n in i] for i in x.inner_rings(r)]))
park = next(P for i, t, P in W if i == 10590000); IN = lambda p: inside(*p, park); most = lambda P: sum(map(IN, P)) * 2 > len(P)
if '--list' in sys.argv:
    for i, t, P, H in A:
        if most(P): print(i, len(P), len(H), round(sum(p[0] for p in P)/len(P)), round(sum(p[1] for p in P)/len(P)), {k: v for k, v in t.items() if not k.startswith('name:')})
    sys.exit()
flat = lambda P: [round(v, 1) for p in P for v in p]
area = lambda *k: [[flat(P)] + [flat(h) for h in H] for i, t, P, H in A if most(P) and any(t.get(a) == b for a, b in k)]
D = {'park': flat(park), 'wood': area(('natural', 'wood')), 'lake': [[flat(P)] + [flat(h) for h in H] for i, t, P, H in A if most(P) and t.get('natural') == 'water' and t.get('water') not in ('pool', 'pond')],
  'pond': [[flat(P)] for i, t, P, H in A if most(P) and t.get('water') == 'pond'], 'pool': [[flat(P)] for i, t, P, H in A if most(P) and (t.get('water') == 'pool' or t.get('leisure') == 'swimming_pool')],
  'play': area(('leisure', 'playground')), 'plaza': [[flat(P)] for i, t, P, H in A if (most(P) or i in (1512148266, 1237772913, 659538472)) and t.get('highway') == 'pedestrian'], 'islet': area(('place', 'islet')),
  'track': flat(next(P for i, t, P in W if i == 1119103554)), 'wall': [flat(P) for i, t, P in W if t.get('barrier') == 'wall' and most(P)],
  'path': [[t.get('highway'), 1 if t.get('bridge') else 0, 1 if t.get('covered') == 'yes' else 0, flat(P)] for i, t, P in W if t.get('highway') in ('footway', 'path', 'steps', 'pedestrian') and t.get('area') != 'yes' and not t.get('tunnel') and int(t.get('layer', 0)) >= 0 and any(map(IN, P))],
  'shed': [[t.get('name', ''), flat(P)] for i, t, P, H in A if most(P) and (t.get('building') or t.get('amenity') == 'shelter') and i not in (23034402,)],
  'mosque': next(flat(P) for i, t, P, H in A if i == 659540014)}
pts = lambda *k: [v for i, t, p in N if IN(p) and any(t.get(a) == b for a, b in k) for v in p]
D |= {'tree': pts(('natural', 'tree')), 'bench': pts(('amenity', 'bench')), 'bin': pts(('amenity', 'waste_basket')), 'shelter': pts(('amenity', 'shelter')), 'tap': pts(('amenity', 'drinking_water')), 'post': pts(('emergency', 'phone'))}
with open('landmarks/klccpark_data.js', 'w', encoding='utf8') as h:
    h.write('// KLCC Park from OpenStreetMap (tools/make_klccpark.py). Rings and lines are flat lists x, z, x, z ...\nexport const PARK = ' + json.dumps(D, separators=(',', ':'), ensure_ascii=False) + ';\n')
print({k: len(v) for k, v in D.items()}, os.path.getsize('landmarks/klccpark_data.js'))

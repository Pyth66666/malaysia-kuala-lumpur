#!/usr/bin/env python3
"""Dataran Merdeka's garden pieces from the PBF -> landmarks/padang_data.js:   python -X utf8 tools/make_padang.py"""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cities import LAT0, LON0
MA = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0)); MO = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
f = lambda n: (round((n.lon-LON0)*MO, 1), round(-(n.lat-LAT0)*MA, 1))
box = lambda p: -2140 < p[0] < -1935 and 880 < p[1] < 1170
D = {k: [] for k in ('shrub', 'planter', 'steps', 'wall', 'bench', 'grass', 'kiosk', 'column')}; ONE = {472294492: 'pergola', 588318313: 'pool', 472294489: 'jets', 472294476: 'club', 847873104: 'stair', 845392957: 'pole', 1464489729: 'pond', 589533432: 'bed'}
KIOSK = {1464912455, 1464912456, 1464912457, 1464912458, 1464912459, 1464912460, 1464912461, 847907531, 847952894}; SHADE = {472294490, 472294491}; D['shade'] = []
for x in o.FileProcessor('data/kl.osm.pbf').with_locations().with_areas():
    if not x.is_area(): continue
    t = dict(x.tags); i = x.orig_id()
    for r in x.outer_rings():
        P = [f(n.location) for n in r]; c = [round(sum(p[k] for p in P[:-1])/(len(P)-1), 1) for k in (0, 1)]
        if not box(c): continue
        F = [v for p in P for v in p]
        if i in ONE: D[ONE[i]] = F
        elif i in KIOSK: D['kiosk'].append(F)
        elif i in SHADE: D['shade'] += c
        elif t.get('natural') in ('shrubbery', 'scrub'): D['shrub'].append(F)
        elif t.get('man_made') == 'planter': D['planter'].append(F)
        elif t.get('area:highway') == 'steps': D['steps'].append(F)
        elif t.get('barrier') == 'wall': D['wall'].append(F)
        elif t.get('amenity') == 'bench' and len(P) < 9: D['bench'].append(F)
        elif t.get('landuse') == 'grass' and len(P) < 9: D['grass'].append(F)
        elif t.get('building:part') == 'column' and c[1] < 905: D['column'] += c
with open('landmarks/padang_data.js', 'w', encoding='utf8') as h: h.write('// Dataran Merdeka from OpenStreetMap (tools/make_padang.py). Rings are flat lists x, z, x, z ...\nexport const P = ' + json.dumps(D, separators=(',', ':')) + ';\n')
print({k: len(v) for k, v in D.items()})

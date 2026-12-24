#!/usr/bin/env python3
"""Forest and woodland outlines (landuse=forest, natural=wood) -> data/kl_woods.json, so they can be planted densely.
Usage (from kl3d/):  python tools/make_woods.py   (needs data/kl.osm.pbf from make_clip.py)"""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '.'))
from cities import CITY, LAT0, LON0, data
BB = CITY['box']
MA = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0)); MO = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
out = []
class H(o.SimpleHandler):
    def area(self, a):
        t = a.tags
        palm = CITY.get('flat') and t.get('landuse') == 'orchard'           # oil palm plantations
        if not palm and t.get('landuse') != 'forest' and t.get('natural') != 'wood': return
        for r in a.outer_rings():
            p = [(n.lat, n.lon) for n in r]
            if any(BB[0] <= y <= BB[2] and BB[1] <= x <= BB[3] for y, x in p):
                out.append({**({'k': 'oil'} if palm else {}), 'n': t.get('name', ''), 'p': [round(v, 1) for y, x in p for v in ((x - LON0) * MO, -(y - LAT0) * MA)]})
H().apply_file(data('.osm.pbf'), locations=True)
json.dump({'source': 'OpenStreetMap', 'woods': out}, open(data('_woods.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'woods:', sorted({w['n'] for w in out if w['n']}))

#!/usr/bin/env python3
"""Forest and woodland outlines (landuse=forest, natural=wood) -> data/kl_woods.json, so they can be planted densely.
Usage (from kl3d/):  python tools/make_woods.py   (needs data/kl.osm.pbf from make_clip.py)"""
import json, math
import osmium as o
LAT0, LON0, BB = 3.1578, 101.7117, (3.1280, 101.6750, 3.1700, 101.7320)
MA = 111132.92 - 559.82*math.cos(2*math.radians(LAT0)) + 1.175*math.cos(4*math.radians(LAT0)); MO = 111412.84*math.cos(math.radians(LAT0)) - 93.5*math.cos(3*math.radians(LAT0))
out = []
class H(o.SimpleHandler):
    def area(self, a):
        t = a.tags
        if t.get('landuse') != 'forest' and t.get('natural') != 'wood': return
        for r in a.outer_rings():
            p = [(n.lat, n.lon) for n in r]
            if any(BB[0] <= y <= BB[2] and BB[1] <= x <= BB[3] for y, x in p):
                out.append({'n': t.get('name', ''), 'p': [round(v, 1) for y, x in p for v in ((x - LON0) * MO, -(y - LAT0) * MA)]})
H().apply_file('data/kl.osm.pbf', locations=True)
json.dump({'source': 'OpenStreetMap', 'woods': out}, open('data/kl_woods.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print(len(out), 'woods:', sorted({w['n'] for w in out if w['n']}))

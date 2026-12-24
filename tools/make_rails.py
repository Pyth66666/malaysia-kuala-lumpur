#!/usr/bin/env python3
"""Rail lines with their type and level, from OSM -> data/kl_rails.json.

Each line: t type (monorail | light_rail | subway | rail), l level (1 elevated, 0 surface, -1 tunnel), n name,
p [x, z, ...] metres from KLCC. Elevated or not comes from the bridge / tunnel / layer tags.

Usage (from kl3d/):  python tools/make_rails.py
"""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '.'))
from cities import CITY, LAT0, LON0, data
BB = CITY.get('rails', CITY['box'])
def mpl(a): return 111132.92 - 559.82*math.cos(2*math.radians(a)) + 1.175*math.cos(4*math.radians(a))
def mplon(a): return 111412.84*math.cos(math.radians(a)) - 93.5*math.cos(3*math.radians(a))
MA, MO = mpl(LAT0), mplon(LAT0)
PBF = sys.argv[1] if len(sys.argv) > 1 else data('.osm.pbf')
KEEP = {'monorail', 'light_rail', 'subway', 'rail'}
ways, need = [], set()
for w in o.FileProcessor(PBF, o.osm.WAY).with_filter(o.filter.KeyFilter('railway')):       # ways only: skips the big node section
    t = dict(w.tags)
    if t.get('railway') not in KEEP or t.get('service') in ('yard', 'siding', 'spur'): continue
    r = [n.ref for n in w.nodes]; ways.append((w.id, t, r)); need.update(r)
print(len(ways), 'rail ways in the file', flush=True)
loc = {}
for n in o.FileProcessor(PBF, o.osm.NODE).with_filter(o.filter.IdFilter(need)):
    a, b = n.location.lat, n.location.lon
    if BB[0] - .02 <= a <= BB[2] + .02 and BB[1] - .02 <= b <= BB[3] + .02: loc[n.id] = (a, b)
out = []
for i, t, r in ways:
    pts = [loc[k] for k in r if k in loc]
    if len(pts) < 2 or not any(BB[0] <= a <= BB[2] and BB[1] <= b <= BB[3] for a, b in pts): continue
    try: lay = int(float(t.get('layer', '0').split(';')[0]))
    except ValueError: lay = 0
    k = t['railway']; tun = t.get('tunnel', 'no') != 'no' or (lay < 0 and k != 'monorail'); up = t.get('bridge', 'no') != 'no' or t.get('embankment') == 'yes' or lay > 0 or k == 'monorail'
    out.append({'id': i, 't': k, 'l': -1 if tun else 1 if up else 0, 'n': t.get('name', ''), 'p': [round(v, 1) for a, b in pts for v in ((b - LON0) * MO, -(a - LAT0) * MA)]})
json.dump({'source': 'OpenStreetMap railway ways', 'lines': out}, open(data('_rails.json'), 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
import collections; print(len(out), 'lines:', dict(collections.Counter((w['t'], w['l']) for w in out)))

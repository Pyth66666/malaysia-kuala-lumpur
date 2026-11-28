#!/usr/bin/env python3
"""Extract game places from the Malaysia PBF -> data/kl_places.json. One pass; run in the background (~15 min):
   python -I -X utf8 tools/make_places.py
Each item: {k: kind, id: 'n123'|'w123', x, z, name, tags, o: outline [[x,z]...] (ways only)}"""
import json, math, os, sys
import osmium as o
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
LAT0, LON0 = 3.1578, 101.7117
BBOX = (3.1280, 101.6750, 3.1700, 101.7150)
def mpl(lat): return 111132.92 - 559.82*math.cos(2*math.radians(lat)) + 1.175*math.cos(4*math.radians(lat))
def mplon(lat): return 111412.84*math.cos(math.radians(lat)) - 93.5*math.cos(3*math.radians(lat))
MLAT, MLON = mpl(LAT0), mplon(LAT0)
def xy(lat, lon): return (round((lon-LON0)*MLON, 1), round(-(lat-LAT0)*MLAT, 1))   # z points SOUTH
def inb(lat, lon): return BBOX[0] <= lat <= BBOX[2] and BBOX[1] <= lon <= BBOX[3]
KEEP = ('name','name:en','name:ms','amenity','shop','tourism','building','railway','station','public_transport','highway',
        'emergency','healthcare','operator','cuisine','level','height','building:levels','opening_hours','wheelchair','crossing','bus','network','ref','landuse')

def kind(t):
    a = t.get('amenity'); h = t.get('highway'); r = t.get('railway'); pt = t.get('public_transport')
    if a == 'hospital': return 'hospital'
    if a in ('clinic','doctors'): return 'clinic'
    if a in ('restaurant','fast_food','food_court','cafe') : return 'food'
    if a == 'marketplace': return 'market'
    if a == 'taxi' or t.get('amenity') == 'ride_hailing': return 'taxi'
    if h == 'traffic_signals': return 'signal'
    if h == 'crossing': return 'crossing'
    if h == 'bus_stop' or (pt == 'platform' and t.get('bus') == 'yes'): return 'busstop'
    if r in ('station','halt','stop','subway_entrance') or t.get('station') in ('light_rail','subway','monorail'): return 'station'
    if t.get('building') in ('train_station',) : return 'station'
    if t.get('tourism') in ('attraction','hotel') and t.get('name'): return 'poi'
    if t.get('shop') and t.get('name'): return 'shop'
    if t.get('highway') == 'pedestrian' and t.get('name'): return 'pedway'
    return None

class H(o.SimpleHandler):
    def __init__(s): super().__init__(); s.out = []; s.n = 0
    def node(s, n):
        s.n += 1
        if not n.location.valid() or not inb(n.location.lat, n.location.lon): return
        t = {x.k: x.v for x in n.tags}
        if not t: return
        k = kind(t)
        if not k or k in ('pedway',): return
        x, z = xy(n.location.lat, n.location.lon)
        s.out.append({'k': k, 'id': f'n{n.id}', 'x': x, 'z': z, 'name': t.get('name',''), 'tags': {a: t[a] for a in KEEP if a in t}})
    def way(s, w):
        t = {x.k: x.v for x in w.tags}
        if not t: return
        k = kind(t)
        if not k or k in ('signal','crossing','busstop'): return
        if k == 'pedway' or (k in ('food','shop','poi') and 'building' not in t and 'name' not in t): pass
        try:
            pts = [(n.lat, n.lon) for n in w.nodes if n.location.valid()]
        except Exception: return
        if len(pts) < 2 or not any(inb(a, b) for a, b in pts): return
        o_ = [xy(a, b) for a, b in pts]
        cx = round(sum(p[0] for p in o_)/len(o_), 1); cz = round(sum(p[1] for p in o_)/len(o_), 1)
        s.out.append({'k': k, 'id': f'w{w.id}', 'x': cx, 'z': cz, 'name': t.get('name',''), 'tags': {a: t[a] for a in KEEP if a in t}, 'o': o_ if k not in ('pedway',) or len(o_) < 400 else o_[::2]})

h = H(); pbf = os.path.join(os.path.dirname(__file__), '..', 'data', 'malaysia-singapore-brunei.osm.pbf')
h.apply_file(pbf, locations=True)
from collections import Counter
c = Counter(p['k'] for p in h.out); print('nodes scanned', h.n, dict(c))
out = os.path.join(os.path.dirname(__file__), '..', 'data', 'kl_places.json')
json.dump({'origin': [LAT0, LON0], 'places': h.out}, open(out, 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
print('wrote', out, os.path.getsize(out)//1024, 'KB')

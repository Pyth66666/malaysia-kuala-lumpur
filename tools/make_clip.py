#!/usr/bin/env python3
"""Cut a small extract of one city out of the country PBF, so the other tools run in seconds instead of ~15 minutes each.

Keeps every node, way and multipolygon relation that touches the box, with complete geometry.
Usage (from kl3d/):  python tools/make_clip.py [kl|banting]   -> data/<city>.osm.pbf (not in git)
"""
import os, sys, time
import osmium as o
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cities import CITY, data
SRC, DST, BB = 'data/malaysia-singapore-brunei.osm.pbf', data('.osm.pbf'), CITY['clip']
t0 = time.time(); say = lambda *a: print(f'{time.time()-t0:5.0f}s', *a, flush=True)
inside, tagged = set(), set()
for n in o.FileProcessor(SRC, o.osm.NODE):
    l = n.location
    if BB[1] <= l.lon <= BB[3] and BB[0] <= l.lat <= BB[2]:
        inside.add(n.id)
        if len(n.tags): tagged.add(n.id)
say(len(inside), 'nodes in the box')
ways = set()
for w in o.FileProcessor(SRC, o.osm.WAY):
    for r in w.nodes:
        if r.ref in inside: ways.add(w.id); break
say(len(ways), 'ways')
rels, extra = set(), set()
for r in o.FileProcessor(SRC, o.osm.RELATION).with_filter(o.filter.TagFilter(('type', 'multipolygon'))):
    m = [x.ref for x in r.members if x.type == 'w']
    if any(x in ways for x in m) and len(m) < 400: rels.add(r.id); extra.update(m)
ways |= extra; say(len(rels), 'multipolygons')
need = set(tagged)
for w in o.FileProcessor(SRC, o.osm.WAY).with_filter(o.filter.IdFilter(ways)): need.update(x.ref for x in w.nodes)
if os.path.exists(DST): os.remove(DST)
with o.SimpleWriter(DST) as W:
    for kind, ids in ((o.osm.NODE, need), (o.osm.WAY, ways), (o.osm.RELATION, rels)):
        for x in o.FileProcessor(SRC, kind).with_filter(o.filter.IdFilter(ids)): W.add(x)
say('wrote', DST, os.path.getsize(DST) // 1024, 'KB')

#!/usr/bin/env python3
"""Pack the generated scene for the web: data/kl_scene.bin + kl_terrain.bin -> data/kl_city.bin (small, exact).

Buildings are stored as outlines (centimetres, delta coded) with a height and the roof triangles as corner numbers; the page
rebuilds the walls. Land areas are triangles in centimetres. Terrain is 16-bit centimetres. The unused flat roads are left out.
Checks itself: the unpacked building triangles must equal the originals.

Layout: uint32 header length, JSON header {name: [type, byte offset, count]}, then the arrays (little endian, 4-byte aligned).
Usage (from kl3d/, after pbf_to_scene.py and make_terrain.py):  python tools/pack_city.py
"""
import gzip, json, os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '.'))
from cities import CITY, LAT0, LON0, data
m = json.load(open(data('_scene_meta.json'))); raw = open(data('_scene.bin'), 'rb').read()
def arr(k): i = m['arrays'][k]; return np.frombuffer(raw, np.float32, i['byteLength'] // 4, i['byteOffset']).reshape(-1, 3, 3)
cm = lambda a: np.rint(a.astype(np.float64) * 100).astype(np.int64)
B, C = cm(arr('buildings')), arr('buildings_c')
flat = (B[:, 0, 1] == B[:, 1, 1]) & (B[:, 1, 1] == B[:, 2, 1]) & (B[:, 0, 1] > 1)
num, hgt, dx, dz, nroof, roof = [], [], [], [], [], []
t, n, px, pz, order = 0, len(B), 0, 0, []
while t < n:
    assert not flat[t]; ring = [(B[t, 0, 0], B[t, 0, 2])]; t0 = t; h = B[t, 2, 1]
    while t < n and not flat[t] and (B[t, 0, 0], B[t, 0, 2]) == ring[-1]:
        ring.append((B[t, 1, 0], B[t, 1, 2])); t += 2
        if ring[-1] == ring[0]: break
    at = {}
    for i, p in enumerate(ring): at.setdefault(p, i)
    r = []
    while t < n and flat[t]: r += [at[(B[t, k, 0], B[t, k, 2])] for k in range(3)]; t += 1
    num.append(len(ring)); hgt.append(int(h) * 2 + int(C[t0, 0, 2] >= C[t0, 0, 0])); nroof.append(len(r) // 3); roof += r
    for x, z in ring: dx.append(x - px); dz.append(z - pz); px, pz = x, z
print(len(num), 'buildings', len(dx), 'corners', len(roof) // 3, 'roof triangles')
# --- check: unpack and compare
x, z, i, j, k = np.cumsum(dx), np.cumsum(dz), 0, 0, 0; tri = []
for q in range(len(num)):
    X, Z, h = x[i:i + num[q]], z[i:i + num[q]], hgt[q] >> 1
    for a in range(num[q] - 1): p1, p2 = (X[a], Z[a]), (X[a + 1], Z[a + 1]); tri += [[(p1[0], 0, p1[1]), (p2[0], 0, p2[1]), (p2[0], h, p2[1])], [(p1[0], 0, p1[1]), (p2[0], h, p2[1]), (p1[0], h, p1[1])]]
    for a in range(nroof[q]): tri.append([(X[v], h, Z[v]) for v in roof[k + a * 3:k + a * 3 + 3]])
    i += num[q]; k += nroof[q] * 3
assert np.array_equal(np.array(tri), B), 'unpacked buildings differ from the originals'; print('check: identical to the original', len(B), 'triangles')
T = json.load(open(data('_terrain.json'))); H = np.fromfile(data('_terrain.bin'), np.float32).reshape(T['nz'], T['nx']); Hc = np.rint(H * 100).astype(np.int32); assert abs(Hc).max() < 32000
dh = np.diff(Hc, axis=1, prepend=0); dh[:, 0] = np.diff(Hc[:, 0], prepend=0)
out = {'num': np.array(nroof and num, np.uint16), 'hgt': np.array(hgt, np.uint32), 'nroof': np.array(nroof, np.uint16), 'dx': np.array(dx, np.int32), 'dz': np.array(dz, np.int32), 'roof': np.array(roof, np.uint16), 'terrain': dh.astype(np.int16).ravel()}
if 'sea' in m: T['sea'] = m['sea']
if 'kinds' in m: assert len(m['kinds']) == len(num), (len(m['kinds']), len(num)); out['kind'] = np.array(m['kinds'], np.uint8)
for k in ('green', 'water', 'bare', 'paved', 'tarmac'):
    if k not in m['arrays']: continue
    a = cm(arr(k))[:, :, [0, 2]].reshape(-1, 2); out[k] = np.diff(a, axis=0, prepend=0).astype(np.int32).ravel()
head, blob = {'grid': T}, b''
for k, a in out.items():
    blob += b'\0' * (-len(blob) % 4); head[k] = [str(a.dtype), len(blob), int(a.size)]; blob += a.tobytes()
H_ = json.dumps(head, separators=(',', ':')).encode(); H_ += b' ' * (-len(H_) % 4)
blob_ = np.uint32(len(H_)).tobytes() + H_ + blob; open(data('_city.bin'), 'wb').write(blob_)
print(data('_city.bin'), len(blob_) // 1024, 'KB,', len(gzip.compress(blob_, 6)) // 1024, 'KB compressed (was', len(gzip.compress(raw, 6)) // 1024 + len(gzip.compress(H.tobytes(), 6)) // 1024, 'KB)')

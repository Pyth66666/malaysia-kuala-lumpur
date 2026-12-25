#!/usr/bin/env python3
"""Make data/<city>_city.pk, the small download, from data/<city>_city.bin (about a third of the size, same numbers).

Differences are written as unsigned (zigzag) numbers, corner pairs as all x then all z, each number split into byte planes, and the
whole thing is gzipped. index.html undoes it; a browser without DecompressionStream loads the .bin instead.
Layout after gunzip: uint32 header length, JSON {name: [type, byte offset, count, zigzag, pairs]}, then the planes. Checks itself.
Usage (from kl3d/, after pack_city.py):  python tools/squeeze_city.py [city ...]
"""
import gzip, json, struct, sys
import numpy as np
PAIRS = {'green', 'water', 'bare', 'paved', 'tarmac'}
for city in sys.argv[1:] or ['kl', 'banting', 'penang']:
    raw = open(f'data/{city}_city.bin', 'rb').read(); hl = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + hl]); out, blob, back = {'grid': head.pop('grid')}, b'', {}
    for k, (t, o, n) in head.items():
        a = np.frombuffer(raw, t, n, 4 + hl + o); s = a.dtype.itemsize; zz = a.dtype.kind == 'i'; u = a
        if zz: w = a.astype(np.int64); u = ((w << 1) ^ (w >> 63)).astype(f'u{s}')
        if k in PAIRS: u = u.reshape(-1, 2).T.ravel()
        out[k] = [t, len(blob), n, int(zz), int(k in PAIRS)]; back[k] = a
        blob += np.frombuffer(u.tobytes(), np.uint8).reshape(-1, s).T.tobytes()
    for k, (t, o, n, zz, pr) in list(out.items())[1:]:                      # check: undo it as the page does
        s = np.dtype(t).itemsize; u = sum(np.frombuffer(blob, np.uint8, n, o + n * i).astype(np.int64) << (8 * i) for i in range(s))
        if pr: u = u.reshape(2, -1).T.ravel()
        if zz: u = (u >> 1) ^ -(u & 1)
        assert np.array_equal(u, back[k]), k
    h = json.dumps(out, separators=(',', ':')).encode(); z = gzip.compress(struct.pack('<I', len(h)) + h + blob, 9, mtime=0); open(f'data/{city}_city.pk', 'wb').write(z)
    print(f'data/{city}_city.pk', len(z), 'bytes, was', len(raw), '- check: identical')

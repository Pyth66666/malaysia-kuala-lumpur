#!/usr/bin/env python3
"""List every module Kuala Lumpur needs in index.html (between the PRELOAD marks), so the browser fetches them all at once
instead of finding them one import at a time. Run after adding or removing a file:  python tools/preload.py   (--check only compares)
"""
import os, re, sys
s = open('index.html', encoding='utf8', newline='').read(); seen, q = set(), ['index.html', 'landmarks/kl.js', 'game/city.js']
while q:
    f = q.pop(); t = open(f, encoding='utf8').read()
    if f != 'index.html': seen.add(f)
    for m in re.findall(r"""(?:\bfrom|\bimport)\s*\(?\s*['"](\.[^'"]+\.js)['"]""", t):
        g = os.path.normpath(os.path.join(os.path.dirname(f), m)).replace('\\', '/')
        if g not in seen and g not in q: q.append(g)
new = "/*PRELOAD*/'" + ' '.join(sorted(f[:-3] for f in seen)) + "'/*END*/"; old = re.search(r'/\*PRELOAD\*/.*?/\*END\*/', s, re.S).group(0)
if '--check' in sys.argv: print('ok' if old == new else 'OUT OF DATE: run python tools/preload.py'); sys.exit(old != new)
open('index.html', 'w', encoding='utf8', newline='').write(s.replace(old, new)); print(len(seen), 'modules listed')

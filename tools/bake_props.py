# The textures of tools/bake_props.mjs: colour, normal, roughness and metal of every model on shared sheets (a small colour sheet for phones).
import sys, json, struct, io
from PIL import Image
src, cells, N = sys.argv[1], json.loads(sys.argv[2]), int(sys.argv[3]); C = 512; S = {k: Image.new('RGB', (N * C, N * C), c) for k, c in (('col', (90, 86, 80)), ('nor', (128, 128, 255)), ('orm', (255, 200, 0)))}
for f, x, y, k in cells:
    b = open(f'{src}/{f}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; m = j['materials'][0]; p = m['pbrMetallicRoughness']
    for key, t in (('col', p.get('baseColorTexture')), ('nor', m.get('normalTexture')), ('orm', p.get('metallicRoughnessTexture'))):
        if not t: print('no', key, f); continue
        v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; o = v.get('byteOffset', 0); S[key].paste(Image.open(io.BytesIO(B[o:o + v['byteLength']])).convert('RGB').resize((C * k, C * k), Image.LANCZOS), (x * C, y * C))
def save(i, name, q): i.save(f'kaiju/models/{name}.webp', quality=q, method=6); import os; print(name, i.size, os.path.getsize(f'kaiju/models/{name}.webp') // 1024, 'KB')
save(S['col'], 'street_col', 80); save(S['nor'].resize((N * 384, N * 384), Image.LANCZOS), 'street_nor', 80); save(S['orm'].resize((N * 256, N * 256), Image.LANCZOS), 'street_orm', 75); save(S['col'].resize((N * 256, N * 256), Image.LANCZOS), 'street_col_s', 74)

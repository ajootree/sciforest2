# 원본 그림(assets/items, assets/habitats의 PNG)을 게임용 작은 WebP로 줄여
# src/art.js(ART_DATA)로 묶습니다. build.sh가 자동으로 부릅니다.
import base64, glob, io, os, json
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..')
SIZE = {'items': 512, 'habitats': 384}
cache = os.path.join(root, 'assets', 'web')
os.makedirs(cache, exist_ok=True)
data = {}
for sub, px in SIZE.items():
    for f in sorted(glob.glob(os.path.join(root, 'assets', sub, '*.png'))):
        id_ = os.path.basename(f)[:-4]
        size = 384 if id_.startswith('t_') else px
        out = os.path.join(cache, id_ + '.webp')
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(f):
            im = Image.open(f).convert('RGBA')
            im = im.resize((size, size), Image.LANCZOS)
            im.save(out, 'WEBP', quality=82, method=6)
        data[id_] = 'data:image/webp;base64,' + base64.b64encode(open(out, 'rb').read()).decode()
with open(os.path.join(root, 'src', 'art.js'), 'w') as fo:
    fo.write('// tools/pack_art.py가 만든 파일 (직접 고치지 마세요)\nconst ART_DATA = ' + json.dumps(data) + ';\n')
print(f'art: {len(data)}개, {sum(len(v) for v in data.values())//1024} KB')

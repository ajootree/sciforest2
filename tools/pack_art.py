# 원본 그림(assets/items, assets/habitats의 PNG)을 게임용 작은 WebP로 줄여
# src/art.js(ART_DATA)로 묶습니다. build.sh가 자동으로 부릅니다.
import base64, glob, io, os, json
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..')
SIZE = {'items': 512, 'habitats': 384, 'icons': 160, 'animals': 192, 'fx': 256}
cache = os.path.join(root, 'assets', 'web')
os.makedirs(cache, exist_ok=True)
data = {}
dims = {}
for sub, px in SIZE.items():
    for f in sorted(glob.glob(os.path.join(root, 'assets', sub, '*.png'))):
        id_ = os.path.basename(f)[:-4]
        size = 384 if id_.startswith('t_') else px
        out = os.path.join(cache, id_ + '.webp')
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(f):
            im = Image.open(f).convert('RGBA')
            if not id_.startswith('lux_'):  # 받침 없는 그림: 빈 테두리를 잘라 물체만 남김
                bb = im.getchannel('A').point(lambda a: 255 if a > 10 else 0).getbbox()
                if bb: im = im.crop(bb)
            k = size / max(im.size)
            im = im.resize((max(1, round(im.width*k)), max(1, round(im.height*k))), Image.LANCZOS)
            im.save(out, 'WEBP', quality=82, method=6)
        dims[id_] = list(Image.open(out).size)
        data[id_] = 'data:image/webp;base64,' + base64.b64encode(open(out, 'rb').read()).decode()
with open(os.path.join(root, 'src', 'art.js'), 'w') as fo:
    fo.write('// tools/pack_art.py가 만든 파일 (직접 고치지 마세요)\nconst ART_DATA = ' + json.dumps(data) + ';\nconst ART_DIM = ' + json.dumps(dims) + ';\n')
print(f'art: {len(data)}개, {sum(len(v) for v in data.values())//1024} KB')

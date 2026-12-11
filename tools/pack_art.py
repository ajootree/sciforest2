# 원본 그림(assets/ 아래 PNG·JPG)을 게임용 작은 WebP로 줄여 src/art.js(ART_DATA)로 묶습니다.
# build.sh가 자동으로 부릅니다. 그래서 index.html 파일 하나에 그림이 모두 들어가요.
import base64, glob, io, os, json
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..')
cache = os.path.join(root, 'assets', 'web')
os.makedirs(cache, exist_ok=True)

# (폴더, 파일 패턴, 긴 변 크기, 빈 테두리 자르기, 품질, 키 앞에 붙일 말)
JOBS = [
    ('items', '*.png', 512, True, 82, ''),
    ('habitats', '*.png', 384, True, 82, ''),
    ('icons', '*.png', 160, True, 82, ''),
    ('animals', '*.png', 160, True, 82, ''),
    ('fx', '*.png', 256, True, 82, ''),
    ('tiles', '[!t]*.png', 128, False, 85, ''),
    ('tiles', 'tile_*.png', 128, False, 85, ''),
    ('tiles', 'tex_*.png', 512, False, 80, ''),
    ('map', 'map_bg.png', 1600, False, 74, ''),
    ('map', 'map_[!b]*.png', 300, True, 80, ''),
    ('bg', '*.jpg', 1280, False, 70, ''),
    ('story', '*.png', 640, False, 78, 'story/'),
    ('story', '*.jpg', 1280, False, 68, 'story/'),
]
data, dims = {}, {}
for sub, pat, px, crop, q, pre in JOBS:
    for f in sorted(glob.glob(os.path.join(root, 'assets', sub, pat))):
        name = os.path.basename(f)
        id_ = pre + os.path.splitext(name)[0] if not pre else pre + name
        if id_.startswith('t_') and sub == 'items': size = 384
        else: size = px
        out = os.path.join(cache, id_.replace('/', '__') + '.webp')
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(f):
            im = Image.open(f)
            im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
            if crop and not id_.startswith('lux_') and not id_.startswith('windmill_') and im.mode == 'RGBA':
                bb = im.getchannel('A').point(lambda a: 255 if a > 10 else 0).getbbox()
                if bb: im = im.crop(bb)
            k = min(1, size / max(im.size))
            im = im.resize((max(1, round(im.width*k)), max(1, round(im.height*k))), Image.LANCZOS)
            im.save(out, 'WEBP', quality=q, method=6)
        dims[id_] = list(Image.open(out).size)
        data[id_] = 'data:image/webp;base64,' + base64.b64encode(open(out, 'rb').read()).decode()
with open(os.path.join(root, 'src', 'art.js'), 'w') as fo:
    fo.write('// tools/pack_art.py가 만든 파일 (직접 고치지 마세요)\nconst ART_DATA = ' + json.dumps(data) + ';\nconst ART_DIM = ' + json.dumps(dims) + ';\n')
print(f'art: {len(data)}개, {sum(len(v) for v in data.values())//1024} KB')

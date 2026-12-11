# assets/bgm/*.ogg(배경음악)를 src/bgm.js(BGM_DATA)로 묶습니다. build.sh가 자동으로 불러요.
import base64, glob, os, json
root = os.path.join(os.path.dirname(__file__), '..')
data = {}
for f in sorted(glob.glob(os.path.join(root, 'assets', 'bgm', '*.ogg'))):
    data[os.path.splitext(os.path.basename(f))[0]] = 'data:audio/ogg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
with open(os.path.join(root, 'src', 'bgm.js'), 'w') as fo:
    fo.write('// tools/pack_bgm.py가 만든 파일 (직접 고치지 마세요)\nconst BGM_DATA = ' + json.dumps(data) + ';\n')
print(f'bgm: {len(data)}곡, {sum(len(v) for v in data.values())//1024} KB')

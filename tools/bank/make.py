# 문제은행 만들기: python3 tools/bank/make.py  → bank/quiz-bank.js, docs/문제은행.md
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
import common, u1, u2, u3, u4
for m in (u1, u2, u3, u4):
    m.build()

def fix(t):
    def rep(mo):
        c, q, pat = mo.group(1), mo.group(2), mo.group(3)
        has = (ord(c) - 0xAC00) % 28 != 0
        return c + q + {'은(는)': '은는', '이(가)': '이가', '을(를)': '을를', '과(와)': '과와'}[pat][0 if has else 1]
    t = re.sub(r'([가-힣])야(?=[.\s,!]|$)', lambda m: m.group(1) + ('이야' if (ord(m.group(1)) - 0xAC00) % 28 != 0 else '야'), t)
    return re.sub(r'([가-힣])([”’)]?)(은\(는\)|이\(가\)|을\(를\)|과\(와\))', rep, t)

def deep(x):
    if isinstance(x, str): return fix(x)
    if isinstance(x, list): return [deep(i) for i in x]
    if isinstance(x, dict): return {k: deep(v) for k, v in x.items()}
    return x

MC, OX, SH = deep(common.MC), deep(common.OX), deep(common.SHORT)
UN = {1: '밤하늘 관찰', 2: '생물과 환경', 3: '여러 가지 기체', 4: '기후변화와 우리 생활'}
# 검사
for u in MC:
    for q in MC[u]:
        assert len(q['o']) == 4 and len(set(q['o'])) == 4 and 0 <= q['a'] < 4, q
    qs = [(q['q'], q['o'][q['a']]) for q in MC[u]]
    assert len(qs) == len(set(qs))
root = os.path.join(os.path.dirname(__file__), '..', '..')
os.makedirs(os.path.join(root, 'bank'), exist_ok=True)
data = {'mc': {u: [{k: q[k] for k in ('q', 'o', 'a', 'exp')} for q in MC[u]] for u in MC},
        'ox': OX, 'short': SH}
with open(os.path.join(root, 'bank', 'quiz-bank.js'), 'w') as f:
    f.write('// 과학의숲 2 문제은행 (tools/bank/make.py로 생성 · 아직 게임에 연결하지 않음)\n')
    f.write('// mc: 객관식 {q,o,a,exp}  ox: {q,a:true/false,exp}  short: 주관식 {q,a:[인정 답]}\n')
    f.write('const QUIZ_BANK = ' + json.dumps(data, ensure_ascii=False, indent=0) + ';\n')
L = ['# 과학의숲 2 문제은행', '', '지학사 22개정 과학 4-2 교과서·실험관찰을 바탕으로 만든 문제예요. 아직 게임에는 연결하지 않았어요.', '',
     '| 단원 | 객관식 | OX | 주관식 | 합계 |', '|---|---|---|---|---|']
tot = [0, 0, 0]
for u in MC:
    n = [len(MC[u]), len(OX[u]), len(SH[u])]; tot = [a + b for a, b in zip(tot, n)]
    L.append(f'| {u}. {UN[u]} | {n[0]} | {n[1]} | {n[2]} | {sum(n)} |')
L.append(f'| **합계** | **{tot[0]}** | **{tot[1]}** | **{tot[2]}** | **{sum(tot)}** |')
L += ['', '시즌 1: 객관식 224 · OX 120 · 주관식 85 · 합계 429', '']
for u in MC:
    L += ['', f'## {u}. {UN[u]}', '', f'### 객관식 ({len(MC[u])})', '']
    kinds = {}
    for q in MC[u]: kinds.setdefault(q['kind'], []).append(q)
    i = 0
    for k, qs in kinds.items():
        L += [f'**{k}** ({len(qs)})', '']
        for q in qs:
            i += 1
            opts = ' / '.join(('**' + o + '**') if j == q['a'] else o for j, o in enumerate(q['o']))
            L.append(f'{i}. {q["q"].replace(chr(10), " ")}  \n   {opts}  \n   💬 {q["exp"]}')
        L.append('')
    L += [f'### OX ({len(OX[u])})', '']
    for i, q in enumerate(OX[u], 1):
        L.append(f'{i}. {"⭕" if q["a"] else "❌"} {q["q"]} — {q["exp"]}')
    L += ['', f'### 주관식 ({len(SH[u])})', '']
    for i, q in enumerate(SH[u], 1):
        L.append(f'{i}. {q["q"]} → {" / ".join(q["a"])}')
with open(os.path.join(root, 'docs', '문제은행.md'), 'w') as f:
    f.write('\n'.join(L) + '\n')
print({u: (len(MC[u]), len(OX[u]), len(SH[u])) for u in MC}, tot, sum(tot))

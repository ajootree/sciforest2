# 문제은행 생성 공통 도구
import random

R = random.Random(2026)
MC = {1: [], 2: [], 3: [], 4: []}
OX = {1: [], 2: [], 3: [], 4: []}
SHORT = {1: [], 2: [], 3: [], 4: []}
_seen = set()


def mc(u, q, ans, wrongs, exp, kind='기본'):
    """객관식 1문제. ans는 정답 보기, wrongs는 오답 후보(3개 이상)."""
    ws = []
    for w in wrongs:
        if w != ans and w not in ws:
            ws.append(w)
    assert len(ws) >= 3, f'오답 부족: {q} / {ws}'
    key = (u, q, ans)
    assert key not in _seen, f'중복 문제: {q} / {ans}'
    _seen.add(key)
    o = [ans] + ws[:3]
    R.shuffle(o)
    MC[u].append({'q': q, 'o': o, 'a': o.index(ans), 'exp': exp, 'kind': kind})


def pick(pool, k, exclude=()):
    c = [x for x in dict.fromkeys(pool) if x not in exclude]
    assert len(c) >= k, (pool, exclude)
    return R.sample(c, k)


def ox(u, q, a, exp):
    OX[u].append({'q': q, 'a': a, 'exp': exp})


def short(u, q, answers):
    SHORT[u].append({'q': q, 'a': answers})


def statements(u, T, F):
    """T: [(주제, 옳은 문장, 해설)], F: [(주제, 틀린 문장, 바른 설명)]
    -> OX 문제 + '옳은 것은?/옳지 않은 것은?' 객관식"""
    for topic, s, e in T:
        ox(u, s, True, e)
    for topic, s, e in F:
        ox(u, s, False, e)
    for topic, s, e in T:
        same = [f[1] for f in F if f[0] == topic]
        other = [f[1] for f in F if f[0] != topic]
        ws = pick(same, min(3, len(same)))
        if len(ws) < 3:
            ws += pick(other, 3 - len(ws))
        fix = {f[1]: f[2] for f in F}
        extra = e[3:].strip() if e.startswith('맞아.') else e
        mc(u, f'{topic}에 대한 설명으로 옳은 것은?', s, ws,
           ('이 문장이 옳아. ' + extra + ' 나머지 보기는 틀렸어: ' + ' / '.join(fix[w] for w in ws)).replace('  ', ' '), '옳은 것 고르기')
    for topic, s, e in F:
        same = [t[1] for t in T if t[0] == topic]
        other = [t[1] for t in T if t[0] != topic]
        ws = pick(same, min(3, len(same)))
        if len(ws) < 3:
            ws += pick(other, 3 - len(ws))
        mc(u, f'{topic}에 대한 설명으로 옳지 않은 것은?', s, ws, '틀린 문장이야. ' + e, '옳지 않은 것 고르기')


def jo(w, pair):
    """받침에 따라 조사 붙이기. pair: '을를', '은는', '이가', '과와', '으로로'"""
    c = w.rstrip()[-1]
    has = '가' <= c <= '힣' and (ord(c) - 0xAC00) % 28 != 0
    if pair == '으로로':
        return w + ('으로' if has and (ord(c) - 0xAC00) % 28 != 8 else '로')
    if isinstance(pair, tuple):
        return w + (pair[0] if has else pair[1])
    return w + (pair[0] if has else pair[1])

"""숫자 검사 방식 비교: 사람이 확정한 25건(12/24 검토)을 정답으로, 방식별 '공식값과 다름' 판정 정확도 측정."""
import json, re, glob
from pathlib import Path
R = Path(__file__).resolve().parents[2]
al = {m['key']: m for m in json.load(open(R / 'data/car_aliases.json'))['models']}
cm = json.load(open(R / 'data/careff_match.json'))
OV = json.load(open(R / 'data/name_overrides.json'))['names']
truth = {n: ('OVERSEAS_FIGURE' in o.get('notes', []) or 'AI_WRONG_MODEL' in o.get('notes', [])) for n, o in OV.items() if not n.startswith('_')}
truth.update({n: False for n in OV['_cleared']})
D = {d['name']: d for d in json.load(open(R / 'data/name_decisions_draft.json'))['names']}
def official(k):
    s = {t['room_km'] for t in al[k]['trims'] if not t['superseded']} | {t['low_km'] for t in al[k]['trims'] if not t['superseded']}
    s |= {c['km'] for t in cm[k]['trims'] for c in t['careff']} | {int(x[2]) for x in cm[k]['careffUnmatched'] if str(x[2]).isdigit()}
    return s
texts = {}
for f in glob.glob(str(R / 'probe/ev/genrank/*/*.json')) + glob.glob(str(R / 'probe/ev/r_*.json')):
    for r in json.load(open(f))['responses']:
        for e in r['entities']: texts.setdefault(e['name'], []).append(r['response_text'])
NUM = r'(?<![\d.])(\d{3})(?:\.\d)?\s?(?:km|㎞)(?!/h)'
def win_old(t, n):
    i = t.find(n); return [t[i:i + len(n) + 90]] if i >= 0 else []
def win_line(t, n):          # 같은 줄(표면 같은 행)만
    return [l for l in t.split('\n') if n in l]
def win_block(t, n):         # 같은 줄 + 바로 아래 들여쓴 하위 항목(다음 같은 레벨 항목 전까지)
    L = t.split('\n'); out = []
    for i, l in enumerate(L):
        if n not in l: continue
        blk = [l]; ind = len(l) - len(l.lstrip())
        for m in L[i + 1:i + 6]:
            if not m.strip(): continue
            mi = len(m) - len(m.lstrip())
            if '|' in l or mi <= ind: break
            blk.append(m)
        out.append('\n'.join(blk))
    return out
def judge(n, win):
    k = D[n]['car']; off = official(k)
    nums = {int(x) for t in texts.get(n, []) for w in win(t, n) for x in re.findall(NUM, w)}
    bad = [x for x in nums if not any(abs(x - o) <= 3 for o in off)]
    return bool(bad), sorted(nums), bad
for name, w in [('지금(이름 뒤 90자)', win_old), ('같은 줄·표 행만', win_line), ('같은 줄 + 하위 항목', win_block)]:
    tp = fp = fn = tn = 0; errs = []
    for n, t in truth.items():
        if n not in D or not D[n].get('car'): continue
        p, nums, bad = judge(n, w)
        if p and t: tp += 1
        elif p and not t: fp += 1; errs.append(f'잘못 잡음 {n} {bad}')
        elif t and not p: fn += 1; errs.append(f'놓침 {n} {nums}')
        else: tn += 1
    print(f'== {name}: 맞게 잡음 {tp} / 잘못 잡음 {fp} / 놓침 {fn} / 맞게 통과 {tn}')
    for e in errs: print('   ', e)

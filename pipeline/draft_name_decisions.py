"""data/name_review.json → 판단 초안(상태·트림·코드) → data/name_decisions_draft.json + docs/NAME_REVIEW.md"""
import json, re
from pathlib import Path
R = Path(__file__).resolve().parents[2]
rows = json.load(open(R / 'data/name_review.json'))
al = json.load(open(R / 'data/car_aliases.json')); models = {m['key']: m for m in al['models']}
CODES = {
 'NOT_A_CAR': '차가 아님(충전소·렌터카·스쿠터·농기계)', 'BRAND_ONLY': '브랜드 이름만', 'NOT_PASSENGER': '초소형·농업용·삼륜(승용 인증 대상 아님)',
 'NO_DOMESTIC_CERT': '국내 인증 없음(미출시 추정, 인증 생기면 재검토)', 'AMBIGUOUS': '어느 차인지 알 수 없음',
 'AI_WRONG_MAKER': 'AI가 제조사를 틀림', 'AI_WRONG_MODEL': 'AI가 차종 이름을 틀림(숫자는 다른 차종 것)', 'MULTI_TRIM': '여러 트림을 묶어 말함', 'MULTI_MODEL': '다른 차종을 묶어 말함', 'OVERSEAS_FIGURE': '원문 숫자가 국내 인증값·표시연비 어디에도 없음(확인 필요)',
}
BRANDS = {'기아': '기아', '현대': '현대', '제네시스': '제네시스', '테슬라': '테슬라', 'Tesla': '테슬라', 'BMW': 'BMW', 'BYD': 'BYD', '볼보': '볼보', 'Volvo': '볼보', '폴스타': '폴스타', '아우디': '아우디', '벤츠': '벤츠', '메르세데스': '벤츠', '포르쉐': '포르쉐', '폭스바겐': '폭스바겐', 'KGM': 'KGM', 'KG모빌리티': 'KGM'}
OLD = {'차가 아님': 'NOT_A_CAR', '브랜드만': 'BRAND_ONLY', '차종 불명확': 'AMBIGUOUS', '국내 인증 기록 없음': 'NO_DOMESTIC_CERT'}
def model_brand(k):
    d = models[k]['display']
    return 'BMW' if d.startswith('MINI') else ('GMC' if d.startswith('GMC') else d.split()[0])
out = []
for r in rows:
    n = r['name']; d = {'name': n, 'weeks': r['weeks'], 'contexts': r['contexts']}
    if r.get('excludedBefore'):
        code = next(v for k, v in OLD.items() if k in r['excludedBefore'])
        if '농업' in r['excludedBefore']: code = 'NOT_A_CAR'
        d.update(status='제외', code=code)
    elif r['car'] and len(r['hits']) <= 1:
        k = r['car']; cur = [t for t in models[k]['trims'] if not t['superseded']]
        notes = []
        b = next((v for kk, v in BRANDS.items() if re.search(r'(^|\s)' + kk, n)), None)
        if b and b != model_brand(k): notes.append('AI_WRONG_MAKER')
        if re.search(r'모델 Y \(롱레인지 / L', n): notes.append('MULTI_MODEL')
        elif re.search(r'/|및', n): notes.append('MULTI_TRIM')
        kms = {int(x) for c in r['contexts'] for x in re.findall(r'(\d{3})(?:\.\d)?\s?km', c['text'][75:75 + len(n) + 90])}  # 이름 바로 뒤 숫자만
        cm = json.load(open(R / 'data/careff_match.json')).get(k, {'trims': []})
        rooms = {t['room_km'] for t in cur} | {c['km'] for t in cm['trims'] for c in t['careff']} | {int(x[2]) for x in cm.get('careffUnmatched', []) if str(x[2]).isdigit()}
        if kms and not any(abs(a - b2) <= 3 for a in kms for b2 in rooms) :
            notes.append('OVERSEAS_FIGURE')
        hints = r.get('trimHints') or []
        d.update(status='확인됨', car=k, carName=models[k]['display'], trims=hints, notes=notes)
        sel = [t for t in cur if t['trim'] in hints] or cur
        lo = [t['low_km'] for t in sel]; d['winter'] = f"{min(lo)}~{max(lo)}km" if min(lo) != max(lo) else f"{lo[0]}km"
    else:
        if len(r['hits']) > 1: code = 'AMBIGUOUS'
        elif n in ('BMW', 'BYD', 'Tesla', '볼보', '폴스타 (Polestar)', '아우디', '포르쉐'): code = 'BRAND_ONLY'
        elif re.search(r'충전소|렌트카|스쿠터|슈퍼차저|베가', n): code = 'NOT_A_CAR'
        elif re.search(r'삼륜|3륜|사륜차|농업|나르고|포터|이안카|EG250|EM06|SR9|DE202|소형전기자동차', n): code = 'NOT_PASSENGER'
        else: code = 'NO_DOMESTIC_CERT'
        d.update(status='제외', code=code)
    out.append(d)
OV = json.load(open(R / 'data/name_overrides.json'))['names']
cleared = set(OV.get('_cleared', []))
for d in out:
    d['autoNotes'] = d.get('notes', [])
    if d['name'] in cleared: d['notes'] = []; d['reviewed'] = '2026-12-24'
    o = OV.get(d['name'])
    if o:
        if 'car' in o:
            d['car'] = o['car']; d['carName'] = models[o['car']]['display']
            sel = [t for t in models[o['car']]['trims'] if t['trim'] in o.get('trims', [])]
            lo = [t['low_km'] for t in sel]; d['winter'] = f"{min(lo)}~{max(lo)}km" if len(set(lo)) > 1 else f"{lo[0]}km"
        if 'trims' in o: d['trims'] = o['trims']
        d['notes'] = o.get('notes', []); d['memo'] = o.get('memo'); d['reviewed'] = '2026-12-24'

# ── 화면 판정(12/24 확정 기준) ──
#  same : AI가 말한 그 트림(1개로 특정)의 공식값(인증 상온 또는 표시연비)과 '이름과 같은 줄' 숫자가 정확히 같음 → 자동
#  diff : 사람이 확정한 것만(overrides의 OVERSEAS_FIGURE / AI_WRONG_MODEL)
#  None : 표시 없음(원문 인용 + 공식값 나란히만)
#  diffCandidates : 공식값 어디에도 없는 숫자(같은 줄) → 매주 검토 대상, 화면엔 안 씀
import glob as _g
TX = {}
for f in _g.glob(str(R / 'probe/ev/genrank/*/*.json')) + _g.glob(str(R / 'probe/ev/r_*.json')):
    for r in json.load(open(f))['responses']:
        for e in r['entities']: TX.setdefault(e['name'], []).append(r['response_text'])
NUM = r'(?<![\d.])(\d{3})(?:\.\d)?\s?(?:km|㎞)(?!/h)'
CM = json.load(open(R / 'data/careff_match.json'))
for d in out:
    d['verdict'] = None; d['diffCandidates'] = []
    if d['status'] != '확인됨': continue
    k = d['car']
    lines = [l for t in TX.get(d['name'], []) for l in t.split('\n') if d['name'] in l]
    nums = {int(x) for l in lines for x in re.findall(NUM, l)}
    allv = {t['room_km'] for t in models[k]['trims'] if not t['superseded']} | {t['low_km'] for t in models[k]['trims'] if not t['superseded']}
    allv |= {c['km'] for t in CM[k]['trims'] for c in t['careff']} | {int(x[2]) for x in CM[k]['careffUnmatched'] if str(x[2]).isdigit()}
    d['diffCandidates'] = sorted(x for x in nums if x not in allv)
    if d.get('reviewed') and set(d.get('notes', [])) & {'OVERSEAS_FIGURE', 'AI_WRONG_MODEL'}:
        d['verdict'] = 'diff'; continue
    exact = set()
    for l in lines:
        for m in re.finditer(NUM, l):
            pre = l[max(0, m.start() - 4):m.start()]; post = l[m.end():m.end() + 3]
            if re.search(r'약|~|-|∼', pre) or re.match(r'\s?(대|이상|내외|안팎|~|-|∼|가량|정도)', post): continue
            exact.add(int(m.group(1)))
    if len(d.get('trims', [])) == 1 and not set(d.get('notes', [])) & {'MULTI_TRIM', 'MULTI_MODEL'}:
        tn = d['trims'][0]
        t = next(t for t in models[k]['trims'] if t['trim'] == tn)
        ct = next((x for x in CM[k]['trims'] if x['trim'] == tn), {'careff': []})
        offi = {t['room_km']} | {c['km'] for c in ct['careff']}
        hit = sorted(exact & offi)
        if hit: d['verdict'] = 'same'; d['verdictEvidence'] = f"원문 {hit[0]}km = {tn} 공식값({'인증 상온' if hit[0]==t['room_km'] else '표시연비'})"

(R / 'data/name_decisions_draft.json').write_text(json.dumps({'codes': CODES, 'names': out}, ensure_ascii=False, indent=1))

# 사람용 문서
L = ['# GenRank 이름 검토표 (2026-12-24 초안)', '', f'이번 주 + 최근 4주(11/29~12/20)에 나온 이름 {len(out)}개. 원문 문장을 보고 차종·**트림**까지 연결한 초안. 사유는 코드로 고정.', '',
     '코드: ' + ' · '.join(f'`{k}` {v}' for k, v in CODES.items()), '']
flag = [d for d in out if d.get('notes')]
L += [f'## 1. 확인 필요 ({len(flag)}개) — 원문과 함께', '']
for d in flag:
    L.append(f"### {d['name']} → {d['carName']} · {', '.join(d['notes'])}")
    L.append(f"트림 후보: {', '.join(d['trims']) or '특정 안 됨'} · 겨울 {d['winter']}" + (f" · 메모: {d['memo']}" if d.get('memo') else ''))
    for c in d['contexts'][:2]: L.append(f"> [{c['ai']} · {c['week']} · {c['q']}] …{c['text'].strip()}…")
    L.append('')
one = [d for d in out if d['status'] == '확인됨' and len(d['trims']) == 1 and not d.get('notes')]
many = [d for d in out if d['status'] == '확인됨' and len(d['trims']) > 1 and not d.get('notes')]
none = [d for d in out if d['status'] == '확인됨' and not d['trims'] and not d.get('notes')]
L += [f'## 2. 트림까지 하나로 정해짐 ({len(one)}개)', '', '| 이름 | 차종 · 트림 | 겨울 |', '|---|---|---|']
L += [f"| {d['name']} | {d['carName']} · {d['trims'][0]} | {d['winter']} |" for d in one]
L += ['', f'## 3. 트림 후보 여러 개 ({len(many)}개) — 후보들의 범위로 보여줌', '', '| 이름 | 차종 · 트림 후보 | 겨울 |', '|---|---|---|']
L += [f"| {d['name']} | {d['carName']} · {' / '.join(d['trims'])} | {d['winter']} |" for d in many]
L += ['', f'## 4. 차종만 (트림 단서 없음, {len(none)}개) — 차종 전체 범위', '', '| 이름 | 차종 | 겨울 |', '|---|---|---|']
L += [f"| {d['name']} | {d['carName']} | {d['winter']} |" for d in none]
exc = [d for d in out if d['status'] == '제외']
L += ['', f'## 5. 제외 ({len(exc)}개)', '']
for code in CODES:
    xs = [d['name'] for d in exc if d['code'] == code]
    if xs: L.append(f"- `{code}` {CODES[code]}: " + ', '.join(xs))
(R / 'docs/NAME_REVIEW.md').write_text('\n'.join(L) + '\n')
print('화면 같음', sum(d['verdict']=='same' for d in out), '/ 화면 다름', sum(d['verdict']=='diff' for d in out), '/ 다름 후보(검토용)', sum(bool(d['diffCandidates']) and d['verdict']!='diff' for d in out))
print('확인 필요', len(flag), '/ 트림 1개', len(one), '/ 트림 여러 개', len(many), '/ 차종만', len(none), '/ 제외', len(exc))

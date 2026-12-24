"""GenRank 이름 전체(이번 주 + 최근 4주) 검토표 만들기: 원문 문장 + 차종·트림 후보 + 사유 코드 초안.
출력: data/name_review.json (기계용), docs/NAME_REVIEW.md (사람용)"""
import json, glob, re, importlib.util, collections
from pathlib import Path
R = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('ba', R / 'probe/ev/build_aliases.py'); ba = importlib.util.module_from_spec(spec); spec.loader.exec_module(ba)
aliases = json.load(open(R / 'data/car_aliases.json'))
models = {m['key']: m for m in aliases['models']}
AI = {'openai': 'ChatGPT', 'anthropic': 'Claude', 'google/gemini': 'Gemini', 'serpapi/google-ai-overview': '구글 AI 개요',
      'serpapi/naver-ai-mode': '네이버 AI탭', 'serpapi/naver-ai-overview': '네이버 AI 브리핑', 'serpapi/bing-copilot': 'Copilot', 'perplexity': 'Perplexity'}
def ai_name(mid): return next((v for k, v in AI.items() if mid.startswith(k)), mid)

# 1) 이름별 원문 문장 모으기
files = glob.glob(str(R / 'probe/ev/genrank/*/*.json')) + glob.glob(str(R / 'probe/ev/r_*.json'))
ctx = collections.defaultdict(list); weeks = collections.defaultdict(set)
for f in files:
    d = json.load(open(f)); w = d['week_start']; q = d['question']['text']
    for r in d['responses']:
        t = r['response_text']
        for e in r['entities']:
            n = e['name']; weeks[n].add(w)
            i = t.find(n)
            if i < 0:
                core = re.sub(r'\s*\(.*?\)', '', n)
                i = t.find(core.split()[-1]) if core.split() else -1
            s = t[max(0, i - 80): i + len(n) + 160] if i >= 0 else ''
            s = re.sub(r'\(https?://[^)]*\)', '(링크)', s).replace('\n', ' / ')
            key = (ai_name(r['model_id']), w)
            if s and key not in {(c['ai'], c['week']) for c in ctx[n]}:
                ctx[n].append({'ai': key[0], 'week': w, 'q': q, 'text': s, 'urls': re.findall(r'https?://[^\s)]+', t[max(0, i - 80): i + len(n) + 300])[:2]})

# 2) 트림 후보: 이름 + 원문에서 단서 찾기
SYN = [  # (단서 정규식, 트림명에서 찾을 정규식)
    (r'스탠다드|standard|기본형', r'기본형|Standard'),
    (r'롱\s?레인지|long range|항속형', r'항속형|Long Range'),
    (r'2WD|후륜|RWD|이륜|싱글\s?모터|single', r'2WD|RWD|Single|eDrive|\+|후륜'),
    (r'4WD|AWD|사륜|듀얼|dual|트윈|twin|4MATIC|xDrive', r'4WD|AWD|Dual|Twin|4MATIC|xDrive|사륜'),
    (r'\bGT\b', r'\bGT\b'), (r'N[- ]?라인|N-line', r'N-line'), (r'퍼포먼스|performance', r'Performance|Perf'), (r'플래드|plaid', r'Plaid'),
]
KO2EN = [(r'모델\s?', 'Model '), (r'프리미엄', 'Premium'), (r'롱\s?레인지', 'Long Range'), (r'퍼포먼스', 'Performance'), (r'스탠다드', 'Standard')]
def norm(x):
    for a, b in KO2EN: x = re.sub(a, b, x, flags=re.I)
    return re.sub(r'[^0-9a-z가-힣+]', '', x.lower())
def trim_hints(mkey, name, texts):
    cur = [t for t in models[mkey]['trims'] if not t['superseded']]
    nn = norm(name)
    # ① 트림 이름이 통째로 들어 있으면 그 트림(가장 긴 것 우선)
    whole = sorted([t for t in cur if norm(t['trim']) and norm(t['trim']) in nn], key=lambda t: -len(t['trim']))
    if whole: return [whole[0]], []
    # ② 숫자가 든 트림 토큰(xDrive50, 45, eDrive40 등)이 이름에 있으면
    tok = [t for t in cur if any(re.search(r'\d', w) and len(w) >= 2 and norm(w) in nn and not re.search(r'(인치|인)$', w) for w in re.split(r'[\s()]+', t['trim']))]
    keep = tok or cur
    for cue, pat in SYN + [(r'프리미엄|premium', r'Premium')]:
        if re.search(cue, name, re.I):
            k2 = [t for t in keep if re.search(pat, t['trim'], re.I)]
            if k2: keep = k2
            elif cue.startswith('롱'):  # 트림명에 '항속형'이 없으면 기본형만 뺀다(EV9 등)
                k2 = [t for t in keep if not re.search(r'기본형|Standard', t['trim'])]
                if k2: keep = k2
    m = re.search(r'(\d{2})인치', name)
    if m:
        k2 = [t for t in keep if m.group(1) + '인치' in t['trim']]
        if k2: keep = k2
    kms = {int(x) for tx in texts for x in re.findall(r'(\d{3})\s?km', tx)}
    exact = [t for t in cur if t['room_km'] in kms]
    return (keep if len(keep) < len(cur) else []), exact

out = []
cert = json.load(open(R / 'probe/ev/range/all.json'))
for n in sorted(weeks):
    texts = [c['text'] for c in ctx[n]]
    old = next((k for k, m in models.items() if n in m['genrank_names']), None)
    exc = aliases['excluded'].get(n)
    hits = [m[0] for m in ba.M if re.search(m[3], n)]
    car = old or (hits[0] if len(hits) == 1 else None)
    row = {'name': n, 'weeks': sorted(weeks[n]), 'contexts': ctx[n][:3], 'was': '확인됨' if old else ('제외' if exc else '새 이름'), 'car': car, 'hits': hits}
    if car:
        h, exact = trim_hints(car, n, texts)
        row['trimHints'] = [t['trim'] for t in h]; row['kmMatch'] = [f"{t['trim']}(상온 {t['room_km']})" for t in exact]
    if exc: row['excludedBefore'] = exc
    out.append(row)
(R / 'data/name_review.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
print(len(out), '이름 /', sum(1 for r in out if r['car']), '차종 후보 있음 /', sum(1 for r in out if r.get('trimHints')), '트림 후보 좁혀짐 /', sum(1 for r in out if r.get('kmMatch')), '원문 km가 인증값과 일치')

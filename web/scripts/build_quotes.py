"""GenRank AI 답변 → 차종별 인용문.
입력: {GENRANK_DIR}/{question}/{week}.json (최근 4주. 기본 probe/ev/genrank, 매주 자동 갱신 때는 임시 폴더),
      web/src/data/cars.json(이름 판정)
출력: web/src/data/quotes.json  {carKey: [quote...]}  — 짧은 발췌(이름이 나온 한 줄/표 한 행)만.
"""
import json, os, re, glob, collections
from pathlib import Path
R = Path(__file__).resolve().parents[2]
cars = json.load(open(R / 'web/src/data/cars.json'))
NAMES = cars['names']
AI = {'GPT-6 Luna': 'ChatGPT', 'Claude Haiku 5.5': 'Claude', 'Gemini 3.5 Flash-Lite': 'Gemini',
      'Google AI Overviews': '구글 AI 개요', 'Google AI Mode': '구글 AI 모드', 'Microsoft Copilot': 'Copilot', 'Naver AI Tab': '네이버 AI탭', 'Naver AI Briefing': '네이버 AI 브리핑'}
NUM = r'(?<![\d.])(\d{3})(?:\.\d)?\s?(?:km|㎞)(?!/h)'
MAXLEN = 140
import importlib.util
_sp = importlib.util.spec_from_file_location('ba', R / 'pipeline/build_aliases.py'); _ba = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(_ba)
PAT = {m[0]: m[3] for m in _ba.M}  # 차종별 GenRank 이름 패턴

def official(key):
    c = next(c for c in cars['cars'] if c['key'] == key)
    s = set()
    for t in c['trims']:
        if not t['current']: continue
        s |= {t['roomKm'], t['lowKm']}
        if t['label']: s |= {t['label']['min'], t['label']['max']}
    return s

def clean(line):
    l = re.sub(r'\(\[?[^\]\)]*\]?\((https?://[^)]+)\)\)', '', line)      # ([site](url))
    l = re.sub(r'\[([^\]]+)\]\(https?://[^)]+\)', r'\1', l)              # [text](url)
    l = re.sub(r'\(https?://[^)]*\)|https?://\S+', '', l)
    l = re.sub(r'\[\d+\]|\s\d\s(?=[,|/]|$)', ' ', l)                       # 각주 [1], ' 1 '
    l = re.sub(r'\[강조 표시 (?:시작|끝)\]', ' ', l)                   # 구글 AI 개요 강조 표시(예전 원문에 섞여 있었음)
    l = l.replace('**', '').replace('\\(', '(').replace('\\)', ')').replace('\\~', '~')
    if l.strip().startswith('|'):
        cells = [c.strip() for c in l.strip().strip('|').split('|')]
        l = ' · '.join(c for c in cells if c and not re.fullmatch(r':?-+:?', c))
    l = re.sub(r'^[\s*\-#>]+', '', l)
    return re.sub(r'\s+', ' ', l).strip()

def cut(text, name):
    if len(text) <= MAXLEN: return text
    i = max(0, text.find(name))
    s = max(0, min(i - 30, len(text) - MAXLEN))
    t = text[s:s + MAXLEN]
    return ('…' if s > 0 else '') + t.rstrip() + ('…' if s + MAXLEN < len(text) else '')

SRC = Path(os.environ.get('GENRANK_DIR') or R / 'probe/ev/genrank')
files = sorted(glob.glob(str(SRC / '*/*.json')))
weeks = sorted({Path(f).stem for f in files})[-4:]
out = collections.defaultdict(list)
slugs = collections.defaultdict(collections.Counter)  # 차종 → GenRank 이름 페이지(/e/slug) 후보
for f in files:
    if Path(f).stem not in weeks: continue
    d = json.load(open(f))
    q = d['question']; mname = {m['model_id']: m['name'] for m in d['models']}
    for r in d['responses']:
        if r.get('status') != 'ok': continue
        text = r['response_text']
        for e in r['entities']:
            n = NAMES.get(e['name'])
            if not n or n['status'] != '확인됨': continue
            key = e['name']
            lines = [l for l in text.split('\n') if key in l]
            if not lines:  # 원문엔 브랜드 없이 적힌 경우(예: 'GV60')
                parts = key.split(' ', 1)
                if len(parts) == 2 and len(parts[1]) >= 3:
                    key = parts[1]; lines = [l for l in text.split('\n') if key in l]
            if not lines and n['car'] in PAT:  # 마지막: 차종 이름 패턴(예: '무쏘 EV', '일렉트리파이드 G80')
                lines = [l for l in text.split('\n') if re.search(PAT[n['car']], l)]
                if lines: key = re.search(PAT[n['car']], lines[0]).group(0)
            slugs[n['car']][(e['slug'], e['name'])] += 1
            if not lines: continue
            raw = max(lines, key=lambda l: bool(re.search(NUM, l)))   # 숫자 있는 줄 우선
            body = clean(raw)
            if len(body) < 8 or set(body) <= set('-|: '): continue
            kms = sorted({int(x) for x in re.findall(NUM, body)})
            v = None; ev = None
            if n.get('verdict') == 'same':
                k = int(re.search(r'원문 (\d+)km', n['evidence']).group(1))
                if k in kms: v, ev = 'same', n['evidence']
            elif n.get('verdict') == 'diff':
                off = official(n['car'])
                bad = [x for x in kms if x not in off]
                if bad or 'AI_WRONG_MODEL' in n.get('notes', []): v, ev = 'diff', n.get('memo')
            out[n['car']].append({
                'entity': e['name'], 'ai': AI.get(mname.get(r['model_id'], ''), mname.get(r['model_id'], r['model_id'])),
                'question': q['text'], 'qUrl': f"https://www.genrank.com/ko-kr/q/{q['slug']}", 'week': d['week_start'],
                'text': cut(body, key), 'kms': kms, 'verdict': v, 'evidence': ev, 'notes': n.get('notes', []),
                'trims': n.get('trims', []),
            })

final = {}
for car, qs in out.items():
    seen = set(); keep = []
    for x in sorted(qs, key=lambda x: (x['week'], x['verdict'] is not None, bool(x['kms'])), reverse=True):
        k = (x['text'])
        if k in seen: continue
        seen.add(k); keep.append(x)
    final[car] = keep
TRIM = re.compile(r'롱레인지|스탠다드|플레이드|퍼포먼스|프리미엄|트윈|싱글|사륜|후륜|전륜|\d+인치|\b(rwd|awd|2wd|4wd|long range|premium|plaid)\b|\d+s\b|\b\d{3}\b', re.I)
def page(c):
    """트림 단어가 없는 이름 중 가장 많이 나온 것(없으면 전체에서) — 차종 페이지로 보낸다"""
    base = {k: v for k, v in c.items() if not TRIM.search(k[1])} or dict(c)
    slug, name = max(base, key=lambda k: (base[k], -len(k[1])))
    return {'slug': slug, 'name': name, 'url': f'https://www.genrank.com/ko-kr/e/{slug}'}
pages = {car: page(slugs[car]) for car in final}
(R / 'web/src/data/quotes.json').write_text(json.dumps({'weeks': weeks, 'quotes': final, 'pages': pages}, ensure_ascii=False, indent=1))
tot = sum(len(v) for v in final.values())
print('주', weeks, '| 차종', len(final), '| 인용', tot, '| 같음', sum(x['verdict'] == 'same' for v in final.values() for x in v), '| 다름', sum(x['verdict'] == 'diff' for v in final.values() for x in v))
print('인용 없는 차종(4주 안):', [c['key'] for c in cars['cars'] if c['key'] not in final][:20])

"""AI 답변이 겨울 주행거리를 말했나 세기 → web/src/data/winter_talk.json (소개 페이지 '왜 만들었나요')
입력: {GENRANK_DIR}/{question}/{week}.json 최근 4주 (기본 probe/ev/genrank), cars.json(공식 저온값 대조)
출력에는 개수와 짧은 인용(140자 이내, AI·질문·주 표기)만 넣는다.

세는 기준
- 대상: 주행거리 숫자(세 자리 km)를 하나라도 말한 답
- 답마다 가장 높은 단계 하나:
  none  겨울 이야기 없음
  warn  "겨울엔 줄어요" 같은 경고만(겨울·저온·영하·추위·히트펌프·난방 등 단어)
  rate  "20~30% 줄어요" 같은 일반 감소율만(겨울 단어가 있는 줄에 %)
  car   특정 차의 겨울 숫자: km 숫자 바로 앞(12자 안, 사이에 다른 숫자 없음)에 저온·겨울·영하,
        또는 바로 뒤에 '의 겨울/저온', 또는 '저온 유지율 N%'
- 숫자 기준: 답 속 km 숫자 전체 중 '바로 옆에 저온·겨울'인 km 숫자
"""
import json, os, re, glob, collections
from pathlib import Path

R = Path(__file__).resolve().parents[2]
SRC = Path(os.environ.get('GENRANK_DIR') or R / 'probe/ev/genrank')
OUT = R / 'web/src/data/winter_talk.json'
AI = {'GPT-6 Luna': 'ChatGPT', 'Claude Haiku 5.5': 'Claude', 'Gemini 3.5 Flash-Lite': 'Gemini',
      'Google AI Overviews': '구글 AI 개요', 'Google AI Mode': '구글 AI 모드', 'Microsoft Copilot': 'Copilot',
      'Naver AI Tab': '네이버 AI탭', 'Naver AI Briefing': '네이버 AI 브리핑'}
KM = r'(?<![\d.])(\d{3})(?:\.\d)?\s?(?:km|㎞)(?!/h)'
WORD = r'겨울|저온|영하|추운|추위|혹한|한파|히트 ?펌프|동절기|난방'
COLD = r'저온|겨울철?|영하'
NEAR_BEFORE = re.compile(rf'(?:{COLD})[^\n.。\d·,|]{{0,12}}?{KM}')   # '저온 606km', '겨울 주행거리 약 440km'
NEAR_AFTER = re.compile(rf'{KM}\s?(?:의|을|를)?\s?(?:{COLD})')            # '440km의 겨울 주행거리'
KEEP = re.compile(r'저온\s*(?:유지율|유지력)[^\n.。]{0,6}?\d{2}\s?%')
MAXLEN = 140

# 사람이 공식값과 대조해 확인한 사례 메모(원문 일부 → 메모). 새 사례는 메모 없이 인용만 나온다.
NOTES = {
    '440km의 겨울 주행거리': ('same', 'EV4 항속형 2WD 17인치 영하 7도 인증 440km와 같아요'),
    '상온 653km·저온 606km': ('other', '상온 653·저온 606km는 BMW iX3 50 xDrive SE의 국내 인증값이에요. BMW iX xDrive50의 영하 7도 인증은 329km예요'),
    '저온 유지율이 93%': ('same', 'iX3 50 xDrive SE 인증값(상온 653·저온 606km) 기준 93%와 같아요'),
}


def clean(s):
    s = re.sub(r'\[강조 표시 (?:시작|끝)\]', ' ', s)
    s = re.sub(r'\(\[?[^\]\)]*\]?\((https?://[^)]+)\)\)|\[([^\]]+)\]\(https?://[^)]+\)', lambda m: m.group(2) or '', s)
    s = re.sub(r'https?://\S+|\[\d+\]', '', s).replace('**', '')
    s = re.sub(r'^[\s*\-#>|]+', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def snippet(text, a, b):
    line_s = text.rfind('\n', 0, a) + 1
    line_e = text.find('\n', b); line_e = len(text) if line_e < 0 else line_e
    line = clean(text[line_s:line_e])
    if len(line) <= MAXLEN: return line
    key = clean(text[a:b]); i = max(0, line.find(key[:10]))
    s = max(0, min(i - 50, len(line) - MAXLEN))
    return ('…' if s else '') + line[s:s + MAXLEN].strip() + ('…' if s + MAXLEN < len(line) else '')


files = sorted(glob.glob(str(SRC / '*/*.json')))
weeks = sorted({Path(f).stem for f in files})[-4:]
level = collections.Counter(); by_ai = collections.defaultdict(collections.Counter)
km_all = km_cold = answers_all = 0
examples = []
for f in files:
    if Path(f).stem not in weeks: continue
    d = json.load(open(f)); mn = {m['model_id']: m['name'] for m in d['models']}
    for r in d['responses']:
        if r.get('status') != 'ok': continue
        answers_all += 1
        t = r['response_text']
        n = len(re.findall(KM, t))
        if not n: continue
        km_all += n
        near = list(NEAR_BEFORE.finditer(t)) + list(NEAR_AFTER.finditer(t))
        spans = {m.span(1) for m in re.finditer(KM, t) if any(x.start() <= m.start() < x.end() for x in near)}
        # '시속 110km' 같은 속도는 제외(KM이 /h는 이미 뺌, '시속' 뒤 숫자도 뺌)
        spans = {s for s in spans if not re.search(r'시속\s*$', t[max(0, s[0] - 4):s[0]])}
        km_cold += len(spans)
        keep = KEEP.search(t)
        cold_lines = [l for l in t.split('\n') if re.search(WORD, l)]
        if spans or keep: L = 'car'
        elif any(re.search(r'\d{1,2}\s?%', l) for l in cold_lines): L = 'rate'
        elif cold_lines: L = 'warn'
        else: L = 'none'
        level[L] += 1
        ai = AI.get(mn.get(r['model_id'], ''), mn.get(r['model_id'], ''))
        by_ai[ai][L] += 1
        if L == 'car':
            a, b = (min(spans)[0], min(spans)[1]) if spans else keep.span()
            text = snippet(t, a, b)
            note = next((v for k, v in NOTES.items() if k in clean(t)), None)
            q = d['question']
            examples.append({'ai': ai, 'week': d['week_start'], 'question': q['text'],
                             'qUrl': f"https://www.genrank.com/ko-kr/q/{q['slug']}", 'text': text,
                             'verdict': note[0] if note else None, 'note': note[1] if note else None})

seen = set(); ex = []
for e in sorted(examples, key=lambda e: e['week'], reverse=True):   # 최신 주 먼저
    if e['text'] in seen: continue
    seen.add(e['text']); ex.append(e)
out = {'weeks': weeks, 'answers': answers_all, 'withKm': sum(level.values()), 'levels': dict(level),
       'km': km_all, 'coldKm': km_cold, 'byAi': {k: dict(v) for k, v in sorted(by_ai.items())}, 'examples': ex}
OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
print('주', weeks[0], '~', weeks[-1], '| 답', answers_all, '| km 숫자 있는 답', out['withKm'], dict(level),
      '| km 숫자', km_all, '중 겨울', km_cold, '| 사례', len(ex))

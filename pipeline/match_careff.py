"""환경부 인증 트림 ↔ 에너지공단 표시연비 모델명 매칭 → data/careff_match.json"""
import json, re
from pathlib import Path
R = Path(__file__).resolve().parents[2]
al = json.load(open(R / 'data/car_aliases.json'))
DROP = [r'\(\s*[A-Z]{1,3}\d?(\s?FL)?\s*\)', r'\(\d{2}MY\)', r'\(빌트인캠\s?미적용\)', r'\b5인\b', r'빌트인캠\s*(통합|무|유)?', r'\b\d{2}MY\b', r'\((n?C)\)',
        r'^(BMW|BYD|볼보|Volvo|Mercedes-Benz|MINI|Polestar|지엠씨|Maserati|Lotus)\s+', r'더\s?뉴\s?', r'디\s?올\s?뉴\s?']
SYN = [('rwd', '2wd'), ('후륜', '2wd'), ('일렉트릭', 'electric'), ('ev', 'ev'), ('awd', 'awd'), ('4wd', 'awd'), ('사륜', 'awd'),
       ('항속형', 'long'), ('longrange', 'long'), ('롱레인지', 'long'), ('기본형', 'std'), ('standard', 'std'), ('"', '인치')]
def norm(s):
    s = ' ' + s.strip() + ' '
    for p in DROP: s = re.sub(p, ' ', s, flags=re.I)
    s = s.lower().replace('-', '').replace('개조차', '개조')
    s = re.sub(r'(\d{2})\s*(\d{2})인치', r'\1인치 \2인치', s)
    toks = []
    for w in re.split(r'[\s,]+', s):
        if not w: continue
        for a, b in SYN: w = w.replace(a, b)
        toks.append(w)
    return ' '.join(sorted(toks))
def ctag(s):  # (C)/(nC) 같은 구분자 보존용
    m = re.search(r'\((n?C)\)', s); return m.group(1) if m else None
res = {}; stat = {'exact': 0, 'contain': 0, 'none': 0}
for m in al['models']:
    ce = json.load(open(R / f"probe/ev/careff/{m['key']}.json"))
    ce = [c for c in ce if c['RANGE_PER_CHARGE'] not in ('NULL', None, '')]
    rows = []
    for t in m['trims']:
        if t['superseded']: continue
        nt = norm(t['trim'])
        ex = [c for c in ce if norm(c['MODEL_NM']) == nt]
        how = 'exact'
        if not ex:
            st=set(nt.split())
            OK = re.compile(r'^(\d{2}인치(\(n?c\))?|\d인|2wd|통합|\(n?c\)|electric\(std\))$')
            def fine(c):
                cs = set(norm(c['MODEL_NM']).split())
                extra = (cs - st) | (st - cs)
                return (st <= cs or cs <= st) and all(OK.match(w) for w in extra)
            ex = [c for c in ce if fine(c)]; how = 'contain'
            if len(ex) > 1:  # 가장 길이 차이 적은 것들
                best = min(abs(len(norm(c['MODEL_NM'])) - len(nt)) for c in ex)
                ex = [c for c in ex if abs(len(norm(c['MODEL_NM'])) - len(nt)) == best]
        if not ex: how = 'none'
        stat[how] += 1
        y = max((c['YEAR'] for c in ex), default=None)
        latest = [c for c in ex if c['YEAR'] == y]
        rows.append({'trim': t['trim'], 'room': t['room_km'], 'low': t['low_km'], 'how': how,
                     'careff': [{'name': c['MODEL_NM'].strip(), 'year': c['YEAR'], 'km': int(c['RANGE_PER_CHARGE'])} for c in latest]})
    used = {c['name'] for r in rows for c in r['careff']}
    res[m['key']] = {'display': m['display'], 'trims': rows,
                     'careffUnmatched': sorted({(c['MODEL_NM'].strip(), c['YEAR'], c['RANGE_PER_CHARGE']) for c in ce if c['MODEL_NM'].strip() not in used})}
(R / 'data/careff_match.json').write_text(json.dumps(res, ensure_ascii=False, indent=1))
print(stat)

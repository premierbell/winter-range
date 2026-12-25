"""기상청 API허브 AWS 시간 기온 → 동네 관측소별 파일
입력: probe/aws/stn_aws.txt (stn_inf.php?inf=AWS, 관측소 위치·주소)
      probe/aws/raw/{YYYYMMDDHH00}.txt (awsh.php?var=TA, 그 시각 전국 관측소 기온; fetch_all.py)
출력: web/public/weather/aws/{stn}.json  — 지난 겨울들, build_weather.py와 같은 형식(날짜마다 24비트 cold·miss·severe)
      web/public/weather/aws/now/{stn}.json — 올겨울 지금까지(update_winter_now.py의 now 형식과 같음)
      web/src/data/region_aws.json — 시군구 코드 → 그 안의 관측소 목록(주소로 연결)
- 기온 -99 이하나 그 시각 응답에 지점이 없으면 결측.
- 지점 주소(법정동 주소)가 시군구 이름으로 시작하면 그 시군구에 넣는다(가장 긴 이름 우선).
"""
import json, re, collections
from datetime import date, timedelta
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from update_winter_now import merge_temps  # noqa: E402

R = Path(__file__).resolve().parents[2]
A = R / 'probe/aws'
OUT = R / 'web/public/weather/aws'; (OUT / 'now').mkdir(parents=True, exist_ok=True)
THRESH, SEVERE = -7.0, -15.0
WINTERS = {f'{y}-{(y + 1) % 100:02d}': (date(y, 12, 1), date(y + 1, 3, 1) - timedelta(days=1)) for y in (2023, 2024, 2025)}
NOW = '2026-27'
norm = lambda s: re.sub(r'\s+|\(산지\)', '', s)

# 관측소
stations = {}
for l in open(A / 'stn_aws.txt', encoding='utf-8'):
    if not re.match(r'\s+\d+\s', l): continue
    p = l.split()
    i = next(k for k, x in enumerate(p) if k > 8 and re.fullmatch(r'\d{10}', x))
    stations[int(p[0])] = {'stn': int(p[0]), 'lng': round(float(p[1]), 5), 'lat': round(float(p[2]), 5), 'ht': round(float(p[4]), 1),
                           'name': p[8], 'addr': ' '.join(p[i + 2:])}

# 시각별 기온 → 관측소·날짜별 비트
raw = sorted((A / 'raw').glob('*.txt'))
cold = collections.defaultdict(lambda: collections.defaultdict(int))
sev = collections.defaultdict(lambda: collections.defaultdict(int))
seen = collections.defaultdict(lambda: collections.defaultdict(int))
temps = collections.defaultdict(dict)  # 관측소 → 날짜 → [24] (올겨울만, 최근 7일 기온용)
hours = set()
for f in raw:
    tm = f.stem; d, h = date(int(tm[:4]), int(tm[4:6]), int(tm[6:8])), int(tm[8:10])
    hours.add((d, h))
    for l in open(f, encoding='utf-8', errors='replace'):
        if l[:12] != tm: continue
        p = l.split(); s, ta = int(p[1]), float(p[2])
        if s not in stations or ta <= -50: continue
        seen[s][d] |= 1 << h
        if d >= date(2026, 12, 1): temps[s].setdefault(d, [None] * 24)[h] = round(ta, 1)
        if ta <= THRESH:
            cold[s][d] |= 1 << h
            if ta <= SEVERE: sev[s][d] |= 1 << h

def span(s, a, b):
    days = [a + timedelta(n) for n in range((b - a).days + 1)]
    full = (1 << 24) - 1
    return {'start': a.isoformat(), 'cold': [cold[s][d] for d in days], 'severe': [sev[s][d] for d in days],
            'miss': [full & ~seen[s][d] for d in days]}

now_days = sorted({d for d, _ in hours if d >= date(2026, 12, 1)})
now_end = max((d for d in now_days if all((d, h) in hours for h in range(24))), default=None)
stats = collections.Counter()
for s, m in stations.items():
    if not seen[s]: stats['no_data'] += 1; continue
    out = {'stn': s, 'name': m['name'], 'ht': m['ht'], 'thresholdC': THRESH,
           'winters': {k: span(s, a, b) for k, (a, b) in WINTERS.items()}}
    (OUT / f'{s}.json').write_text(json.dumps(out, separators=(',', ':')))
    if now_end:
        n = span(s, date(2026, 12, 1), now_end)
        (OUT / 'now' / f'{s}.json').write_text(json.dumps({'stn': s, 'winter': NOW, 'start': '2026-12-01', 'through': now_end.isoformat(),
                                                            'thresholdC': THRESH, **{k: n[k] for k in ('cold', 'miss', 'severe')},
                                                            'temps': merge_temps(None, temps[s], now_end)}, separators=(',', ':')))
    stats['stations'] += 1

# 시군구 → 관측소
regions = json.load(open(R / 'web/src/data/regions.json'))
fulls = sorted(((norm(r['full']), r['code']) for r in regions), key=lambda x: -len(x[0]))
by = collections.defaultdict(list)
for s, m in stations.items():
    if not (OUT / f'{s}.json').exists(): continue
    code = next((c for f, c in fulls if norm(m['addr']).startswith(f)), None)
    if not code: stats['no_region'] += 1; continue
    by[code].append({'stn': s, 'name': m['name'], 'lat': m['lat'], 'lng': m['lng'], 'ht': m['ht'],
                     'addr': ' '.join(m['addr'].split()[1:])})
COMMUTE = sum(1 << h for h in (7, 8, 9, 18, 19, 20))
MAX_MISS = 3
for code, v in by.items():
    v.sort(key=lambda x: x['addr'])
    for x in v:  # 출퇴근 시간 기준 겨울별 날 수(목록·지역 페이지 요약용)
        w = json.load(open(OUT / f"{x['stn']}.json"))['winters']
        x['days'] = {k: sum(1 for c in w[k]['cold'] if c & COMMUTE) for k in w}
        miss = {k: sum(1 for m in w[k]['miss'] if m & COMMUTE) for k in w}
        # 출퇴근 시간 기록이 빠진 날이 MAX_MISS일 이하인 겨울만 숫자로 보여 줌(관측소 자체 결측; 3일 이하면 비교에 쓸 만함)
        x['full'] = {k: miss[k] <= MAX_MISS for k in w}
        x['miss'] = miss
(R / 'web/src/data/region_aws.json').write_text(json.dumps(by, ensure_ascii=False, separators=(',', ':')))
(OUT / 'region').mkdir(exist_ok=True)
for code, v in by.items():
    (OUT / 'region' / f'{code}.json').write_text(json.dumps(v, ensure_ascii=False, separators=(',', ':')))
cnt = [len(by.get(r['code'], [])) for r in regions]
print(dict(stats), '| 시각', len(hours), '| 올겨울 ~', now_end, '| 관측소 있는 시군구', sum(1 for c in cnt if c), '/', len(regions),
      '| 시군구당 관측소 중앙값', sorted(cnt)[len(cnt) // 2], '최대', max(cnt))
print('관측소 없는 시군구:', [r['full'] for r, c in zip(regions, cnt) if not c][:15])

"""기온 데이터 → 앱용.
입력: probe/ev/kma_hr/{stn}_{year}.json (기상청 ASOS 시간자료, 겨울 = year-12-01 ~ 다음해 2월 말)
      probe/ev/sigungu_station.json (시군구 → 가장 가까운/두 번째 관측소)
      probe/ev/kma/stations_2025.json (관측소 메타)
출력: web/public/weather/{stn}.json — 겨울별 날짜마다 24비트: cold(≤-7.0°C인 시각), miss(결측 시각)
      web/src/data/regions.json — 시군구 230곳 → 관측소
"""
import json, glob, collections
from pathlib import Path
R = Path(__file__).resolve().parents[2]
P = R / 'probe/ev'
OUT = R / 'web/public/weather'; OUT.mkdir(parents=True, exist_ok=True)
THRESH = -7.0
SEVERE = -15.0  # 인증 조건보다 훨씬 추운 날
WINTERS = [2023, 2024, 2025]

meta = {}
for it in json.load(open(P / 'kma/stations_2025.json'))['response']['body']['items']['item']:
    for s in it['stn_sfc']['info']:
        meta[s['stn_id']] = {'name': s['stn_ko'], 'ht': float(s['ht'])}
name2id = {v['name']: k for k, v in meta.items()}

stats = collections.Counter()
for stn in sorted({int(Path(f).name.split('_')[0]) for f in glob.glob(str(P / 'kma_hr/[0-9]*.json'))}):
    out = {'stn': stn, 'name': meta[stn]['name'], 'ht': meta[stn]['ht'], 'thresholdC': THRESH, 'winters': {}}
    for y in WINTERS:
        rows = json.load(open(P / f'kma_hr/{stn}_{y}.json'))
        days = collections.OrderedDict()
        for r in rows:
            d, h = r['tm'][:10], int(r['tm'][11:13])
            c, m, sv = days.setdefault(d, [0, 0, 0])
            ta = r['ta'].strip()
            if ta == '': days[d][1] = m | (1 << h); stats['miss'] += 1
            elif float(ta) <= THRESH:
                days[d][0] = c | (1 << h)
                if float(ta) <= SEVERE: days[d][2] = sv | (1 << h)
            stats['hours'] += 1
        out['winters'][f'{y}-{(y + 1) % 100:02d}'] = {'start': next(iter(days)), 'cold': [v[0] for v in days.values()], 'miss': [v[1] for v in days.values()], 'severe': [v[2] for v in days.values()]}
        stats['days'] += len(days)
    (OUT / f'{stn}.json').write_text(json.dumps(out, separators=(',', ':')))
    stats['stations'] += 1

ss = json.load(open(P / 'sigungu_station.json'))
cen = json.load(open(P / 'sigungu_centroids.json'))
regions = []
for code, v in sorted(ss.items()):
    sido, _, sgg = v['name'].partition(' ')
    if code == '36110': sgg = ''  # 세종은 시군구가 없음(원본 이름에 도로명 '한누리대로'가 붙어 있었음)
    alt = name2id.get(v['alt'])
    assert (OUT / f"{v['stn_id']}.json").exists(), (code, v)
    regions.append({'code': code, 'sido': sido, 'name': sgg or sido, 'full': f'{sido} {sgg}'.strip(),
                    'stn': v['stn_id'], 'stnName': v['stn'], 'km': v['km'], 'ht': v['ht'],
                    'lat': round(cen[code]['lat'], 4), 'lng': round(cen[code]['lng'], 4),
                    'alt': alt if alt and (OUT / f'{alt}.json').exists() else None, 'altName': v['alt'], 'altKm': v['alt_km']})
(R / 'web/src/data/regions.json').write_text(json.dumps(regions, ensure_ascii=False, indent=0))
print(dict(stats), '결측률', round(stats['miss'] / stats['hours'] * 100, 2), '% | 지역', len(regions), '| 2nd 관측소 없음', sum(1 for r in regions if not r['alt']))

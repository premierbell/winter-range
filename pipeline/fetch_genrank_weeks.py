"""GenRank 전기차 질문(active)마다 최근 측정 4주 결과 받기 → genrank/{slug}/{week}.json
이미 받은 주는 건너뛴다. 키는 ~/genrank/.env 의 GENRANK_API_KEY (출력하지 않음)."""
import json, subprocess, sys, time
from pathlib import Path
HERE = Path(__file__).resolve().parent
BASE = 'https://www.genrank.com/api/v2'
KEY = next(l.split('=', 1)[1].strip() for l in open(HERE.parents[1] / '.env') if l.startswith('GENRANK_API_KEY='))

def get(path):
    time.sleep(2.2)  # 분당 30회 한도 아래로
    r = subprocess.run(['curl', '-s', '-m', '40', '-H', f'Authorization: Bearer {KEY}', f'{BASE}{path}'], capture_output=True, text=True)
    return json.loads(r.stdout)

_q = json.load(open(HERE / 'q_products-vehicles-ev.json')); _q = _q.get('questions') or _q.get('items')
qs = [q['slug'] for q in _q if q['status'] == 'active']
calls = 0
for slug in qs:
    h = get(f'/questions/{slug}/history?language=ko'); calls += 1
    weeks = sorted({p['week_start'] for p in h.get('points', [])})[-4:]
    d = HERE / 'genrank' / slug; d.mkdir(parents=True, exist_ok=True)
    for w in weeks:
        f = d / f'{w}.json'
        if f.exists(): continue
        r = get(f'/questions/{slug}/results?language=ko&week={w}'); calls += 1
        if r.get('week_start') != w: print('주 불일치', slug, w, r.get('error')); continue
        f.write_text(json.dumps(r, ensure_ascii=False))
        print(slug, w, len(r.get('responses', [])), '응답')
print('호출', calls)

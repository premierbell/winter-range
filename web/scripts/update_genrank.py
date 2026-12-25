"""GenRank 새 주 측정이 나오면 AI 답변 인용문을 다시 만든다(GitHub Actions에서 주 몇 번 실행).

1. 전기차 카테고리의 active 질문 목록 → 질문마다 측정 주 목록(history)
2. 가장 최근 주가 quotes.json에 이미 있으면 여기서 끝(호출 약 8번)
3. 질문마다 최근 4주 결과를 받아 원본 폴더에 저장
   - 로컬: probe/ev/genrank (비공개, 이미 받은 주는 다시 안 받음)
   - Actions: 임시 폴더(작업이 끝나면 지워짐) → GenRank 원본 응답은 저장소에 올라가지 않는다
4. 사람이 확인한 이름(cars.json names, '확인됨')에 새 주를 더해 줌 → 차 목록·'이번 주 언급'이 새 주 기준으로
5. 처음 보는 이름은 화면에 쓰지 않고 genrank_review.json(이름·횟수만)에 올려 다음 검토 때 판정
6. build_quotes.py로 인용문 다시 만들기(같아요 판정은 줄 숫자를 매번 다시 확인)
7. build_winter_talk.py로 'AI 답변이 겨울 숫자를 말했나' 다시 세기(소개 페이지)

키: 환경변수 GENRANK_API_KEY 또는 ~/genrank/.env (출력하지 않음)
한도: 분당 30(일요일 10) → 호출 사이 2.2초(일요일 6.5초)
"""
import datetime, json, os, subprocess, sys, tempfile, time
from pathlib import Path

R = Path(__file__).resolve().parents[2]
WEB = R / 'web'
BASE = 'https://www.genrank.com/api/v2'
CAT = 'products-vehicles-ev'
CARS = WEB / 'src/data/cars.json'
QUOTES = WEB / 'src/data/quotes.json'
REVIEW = WEB / 'src/data/genrank_review.json'


def key():
    k = os.environ.get('GENRANK_API_KEY', '').strip()
    if not k and (R / '.env').exists():
        k = next((l.split('=', 1)[1].strip() for l in open(R / '.env') if l.startswith('GENRANK_API_KEY=')), '')
    if not k: sys.exit('GENRANK_API_KEY 없음')
    return k


sys.stdout.reconfigure(line_buffering=True)
KEY = key()
GAP = 6.5 if datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).weekday() == 6 else 2.2
calls = 0


def get(path):
    global calls
    for t in range(4):
        time.sleep(GAP * (t + 1))
        calls += 1
        r = subprocess.run(['curl', '-s', '-m', '60', '-w', '\n%{http_code}', '-H', f'Authorization: Bearer {KEY}', BASE + path],
                           capture_output=True, text=True)
        body, _, code = r.stdout.rpartition('\n')
        if code == '200':
            return json.loads(body)
        print(f'  {path.split("?")[0]} → {code or "응답 없음"}, 다시 시도', flush=True)
    sys.exit(f'GenRank 호출 실패: {path.split("?")[0]}')


def main():
    force = '--force' in sys.argv
    qs = [q['slug'] for q in get(f'/categories/{CAT}/questions?language=ko')['questions'] if q['status'] == 'active']
    weeks = {}
    for slug in qs:
        weeks[slug] = sorted({p['week_start'] for p in get(f'/questions/{slug}/history?language=ko').get('points', [])})[-4:]
    newest = max(w for ws in weeks.values() for w in ws)
    have = json.load(open(QUOTES))['weeks']
    print(f'질문 {len(qs)}개 · GenRank 최근 주 {newest} · 사이트 {have[-1]}')
    if newest <= have[-1] and not force:
        print(f'새 주 없음 → 끝 (호출 {calls})')
        return

    local = R / 'probe/ev/genrank'
    tmp = None
    if local.is_dir() and not os.environ.get('CI'):
        src = local
    else:
        tmp = tempfile.TemporaryDirectory()
        src = Path(tmp.name)
    for slug, ws in weeks.items():
        d = src / slug
        d.mkdir(parents=True, exist_ok=True)
        for w in ws:
            f = d / f'{w}.json'
            if f.exists(): continue
            r = get(f'/questions/{slug}/results?language=ko&week={w}')
            if r.get('week_start') != w:
                print('  주 불일치', slug, w); continue
            f.write_text(json.dumps(r, ensure_ascii=False))
    print(f'원본 받기 끝 (호출 {calls})')

    # 이름별로 나온 주 모으기
    cars = json.load(open(CARS))
    names = cars['names']
    seen, unknown = {}, {}
    recent = sorted({w for ws in weeks.values() for w in ws})[-4:]
    for slug, ws in weeks.items():
        for w in ws:
            f = src / slug / f'{w}.json'
            if w not in recent or not f.exists(): continue
            for resp in json.load(open(f))['responses']:
                if resp.get('status') != 'ok': continue
                for e in resp['entities']:
                    n = e['name']
                    if n in names:
                        seen.setdefault(n, set()).add(w)
                    else:
                        u = unknown.setdefault(n, {'name': n, 'slug': e.get('slug'), 'count': 0, 'weeks': set(), 'questions': set()})
                        u['count'] += 1; u['weeks'].add(w); u['questions'].add(slug)
    added = 0
    for n, ws in seen.items():
        old = set(names[n]['weeks'])
        if ws - old:
            names[n]['weeks'] = sorted(old | ws); added += 1
    CARS.write_text(json.dumps(cars, ensure_ascii=False, indent=1))
    review = sorted(({**u, 'weeks': sorted(u['weeks']), 'questions': sorted(u['questions'])} for u in unknown.values()),
                    key=lambda u: -u['count'])
    REVIEW.write_text(json.dumps({'note': '아직 판정하지 않은 이름(화면에 안 나옴). 검토 후 name_overrides/별칭표에 반영',
                                  'weeks': recent, 'names': review}, ensure_ascii=False, indent=1))
    print(f'확인된 이름 {len(seen)}개 중 새 주 추가 {added}개 · 처음 보는 이름 {len(review)}개(검토 목록)')

    env = {**os.environ, 'GENRANK_DIR': str(src)}
    subprocess.run([sys.executable, '-I', str(WEB / 'scripts/build_quotes.py')], env=env, check=True)
    subprocess.run([sys.executable, '-I', str(WEB / 'scripts/build_winter_talk.py')], env=env, check=True)
    if tmp: tmp.cleanup()
    print(f'끝 (호출 {calls})')


if __name__ == '__main__':
    main()

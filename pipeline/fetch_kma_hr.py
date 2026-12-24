"""기상청 ASOS 시간자료: 시군구에 연결된 관측소(1·2순위) × 지난 3번 겨울(12~2월).

중간에 끊어도 된다: 관측소·겨울 하나가 끝날 때마다 kma_hr/{stn}_{year}.json 으로 저장하고,
다시 실행하면 이미 있는 파일은 건너뛴다. 진행 상황은 kma_hr/_progress.log.
키는 ~/genrank/.env 의 DATA_GO_KR_KEY (출력하지 않음).
"""
import json, os, subprocess, sys, time, urllib.parse
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / 'kma_hr'
LOG = OUT / '_progress.log'
WINTERS = {2023: ('20231201', '20240229'), 2024: ('20241201', '20250228'), 2025: ('20251201', '20260228')}
URL = 'https://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList'

def key():
    for line in open(HERE.parents[1] / '.env'):
        if line.startswith('DATA_GO_KR_KEY='):
            return urllib.parse.quote(line.split('=', 1)[1].strip(), safe='')
    sys.exit('DATA_GO_KR_KEY 없음')

def log(msg):
    with open(LOG, 'a') as f: f.write(time.strftime('%H:%M:%S ') + msg + '\n')

def call(k, stn, s, e, page):
    q = f'serviceKey={k}&pageNo={page}&numOfRows=900&dataType=JSON&dataCd=ASOS&dateCd=HR&startDt={s}&startHh=00&endDt={e}&endHh=23&stnIds={stn}'
    for attempt in range(4):
        r = subprocess.run(['curl', '-s', '-m', '40', f'{URL}?{q}'], capture_output=True, text=True)
        try:
            body = json.loads(r.stdout)['response']
            code = body['header']['resultCode']
            if code == '00':
                b = body['body']
                return b['items']['item'] if b.get('items') else [], int(b['totalCount'])
            if code == '03':  # NODATA
                return [], 0
            log(f'{stn} {s} p{page} 응답코드 {code} {body["header"].get("resultMsg")}')
            if code in ('22', '30', '31', '32', '33'):  # 한도 초과·키 문제 → 멈춤
                sys.exit(f'중단: 코드 {code}')
        except (ValueError, KeyError) as ex:
            log(f'{stn} {s} p{page} 파싱 실패({ex.__class__.__name__}) 재시도 {attempt + 1}')
        time.sleep(3 * (attempt + 1))
    raise RuntimeError(f'{stn} {s} p{page} 4번 실패')

def stations():
    m = json.load(open(HERE / 'sigungu_station.json'))
    info = json.load(open(HERE / 'kma/stations_2025.json'))['response']['body']['items']['item'][0]['stn_sfc']['info']
    name2id = {x['stn_ko']: x['stn_id'] for x in info}
    ids = {v['stn_id'] for v in m.values()} | {name2id[v['alt']] for v in m.values() if v['alt'] in name2id}
    return sorted(ids)

def main():
    OUT.mkdir(exist_ok=True)
    k = key()
    todo = [(s, y) for s in stations() for y in WINTERS if not (OUT / f'{s}_{y}.json').exists()]
    log(f'시작: 남은 {len(todo)}개 (관측소×겨울)')
    for i, (stn, y) in enumerate(todo, 1):
        s, e = WINTERS[y]
        rows, total = call(k, stn, s, e, 1)
        page = 1
        while len(rows) < total:
            page += 1
            more, _ = call(k, stn, s, e, page)
            if not more: break
            rows += more
            time.sleep(0.3)
        tmp = OUT / f'.{stn}_{y}.tmp'
        tmp.write_text(json.dumps(rows, ensure_ascii=False))
        tmp.rename(OUT / f'{stn}_{y}.json')
        log(f'[{i}/{len(todo)}] {stn} {y}겨울 {len(rows)}행')
        time.sleep(0.3)
    log('끝')

if __name__ == '__main__':
    main()

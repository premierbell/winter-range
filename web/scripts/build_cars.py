"""앱용 차 데이터 만들기.

입력: ../data/car_aliases.json (별칭표, probe/ev/build_aliases.py로 생성 후 사람이 검토)
      ../data/careff_match.json (에너지공단 표시연비 ↔ 인증 트림, probe/ev/match_careff.py)
      ../data/name_decisions_draft.json (이름 → 차종·트림·코드·판정, probe/ev/draft_name_decisions.py + data/name_overrides.json)
      ../probe/price/raw/sigagap_2026.csv (행정안전부 차량 시가표준액 2026, 서울 열린데이터광장)
출력: src/data/cars.json

이름 상태: 확인됨(화면에 나옴) / 대기(확인 전, 화면에 안 나옴) / 제외(사유와 함께 남김).
"""
import csv, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # ~/genrank
OUT = Path(__file__).resolve().parents[1] / 'src/data/cars.json'
REVIEWED = '2026-12-24'                              # 별칭표 사람 검토일

GROUP = {  # 화면의 차급 탭
    '경차': '경·소형', '경·소형 SUV': '경·소형', '소형 해치백': '경·소형',
    '소형 SUV': '소형·준중형 SUV', '준중형 SUV': '소형·준중형 SUV',
    '중형 SUV': '중형 SUV·CUV', '중형 CUV': '중형 SUV·CUV', '중형 SUV(6인승)': '중형 SUV·CUV',
    '대형 SUV': '대형 SUV',
    '준중형': '세단', '중형 세단': '세단', '준대형 세단': '세단', '대형 세단': '세단',
    '준대형': '세단', '대형': '세단', '스포츠 세단': '세단', '스포츠 쿠페': '세단',
    '픽업(화물)': '픽업',
}
DOMESTIC = ('기아', '현대', '제네시스', 'KGM')

# 시가표준액 차명 패턴(차종 단위). 없는 차는 가격 정보 없음.
PRICE = {
    'kia-ray-ev': r'^레이EV$', 'hyundai-casper-ev': r'^캐스퍼일렉트릭$', 'kia-ev3': r'^EV3$', 'kia-ev4': r'^EV4$',
    'kia-ev6': r'^EV6$', 'kia-ev9': r'^EV9$', 'kia-niro-ev': r'^니로EV$', 'hyundai-kona-ev': r'^코나일렉트릭$',
    'hyundai-ioniq5': r'^아이오닉5$', 'hyundai-ioniq6': r'^아이오닉6$', 'hyundai-ioniq9': r'^아이오닉9$',
    'genesis-gv60': r'^GV60$', 'tesla-model-y': r'^Model Y', 'tesla-model-3': r'^Model 3', 'tesla-model-x': r'^Model X',
    'byd-atto3': r'ATTO3', 'volvo-ex30': r'^EX30', 'vw-id4': r'^ID\.4', 'kgm-torres-evx': r'^토레스EVX$',
    'kgm-musso-ev': r'^무쏘EV$', 'polestar-2': r'^Polestar 2', 'polestar-4': r'^Polestar 4',
    'audi-q4': r'^Q4 ', 'audi-q6': r'^S?Q6 ', 'porsche-taycan': r'^Taycan', 'benz-eqe': r'^(AMG )?EQE',
    'benz-eqs': r'^(AMG )?EQS', 'benz-eqb': r'^EQB', 'bmw-i4': r'^i4 ', 'bmw-i5': r'^i5 ', 'bmw-ix': r'^iX (M60|xDrive)',
    'lotus-eletre': r'^ELETRE',
    # 12/24 추가 차종(시가표준액에 있는 것만. ES90·GLB·ID.5·7X·허머 EV는 표에 없음)
    'tesla-model-s': r'^Model S (AWD|Plaid)$', 'bmw-ix1': r'^iX1', 'byd-seal': r'^BYD SEAL', 'benz-eqa': r'^EQA',
    'mini-aceman': r'Aceman', 'mini-cooper-se': r'^MINI Cooper SE$', 'volvo-ex40': r'^((XC|C)40 Recharge|EX40)',
    'porsche-macan-ev': r'^Macan', 'genesis-gv70e': r'^GV70$', 'genesis-g80e': r'^G80$',
}

def price_rows():
    rows = csv.DictReader(open(ROOT / 'probe/price/raw/sigagap_2026.csv', encoding='cp949'))
    return [(r['차명'].strip(' ?'), int(r['기준가격'].strip().replace(',', '')) * 1000)
            for r in rows if r['연료원'].strip() == '전기']

def main():
    src = json.load(open(ROOT / 'data/car_aliases.json'))
    prices = price_rows()
    cm = json.load(open(ROOT / 'data/careff_match.json'))
    dec = json.load(open(ROOT / 'data/name_decisions_draft.json'))
    cars = []
    for m in src['models']:
        lab = {x['trim']: x['careff'] for x in cm[m['key']]['trims']}
        def label(tn):
            xs = lab.get(tn) or []
            if not xs: return None
            ks = sorted({x['km'] for x in xs})
            return {'min': ks[0], 'max': ks[-1], 'year': max(x['year'] for x in xs), 'names': [x['name'] for x in xs]}
        p = [won for name, won in prices if m['key'] in PRICE and re.search(PRICE[m['key']], name)]
        brand = m['display'].split()[0]
        cars.append({
            'key': m['key'], 'name': m['display'], 'segment': m['segment'],
            'group': GROUP[m['segment']], 'origin': '국산' if brand in DOMESTIC else '수입',
            'price': {'min': min(p), 'max': max(p), 'basis': '시가표준액 2026'} if p else None,
            'trims': [{
                'name': t['trim'], 'roomKm': t['room_km'], 'lowKm': t['low_km'],
                'label': label(t['trim']) if not t['superseded'] else None,  # 표시연비(제조사·라벨 값). 없으면 화면은 roomKm
                'roomCityKm': t['room_city'], 'roomHwyKm': t['room_hwy'],
                'lowCityKm': t['low_city'], 'lowHwyKm': t['low_hwy'],
                'certDate': t['cert_date'].replace('/', '-'), 'certNo': t['cert_no'],
                'current': not t['superseded'], 'oldReason': t.get('superseded_reason'),
            } for t in m['trims']],
        })
    names = {}
    for d in dec['names']:
        n = {'status': d['status'], 'checked': d.get('reviewed', REVIEWED), 'weeks': d['weeks']}
        if d['status'] == '확인됨':
            n.update(car=d['car'], trims=d.get('trims', []), notes=d.get('notes', []), verdict=d.get('verdict'))
            if d.get('verdictEvidence'): n['evidence'] = d['verdictEvidence']
            if d.get('memo'): n['memo'] = d['memo']
            if d.get('diffCandidates') and d.get('verdict') != 'diff': n['diffCandidates'] = d['diffCandidates']  # 검토용, 화면엔 안 씀
        else:
            n['code'] = d['code']
        names[d['name']] = n
    codes = dec['codes']
    out = {
        'sources': {
            'range': '국립환경과학원 전기차 1회충전주행거리 인증정보 (공공데이터포털 15119895, 공공누리 1유형)',
            'label': '한국에너지공단 자동차 표시연비 목록 (공공데이터포털 15139827, 이용허락 제한 없음) — 제조사·라벨 표기 주행거리, 저온값 없음',
            'price': '행정안전부 차량 시가표준액 2026 (서울 열린데이터광장 OA-22864) — 세금 기준가, 실제 판매가·보조금과 다름',
        },
        'cars': sorted(cars, key=lambda c: c['name']),
        'names': dict(sorted(names.items())),
        'codes': codes,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    cur = sum(1 for c in cars for t in c['trims'] if t['current'])
    print(f"차종 {len(cars)} · 지금 트림 {cur} · 가격 있음 {sum(1 for c in cars if c['price'])} · 이름 {len(names)} → {OUT}")

if __name__ == '__main__':
    sys.exit(main())

"""GenRank 전기차 이름 -> 차종 -> 국립환경과학원 인증 트림 별칭표 초안 생성.
입력: probe/ev/r_*.json (GenRank 결과), probe/ev/range/all.json (인증)
출력: data/car_aliases.json"""
import json, re, glob, collections

# key, 표시 이름, 차급, GenRank 이름 패턴, 인증 차명 패턴, 인증 업체 패턴
M = [
 ('kia-ev3','기아 EV3','소형 SUV',r'EV3',r'^EV3',r'기아'),
 ('kia-ev4','기아 EV4','준중형',r'EV4',r'^EV4',r'기아'),
 ('kia-ev5','기아 EV5','준중형 SUV',r'EV5',r'^EV5',r'기아'),
 ('kia-ev6','기아 EV6','중형 CUV',r'EV6',r'^EV6',r'기아'),
 ('kia-ev9','기아 EV9','대형 SUV',r'EV9',r'^EV9',r'기아'),
 ('kia-ray-ev','기아 레이 EV','경차',r'^(기아 )?레이\b',r'^레이 EV$',r'기아'),
 ('kia-niro-ev','기아 니로 EV','소형 SUV',r'니로',r'^니로',r'기아'),
 ('hyundai-casper-ev','현대 캐스퍼 일렉트릭','경·소형 SUV',r'캐스퍼',r'^캐스퍼 EV',r'현대'),
 ('hyundai-kona-ev','현대 코나 일렉트릭','소형 SUV',r'코나',r'^코나 일렉트릭',r'현대'),
 ('hyundai-ioniq5','현대 아이오닉 5','중형 CUV',r'아이오닉\s?5',r'^아이오닉5(?! N$)',r'현대'),
 ('hyundai-ioniq6','현대 아이오닉 6','중형 세단',r'아이오닉\s?6',r'^아이오닉6(?! FL N$)',r'현대'),
 ('hyundai-ioniq9','현대 아이오닉 9','대형 SUV',r'아이오닉\s?9',r'^아이오닉9',r'현대'),
 ('genesis-gv60','제네시스 GV60','소형 SUV',r'GV60',r'^GV60',r'현대'),
 ('genesis-gv70e','제네시스 GV70 전동화','중형 SUV',r'GV70',r'^GV70 Electrified',r'현대'),
 ('genesis-g80e','제네시스 G80 전동화','대형 세단',r'G80',r'^G80 Electrified',r'현대'),
 ('tesla-model-y','테슬라 모델 Y','중형 SUV',r'(모델|Model)\s?Y(?!\s?L\b)',r'^Model Y(?! L\b)',r'테슬라'),
 ('tesla-model-y-l','테슬라 모델 Y L','중형 SUV(6인승)',r'(모델|Model)\s?Y\s?L\b',r'^Model Y L\b',r'테슬라'),
 ('tesla-model-3','테슬라 모델 3','중형 세단',r'(모델|Model)\s?3',r'^Model 3',r'테슬라'),
 ('tesla-model-x','테슬라 모델 X','대형 SUV',r'(모델|Model)\s?X',r'^Model X',r'테슬라'),
 ('byd-dolphin','BYD 돌핀','소형 해치백',r'돌핀|Dolphin',r'DOLPHIN',r'비와이디'),
 ('byd-atto3','BYD 아토 3','소형 SUV',r'아토\s?3|Atto',r'ATTO3',r'비와이디'),
 ('byd-sealion7','BYD 씨라이언 7','중형 SUV',r'씨라이언',r'SEALION 7',r'비와이디'),
 ('volvo-ex30','볼보 EX30','소형 SUV',r'EX30',r'EX30',r'볼보'),
 ('volvo-ex90','볼보 EX90','대형 SUV',r'EX90',r'EX90',r'볼보'),
 ('polestar-2','폴스타 2','중형 세단',r'폴스타\s?2',r'Polestar 2',r'폴스타'),
 ('polestar-4','폴스타 4','중형 SUV',r'폴스타\s?4',r'Polestar 4',r'폴스타'),
 ('bmw-ix3','BMW iX3','중형 SUV',r'iX3',r'iX3',r'BMW'),
 ('bmw-ix','BMW iX','대형 SUV',r'\biX\b(?!\d)',r'^BMW iX [xM]',r'BMW'),
 ('bmw-i4','BMW i4','중형 세단',r'\bi4\b',r'BMW i4',r'BMW'),
 ('bmw-i5','BMW i5','준대형 세단',r'\bi5\b',r'BMW i5',r'BMW'),
 ('kgm-torres-evx','KGM 토레스 EVX','중형 SUV',r'토레스',r'^토레스 EVX(?! 밴)',r'케이지'),
 ('kgm-musso-ev','KGM 무쏘 EV','픽업(화물)',r'무쏘',r'MUSSO EV',r'케이지'),
 ('vw-id4','폭스바겐 ID.4','준중형 SUV',r'ID\.?4',r'ID\.4',r'폭스바겐'),
 ('audi-q4','아우디 Q4 e-tron','준중형 SUV',r'Q4',r'^Q4',r'폭스바겐'),
 ('audi-q6','아우디 Q6 e-tron','중형 SUV',r'Q6',r'^Q6',r'폭스바겐'),
 ('audi-a6e','아우디 A6 e-tron','준대형 세단',r'A6',r'^A6 e-tron',r'폭스바겐'),
 ('porsche-taycan','포르쉐 타이칸','스포츠 세단',r'타이칸|Taycan',r'^타이칸(?! 크로스)',r'포르쉐'),
 ('benz-eqe','벤츠 EQE','준대형',r'EQE',r'Benz EQE',r'메르세데스'),
 ('benz-eqs','벤츠 EQS','대형',r'EQS',r'Benz EQS',r'메르세데스'),
 ('benz-eqb','벤츠 EQB','소형 SUV',r'EQB',r'EQB',r'메르세데스'),
 ('lotus-eletre','로터스 엘레트라','대형 SUV',r'엘레트라|Eletre',r'ELETRE',r'로터스'),
 ('maserati-gt-folgore','마세라티 그란투리스모 폴고레','스포츠 쿠페',r'그란투리스모',r'GranTurismo Folgore',r'스텔란티스'),
 # 12/24 추가: 최근 4주에 나온 새 차종(국내 인증 있음)
 ('volvo-es90','볼보 ES90','대형 세단',r'ES90',r'ES90',r'볼보'),
 ('tesla-model-s','테슬라 모델 S','대형 세단',r'(모델|Model)\s?S\b',r'^Model S',r'테슬라'),
 ('bmw-ix1','BMW iX1','소형 SUV',r'iX1',r'iX1',r'BMW'),
 ('byd-seal','BYD 씰','중형 세단',r'BYD 씰|BYD Seal\b',r'^BYD SEAL',r'비와이디'),
 ('benz-eqa','벤츠 EQA','소형 SUV',r'EQA',r'EQA',r'벤츠'),
 ('benz-glb-ev','벤츠 GLB 일렉트릭','소형 SUV',r'GLB',r'GLB',r'벤츠'),
 ('mini-aceman','MINI 에이스맨','소형 SUV',r'에이스맨|Aceman',r'Aceman',r'BMW'),
 ('mini-cooper-se','MINI 쿠퍼 SE','소형 해치백',r'(쿠퍼|Cooper)\s?SE',r'Cooper SE',r'BMW'),
 ('volvo-ex40','볼보 EX40 (XC40·C40 리차지)','소형 SUV',r'(?<![A-Za-z])(XC40|C40|EX40)',r'(?<![A-Za-z])(XC40|C40|EX40)',r'볼보'),
 ('vw-id5','폭스바겐 ID.5','준중형 SUV',r'ID\.5',r'ID\.5',r'폭스바겐'),
 ('porsche-macan-ev','포르쉐 마칸 EV','중형 SUV',r'마칸|Macan',r'^마칸',r'포르쉐'),
 ('zeekr-7x','지커 7X','중형 SUV',r'지커\s?7X|Zeekr 7X',r'^7X',r'지커'),
 ('gmc-hummer-ev','GMC 허머 EV','대형 SUV',r'허머|Hummer',r'허머',r'지엠'),
]
EXCLUDE = [  # (패턴, 사유)
 (r'슈퍼차저','차가 아님(충전망)'), (r'전동스쿠터','차가 아님(전동스쿠터)'), (r'^베가 T','차가 아님(농업용 등)'),
 (r'^아우디$|^포르쉐$','브랜드만 언급'), (r'^아이오닉 \(전기차\)$','차종 불명확'),
 (r'에스컬레이드|루시드|실버라도|Bolt|닛산 리프','국내 인증 기록 없음(2021~2026)'),
]
# 참고: 인증 차명의 '개조차'는 부분변경(페이스리프트) 모델이다(예: 2024 신형 EV6).

def num(x):
    try: return round(float(x))
    except (TypeError, ValueError): return None

def main():
    cert = json.load(open('probe/ev/range/all.json'))
    ents = collections.Counter()
    for f in glob.glob('probe/ev/r_*.json'):
        for r in json.load(open(f)).get('responses', []):
            for e in r.get('entities', []): ents[e['name']] += 1
    assigned, excluded = {}, {}
    for name in ents:
        why = next((w for p, w in EXCLUDE if re.search(p, name)), None)
        if why: excluded[name] = why; continue
        hits = [m[0] for m in M if re.search(m[3], name)]
        if len(hits) == 1: assigned[name] = hits[0]
        else: excluded[name] = f'자동 매칭 실패({len(hits)}개): {hits}'
    models = []
    for key, disp, seg, _, cr, mk in M:
        trims = {}
        for r in cert:
            if not (re.search(mk, r['officenm']) and re.search(cr, r['vehnm'])): continue
            room, low = num(r['dstchrrdistrtempcpx']), num(r['dstchrrdistlowtmpcpx'])
            if not (room and low): continue  # 변경인증 등 값 없는 행
            k = re.sub(r'\s+', '', r['vehnm'])  # 'EQE350 +'와 'EQE 350 +'는 같은 트림
            prev = trims.get(k)
            if prev and prev['cert_date'] >= r['emiscertidate']: continue
            trims[k] = dict(trim=r['vehnm'], room_km=room, low_km=low,
                room_city=num(r['dstchrrdistrtempcty']), room_hwy=num(r['dstchrrdistrtemphway']),
                low_city=num(r['dstchrrdistlowtmpcty']), low_hwy=num(r['dstchrrdistlowtmphway']),
                cert_date=r['emiscertidate'], cert_no=r['emiscertino'],
                facelift=bool(re.search(r'개조차|\bFL\b', r['vehnm'])))  # 아이오닉6는 'FL'로 표기
        # 구형 자동 판단은 확실한 경우만: 부분변경('개조차') 트림이 있으면 그보다 먼저 인증된 일반 트림은 구형.
        # 그 밖의 단종 여부는 데이터로 알 수 없어 사람이 검토한다(review 필드).
        fl=[t['cert_date'] for t in trims.values() if t['facelift']]
        first_fl=min(fl) if fl else None
        newest=max((t['cert_date'] for t in trims.values()), default='')
        for t in trims.values():
            t['superseded']=bool(first_fl and not t['facelift'] and t['cert_date']<first_fl)
            t['superseded_reason']='부분변경 전' if t['superseded'] else None
            # 2026-12-24 결정: 같은 차종에 2023년 이후 인증이 있으면 2022년 이전 인증은 '이전 버전'(펼치기에서만, 중고차용)
            if not t['superseded'] and newest>='2023' and t['cert_date']<'2023':
                t['superseded']=True; t['superseded_reason']='이전 버전(2022년 이전 인증)'
        models.append(dict(key=key, display=disp, segment=seg,
            genrank_names=sorted(k for k, v in assigned.items() if v == key),
            trims=sorted(trims.values(), key=lambda t: t['trim']), review='2026-12-24 검토: 구형 트림은 superseded(기본 화면 제외, 펼치기에서 중고차용으로 표시)'))
    out = dict(source_genrank='GenRank v2 products-vehicles-ev (질문 7개)',
               source_cert='국립환경과학원 전기차 1회충전주행거리 인증정보 2021~2026',
               models=models, excluded=excluded)
    json.dump(out, open('data/car_aliases.json', 'w'), ensure_ascii=False, indent=1)
    print('연결', len(assigned), '/ 제외', len(excluded))
    for k, v in excluded.items(): print('  제외:', k, '→', v)
    for m in models:
        t = m['trims']; new = [x for x in t if not x['superseded']]
        lo = [x['low_km'] for x in new]; ro = [x['room_km'] for x in new]
        flag = f" (부분변경 전 {len(t)-len(new)}개 제외)" if len(t) != len(new) else ''
        rng = f"저온 {min(lo)}~{max(lo)} / 상온 {min(ro)}~{max(ro)}" if new else '최신 인증 없음'
        print(f"  {m['display']:<14} 이름 {len(m['genrank_names'])} | 트림 {len(new)}{flag} | {rng}")

if __name__ == '__main__': main()

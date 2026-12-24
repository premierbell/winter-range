"""한국에너지공단 표시연비(CAREFF_LIST) — 차종별 모델명 키워드로 받아 전기차만 저장. probe/ev/careff/{key}.json"""
import subprocess, urllib.parse, json, time
from pathlib import Path
R = Path(__file__).resolve().parents[2]
key = [l.split('=', 1)[1].strip() for l in open(R / '.env') if l.startswith('DATA_GO_KR_KEY=')][0]
K = urllib.parse.quote(key, safe='')
Q = {'kia-ev3':['EV3'],'kia-ev4':['EV4'],'kia-ev5':['EV5'],'kia-ev6':['EV6'],'kia-ev9':['EV9'],'kia-ray-ev':['레이'],'kia-niro-ev':['니로'],
 'hyundai-casper-ev':['캐스퍼'],'hyundai-kona-ev':['코나'],'hyundai-ioniq5':['아이오닉5','아이오닉 5'],'hyundai-ioniq6':['아이오닉6','아이오닉 6'],'hyundai-ioniq9':['아이오닉9','아이오닉 9'],
 'genesis-gv60':['GV60'],'genesis-gv70e':['GV70'],'genesis-g80e':['G80'],'tesla-model-y':['Model Y'],'tesla-model-y-l':['Model Y L'],'tesla-model-3':['Model 3'],'tesla-model-x':['Model X'],'tesla-model-s':['Model S'],
 'byd-dolphin':['DOLPHIN','돌핀'],'byd-atto3':['ATTO','아토'],'byd-sealion7':['SEALION','씨라이언'],'byd-seal':['SEAL','씰'],
 'volvo-ex30':['EX30'],'volvo-ex90':['EX90'],'volvo-es90':['ES90'],'volvo-ex40':['EX40','XC40','C40'],'polestar-2':['Polestar 2','폴스타 2','폴스타2'],'polestar-4':['Polestar 4','폴스타 4','폴스타4'],
 'bmw-ix3':['iX3'],'bmw-ix':['iX '],'bmw-i4':['i4'],'bmw-i5':['i5'],'bmw-ix1':['iX1'],'mini-aceman':['Aceman','에이스맨'],'mini-cooper-se':['Cooper SE','쿠퍼'],
 'kgm-torres-evx':['토레스','TORRES'],'kgm-musso-ev':['MUSSO','무쏘'],'vw-id4':['ID.4'],'vw-id5':['ID.5'],'audi-q4':['Q4'],'audi-q6':['Q6'],'audi-a6e':['A6'],
 'porsche-taycan':['타이칸','Taycan'],'porsche-macan-ev':['마칸','Macan'],'benz-eqe':['EQE'],'benz-eqs':['EQS'],'benz-eqb':['EQB'],'benz-eqa':['EQA'],'benz-glb-ev':['GLB'],
 'lotus-eletre':['ELETRE','엘레트라'],'maserati-gt-folgore':['Folgore','폴고레'],'zeekr-7x':['7X'],'gmc-hummer-ev':['허머','HUMMER']}
out = R / 'probe/ev/careff'; out.mkdir(exist_ok=True)
for mk, qs in Q.items():
    seen = {}
    for q in qs:
        it, page = [], 1
        while True:
            url = f"https://apis.data.go.kr/B553530/CAREFF/CAREFF_LIST?serviceKey={K}&pageNo={page}&numOfRows=100&apiType=JSON&q2=" + urllib.parse.quote(q)
            for t in range(3):
                try:
                    d = json.loads(subprocess.run(['curl', '-s', '-m', '25', url], capture_output=True, text=True).stdout); break
                except Exception: time.sleep(2)
            b = d['response']['body']; x = (b['items'] or {}).get('item', []) if b['items'] else []
            it += x if isinstance(x, list) else [x]
            if page * 100 >= int(b['totalCount']): break
            page += 1; time.sleep(0.3)
        for i in it:
            if i.get('FUEL_NM') == '전기' or i.get('CAR_TYPE') == '전기':
                seen[(i['MODEL_NM'].strip(), i['YEAR'], i['COMP_NM'])] = i
        time.sleep(0.3)
    (out / f'{mk}.json').write_text(json.dumps(list(seen.values()), ensure_ascii=False, indent=1))
    print(f'{mk:22} {len(seen):3}건', sorted({k[2] for k in seen})[:3])

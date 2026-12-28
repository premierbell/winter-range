"""시군구별 공용 충전소 → web/public/chargers/{code}.json

출처: 한국환경공단 전기자동차 충전소 정보(getChargerInfo). 시군구 하나에 호출 1번(230회, 일일 한도 1,000회 안).
- 운영 중(delYn=N)이고 누구나 쓸 수 있는(limitYn=N) 충전기만.
  단, limitYn=N이어도 실제로는 제한된 곳이 섞여 있어(춘천 실측: 아파트 90곳, 설명에 '외부인 사용불가' 등)
  아파트(kindDetail H001 또는 이름에 '아파트')와 설명(limitDetail·note)에 분명한 제한 문구가 있는 충전기는 뺀다.
  '이용이 불가할 수 있습니다' 같은 일반 안내문은 제한으로 보지 않는다.
- 충전기를 충전소(statId) 단위로 묶는다: 급속(50kW 이상)·완속 대수, 최대 출력, 지하 여부.
- 실시간 상태는 넣지 않는다(목록 API의 stat은 실시간이 아님).
실행: python3 -I scripts/build_chargers.py  (환경변수 DATA_GO_KR_KEY, 없으면 ~/genrank/.env. 키는 출력하지 않음)
"""
import json, os, re, subprocess, sys, time, urllib.parse
from datetime import datetime, timezone, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HERE)
ENV = os.path.join(os.path.dirname(WEB), ".env")
OUT = os.path.join(WEB, "public", "chargers")
FAST_KW = 50
RESTRICT = re.compile(r'외부인|거주자|입주민|입주자|주민\s*전용|출입\s*(제한|불가)|(사용|이용)\s*(불가|금지)|관계자\s*외|직원\s*전용')
APT_NAME = re.compile(r'아파트|APT', re.I)
# 이름에 이런 말이 있으면 '이용 제한 없음'으로 등록돼 있어도 일반 차가 쓰기 어려운 곳(버스 차고지, 관공서 업무용)
DEPOT_NAME = re.compile(r'차고지|버스\s*충전소|버스전용|관용|업무용')


def restricted(i):
    if i.get('kindDetail') == 'H001' or APT_NAME.search(i.get('statNm') or '') or DEPOT_NAME.search(i.get('statNm') or ''):
        return True
    text = f"{i.get('limitDetail') or ''} {i.get('note') or ''}"
    return bool(RESTRICT.search(text)) and '수 있' not in text

_k = os.environ.get("DATA_GO_KR_KEY")
if not _k and os.path.exists(ENV):
    _k = dict(l.strip().split("=", 1) for l in open(ENV) if "=" in l).get("DATA_GO_KR_KEY")
if not _k:
    sys.exit("DATA_GO_KR_KEY 없음")
KEY = urllib.parse.quote(_k, safe="")
regions = json.load(open(os.path.join(WEB, "src", "data", "regions.json")))
os.makedirs(OUT, exist_ok=True)


def fetch(code, page):
    u = (f"https://apis.data.go.kr/B552584/EvCharger/getChargerInfo?serviceKey={KEY}"
         f"&pageNo={page}&numOfRows=9999&dataType=JSON&zcode={code[:2]}&zscode={code}")
    # GitHub 러너 → 공공데이터포털은 빈 응답(curl 52)이 잦아 간격을 늘려 5번까지
    for attempt in range(5):
        r = subprocess.run(["curl", "-s", "--connect-timeout", "10", "-m", "60", u], capture_output=True, text=True).stdout
        try:
            d = json.loads(r)
            return d.get("totalCount", 0), (d.get("items") or {}).get("item") or []
        except ValueError:
            time.sleep(3 + attempt * 5)
    raise RuntimeError(f"{code} p{page}: {r[:120]!r}")


def kw(x):
    try:
        return int(float(x))
    except (TypeError, ValueError):
        return 0


only = set(sys.argv[1:])
KST = timezone(timedelta(hours=9))
stamp = datetime.now(KST).strftime("%Y-%m-%d")
def last_date(code):
    try:
        return json.load(open(os.path.join(OUT, f"{code}.json"))).get("date") or ""
    except (OSError, ValueError):
        return ""


# GitHub 러너에서는 시군구 하나에 20초 넘게 걸려(전국 230곳 ≈ 1시간 반) 한 번에 다 못 받는다.
# 받은 지 가장 오래된 곳부터 받아서, 매일 조금씩 돌면 며칠에 한 바퀴 전국이 새로워지게 한다.
regions.sort(key=lambda r: (last_date(r["code"]), r["code"]))
summary = []
T0 = time.time()
MAX_SECONDS = int(os.environ.get("MAX_SECONDS", "0"))  # 0 = 제한 없음. 넘으면 받은 것까지만 저장하고 끝냄
failed = []  # 못 받은 시군구는 지난번 파일을 그대로 둔다(일부만 받은 목록으로 덮어쓰지 않음)
for reg in regions:
    code = reg["code"]
    if only and code not in only:
        continue
    if MAX_SECONDS and time.time() - T0 > MAX_SECONDS:
        print(f"시간 제한 {MAX_SECONDS}초: 여기까지 저장, 나머지는 지난 파일 유지")
        break
    # 처음부터 연달아 5곳이 안 되면 API에 닿지 않는 것으로 보고 바로 멈춤(45분 동안 재시도만 하지 않게)
    if len(failed) >= 5 and not summary:
        sys.exit(f"충전소 API에 닿지 않음: 처음 {len(failed)}곳 연달아 실패")
    try:
        total, items = fetch(code, 1)
        page = 1
        while len(items) < total:
            page += 1
            _, more = fetch(code, page)
            if not more:
                raise RuntimeError(f"{code} p{page}: 빈 페이지({len(items)}/{total})")
            items += more
    except RuntimeError as e:
        print("건너뜀(지난 파일 유지):", e)
        failed.append(code)
        time.sleep(5)
        continue
    st = {}
    for i in items:
        if i.get("delYn") != "N" or i.get("limitYn") != "N" or restricted(i):
            continue
        try:
            lat, lng = float(i["lat"]), float(i["lng"])
        except (TypeError, ValueError):
            continue
        s = st.setdefault(i["statId"], {
            "id": i["statId"], "name": (i.get("statNm") or "").strip(), "addr": (i.get("addr") or "").strip(),
            "lat": round(lat, 5), "lng": round(lng, 5), "fast": 0, "slow": 0, "maxKw": 0, "under": False,
            "time": (i.get("useTime") or "").strip(), "op": (i.get("busiNm") or "").strip(),
        })
        k = kw(i.get("output"))
        if k >= FAST_KW:
            s["fast"] += 1
        else:
            s["slow"] += 1
        s["maxKw"] = max(s["maxKw"], k)
        if i.get("floorType") == "B":
            s["under"] = True
    stations = sorted(st.values(), key=lambda s: (-s["fast"], -s["maxKw"], s["name"]))
    json.dump({"code": code, "date": stamp, "fastKw": FAST_KW, "stations": stations},
              open(os.path.join(OUT, f"{code}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    summary.append((reg["full"], len(items), len(stations), sum(1 for s in stations if s["fast"]),
                    sum(1 for s in stations if s["under"])))
    time.sleep(0.2)

print("시군구", len(summary), "| 충전기(원본)", sum(x[1] for x in summary), "| 공용 충전소", sum(x[2] for x in summary))
for row in sorted(summary, key=lambda x: x[2])[:3] + sorted(summary, key=lambda x: -x[2])[:3]:
    print(row)
print("공용 충전소 0곳:", [x[0] for x in summary if x[2] == 0])
print("못 받은 시군구:", len(failed), failed)
# 대부분 못 받았으면 API 장애로 보고 실패로 알림(받은 것은 이미 저장됨, 나머지는 지난 파일 유지)
if failed and len(failed) > max(10, (len(summary) + len(failed)) // 5):
    sys.exit(f"충전소 API 응답 없음: {len(failed)}곳 실패")

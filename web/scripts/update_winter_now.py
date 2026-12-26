"""이번 겨울 지금까지 → web/public/weather/now/{stn}.json

기상청 ASOS 시간자료(공공데이터포털)에서 이번 겨울 12/1 ~ 어제(겨울이 끝났으면 2월 말)까지 받아,
기존 파일이 있으면 이어 받는다: 최근 TEMP_DAYS(7)일은 매일 다시 받아 시각 단위로 합친다(요청은 여전히 관측소당 1번).
최근 7일 정시 기온(temps)도 같이 남긴다(화면의 '어제 출퇴근 시간 최저 기온').
'아직 안 올라온 시각'과 '진짜 결측'을 응답만으로 구분할 수 없어서, 결측은 새 값이 오면 채우고,
기존에 있던 값은 새 응답이 비어 있어도 지킨다(빈 값으로 덮어쓰지 않는다).
build_weather.py와 같은 형식(날짜마다 24비트: 영하 7도 이하·영하 15도 이하·결측 시각)으로 저장한다.
API는 전날 자료까지 준다(12/24 확인). 매일 GitHub Actions에서 돌린다.

- 키: 환경변수 DATA_GO_KR_KEY, 없으면 ~/genrank/.env (출력하지 않음)
- 관측소: web/src/data/regions.json 의 1·2순위 관측소
- 실패한 관측소는 이전 파일을 그대로 둔다. 전부 실패하면 종료코드 1.
"""
import json, os, subprocess, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
OUT = Path(os.environ["OUT_DIR"]) if os.environ.get("OUT_DIR") else WEB / "public" / "weather" / "now"  # OUT_DIR: 시험용
URL = "https://apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList"
THRESH, SEVERE = -7.0, -15.0
RECENT = 3  # 어제 포함 최근 며칠을 매일 다시 받나(AWS: 시간당 1번 호출이라 3일)
WORKERS = int(os.environ.get("WORKERS", "5"))  # 동시 요청 수. 해외(GitHub 러너)에서 한 번 기다리는 시간이 길어 하나씩이면 93곳에 ~17분
TEMP_DAYS = 7  # 화면의 '최근 7일 기온'용으로 정시 기온을 남기는 날 수. ASOS는 관측소당 1번 호출에 7일이 다 와서 7일을 다시 받는다


def key():
    k = os.environ.get("DATA_GO_KR_KEY")
    if not k:
        env = WEB.parent / ".env"
        if env.exists():
            k = next((l.split("=", 1)[1].strip() for l in open(env) if l.startswith("DATA_GO_KR_KEY=")), None)
    if not k:
        sys.exit("DATA_GO_KR_KEY 없음")
    return urllib.parse.quote(k, safe="")


def winter_range(today):
    """(겨울 이름, 시작일, 마지막 날). 3~11월이면 막 끝난 겨울."""
    y = today.year if today.month == 12 else today.year - 1
    start = date(y, 12, 1)
    feb_end = date(y + 1, 3, 1) - timedelta(days=1)
    return f"{y}-{(y + 1) % 100:02d}", start, min(today - timedelta(days=1), feb_end)


class Stop(Exception):
    pass


def call(k, stn, s, e, page):
    q = (f"serviceKey={k}&pageNo={page}&numOfRows=900&dataType=JSON&dataCd=ASOS&dateCd=HR"
         f"&startDt={s:%Y%m%d}&startHh=00&endDt={e:%Y%m%d}&endHh=23&stnIds={stn}")
    for attempt in range(5):  # GitHub 러너에서는 연결이 자주 끊김(curl 52) → 짧게 여러 번
        p = subprocess.run(["curl", "-s", "-m", "20", "-w", "\n%{http_code}", f"{URL}?{q}"], capture_output=True, text=True)
        r, _, http = p.stdout.rpartition("\n")
        if p.returncode or not r.strip().startswith("{"):
            print(f"  {stn} p{page} 시도 {attempt + 1}: curl {p.returncode} http {http} {r[:80]!r}", flush=True)
        try:
            body = json.loads(r)["response"]
            code = body["header"]["resultCode"]
            if code == "00":
                b = body["body"]
                return (b["items"]["item"] if b.get("items") else []), int(b["totalCount"])
            if code == "03":
                return [], 0
            if code in ("22", "30", "31", "32", "33"):  # 한도 초과·키 문제
                raise Stop(f"중단: 응답코드 {code}")
        except (ValueError, KeyError):
            pass
        time.sleep(2 + attempt * 2)
    raise RuntimeError(f"{stn} p{page} 실패")


def fetch(k, stn, s, e):
    rows, total = call(k, stn, s, e, 1)
    page = 1
    while len(rows) < total:
        page += 1
        more, _ = call(k, stn, s, e, page)
        if not more:
            break
        rows += more
        time.sleep(0.2)
    return rows


def encode(rows, start, end):
    n = (end - start).days + 1
    cold, miss, severe = [0] * n, [0] * n, [0] * n
    seen = [0] * n
    for r in rows:
        d = datetime.strptime(r["tm"][:10], "%Y-%m-%d").date()
        i, h = (d - start).days, int(r["tm"][11:13])
        if not 0 <= i < n:
            continue
        seen[i] |= 1 << h
        ta = (r.get("ta") or "").strip()
        if ta == "":
            miss[i] |= 1 << h
        elif float(ta) <= THRESH:
            cold[i] |= 1 << h
            if float(ta) <= SEVERE:
                severe[i] |= 1 << h
    full = (1 << 24) - 1
    miss = [m | (full & ~s) for m, s in zip(miss, seen)]  # 응답에 아예 없는 시각도 결측
    return cold, miss, severe


def merge(p, start, frm, cold, miss, severe):
    """기존 파일 p 뒤에 frm부터 받은 값을 붙인다. 겹치는 날은 시각마다: 새 값이 있으면 새 값, 없으면 기존 값."""
    off = (frm - start).days
    oc, om, osv = p["cold"][:], p["miss"][:], p["severe"][:]
    full = (1 << 24) - 1
    for i in range(len(cold)):
        j = off + i
        if j >= len(oc):
            oc.append(cold[i]); om.append(miss[i]); osv.append(severe[i])
            continue
        known = full & ~miss[i]  # 이번 응답에 값이 있는 시각
        oc[j] = (cold[i] & known) | (oc[j] & ~known)
        osv[j] = (severe[i] & known) | (osv[j] & ~known)
        om[j] = om[j] & miss[i]
    return oc, om, osv


def merge_temps(prev, new, through):
    """정시 기온 {날짜: [24]}를 합쳐 through까지 최근 TEMP_DAYS일만 남긴다. 시각마다 새 값이 있으면 새 값.
    저장 형식: {"start": 첫 날, "t": [[24], ...]} (없는 시각은 null)"""
    old = {}
    if prev and prev.get("temps"):
        d0 = date.fromisoformat(prev["temps"]["start"])
        old = {d0 + timedelta(i): v for i, v in enumerate(prev["temps"]["t"])}
    first = through - timedelta(days=TEMP_DAYS - 1)
    days = [first + timedelta(i) for i in range(TEMP_DAYS)]
    t = []
    for d in days:
        a, b = old.get(d) or [None] * 24, new.get(d) or [None] * 24
        t.append([y if y is not None else x for x, y in zip(a, b)])
    while t and all(v is None for v in t[0]):
        t.pop(0); first += timedelta(days=1)
    return {"start": first.isoformat(), "t": t} if t else None


def rows_temps(rows):
    out = {}
    for r in rows:
        d = datetime.strptime(r["tm"][:10], "%Y-%m-%d").date()
        ta = (r.get("ta") or "").strip()
        out.setdefault(d, [None] * 24)[int(r["tm"][11:13])] = round(float(ta), 1) if ta else None
    return out


def load_prev(stn, name, start):
    f = OUT / f"{stn}.json"
    if not f.exists():
        return None
    d = json.loads(f.read_text())
    return d if d.get("winter") == name and d.get("start") == start.isoformat() else None


def main():
    today = datetime.now(timezone(timedelta(hours=9))).date()
    name, start, end = winter_range(today)
    if end < start:
        print("이번 겨울 자료 없음(12/1 당일)")
        return
    regions = json.load(open(WEB / "src" / "data" / "regions.json"))
    stns = sorted({r["stn"] for r in regions} | {r["alt"] for r in regions if r.get("alt")})
    OUT.mkdir(parents=True, exist_ok=True)
    k = key()
    budget = time.time() + float(os.environ.get("MAX_SECONDS", "1e9"))  # 시간 제한 전에 멈추고 받은 것까지 저장
    prev = {stn: load_prev(stn, name, start) for stn in stns}
    # 가장 뒤처진 관측소부터: 중간에 멈춰도 다음 실행이 이어서 받는다
    stns.sort(key=lambda s: prev[s]["through"] if prev[s] else "")
    ok, fresh, failed, left = 0, 0, [], []
    jobs = []
    for stn in stns:
        p = prev[stn]
        if p and date.fromisoformat(p["through"]) >= end:  # 오늘 이미 받음(하루 두 번 실행 중 두 번째)
            fresh += 1
            continue
        frm = start
        if p:  # 마지막 날 다음 날부터, 단 최근 TEMP_DAYS일은 다시
            recent = max(start, today - timedelta(days=TEMP_DAYS))
            frm = min(date.fromisoformat(p["through"]) + timedelta(days=1), recent)
        if frm > end:
            fresh += 1
            continue
        jobs.append((stn, frm))

    def work(stn, frm):
        if time.time() > budget:  # 시간 제한 전에 멈추고 받은 것까지 저장
            return "left", None
        return "ok", fetch(k, stn, frm, end)

    def save(stn, frm, rows):
        p = prev[stn]
        cold, miss, severe = encode(rows, frm, end)
        if p:
            cold, miss, severe = merge(p, start, frm, cold, miss, severe)
        out = {"stn": stn, "winter": name, "start": start.isoformat(), "through": end.isoformat(),
               "thresholdC": THRESH, "cold": cold, "miss": miss, "severe": severe,
               "temps": merge_temps(p, rows_temps(rows), end)}
        tmp = OUT / f".{stn}.tmp"
        tmp.write_text(json.dumps(out, separators=(",", ":")))
        tmp.rename(OUT / f"{stn}.json")

    def run(batch, workers):
        nonlocal ok
        bad = []
        with ThreadPoolExecutor(workers) as ex:
            futs = {ex.submit(work, stn, frm): (stn, frm) for stn, frm in batch}
            for f in as_completed(futs):
                stn, frm = futs[f]
                try:
                    kind, rows = f.result()
                except Stop as e:
                    for g in futs:
                        g.cancel()
                    sys.exit(str(e))
                except RuntimeError:
                    bad.append((stn, frm))
                    print(f"[{ok + len(bad)}/{len(jobs)}] {stn} 실패", flush=True)
                    if ok == 0 and len(bad) >= 3:
                        for g in futs:
                            g.cancel()
                        sys.exit("처음 3곳이 모두 실패 → API에 닿지 않는 것으로 보고 중단(이전 파일 유지)")
                    continue
                if kind == "left":
                    left.append(stn)
                    continue
                save(stn, frm, rows)
                ok += 1
                print(f"[{ok}/{len(jobs)}] {stn} {frm}~{end} {len(rows)}행", flush=True)
        return bad

    bad = run(jobs, WORKERS)
    if bad and WORKERS > 1:  # 동시 요청에서 실패한 곳은 하나씩 다시(서버가 동시 요청을 싫어하는 경우 대비)
        print(f"동시 요청 실패 {len(bad)}곳 → 하나씩 다시", flush=True)
        bad = run(bad, 1)
    failed = [stn for stn, _ in bad]
    print(f"{name} 겨울 ~{end} | 갱신 {ok} · 이미 최신 {fresh} · 시간 부족으로 다음에 {len(left)} · 실패 {failed}")
    if ok == 0 and fresh == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()

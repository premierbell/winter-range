"""동네 관측소(AWS) 올겨울 지금까지 → web/public/weather/aws/now/{stn}.json (매일 GitHub Actions)

기상청 API허브 awsh.php?var=TA&tm=… 는 한 시각의 전국 관측소 기온을 한 번에 준다 → 하루 24번 호출.
update_winter_now.py와 같은 규칙: 최근 RECENT일은 매일 다시 받아 시각 단위로 합친다
(새 응답에 값이 있는 시각만 갱신, 비어 있으면 기존 값을 지킨다).
- 키: 환경변수 KMA_APIHUB_KEY, 없으면 ~/genrank/.env (출력하지 않음)
- 대상 관측소: 이미 있는 web/public/weather/aws/{stn}.json (build_aws.py가 만든 것)
- 시각 하나라도 못 받으면 그 날은 이번에 건너뛰고(through를 넘기지 않음) 다음 실행 때 다시 받는다.
"""
import json, os, subprocess, sys, time, urllib.parse
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from update_winter_now import merge, merge_temps, winter_range, RECENT, THRESH, SEVERE  # noqa: E402

WEB = Path(__file__).resolve().parents[1]
AWS = WEB / "public" / "weather" / "aws"
URL = "https://apihub.kma.go.kr/api/typ01/url/awsh.php"
FULL = (1 << 24) - 1


def key():
    k = os.environ.get("KMA_APIHUB_KEY")
    if not k:
        env = WEB.parent / ".env"
        if env.exists():
            k = next((l.split("=", 1)[1].strip() for l in open(env) if l.startswith("KMA_APIHUB_KEY=")), None)
    if not k:
        sys.exit("KMA_APIHUB_KEY 없음")
    return k


def hour(k, tm):
    """그 시각 전국 관측소 기온 {stn: ta}. 실패하면 None"""
    q = urllib.parse.urlencode({"var": "TA", "tm": tm, "help": "0", "authKey": k})
    for a in range(5):
        p = subprocess.run(["curl", "-s", "-m", "30", f"{URL}?{q}"], capture_output=True)
        t = p.stdout.decode("euc-kr", errors="replace")
        rows = [l.split() for l in t.splitlines() if l[:12] == tm]
        if len(rows) > 300:
            return {int(r[1]): float(r[2]) for r in rows}
        print(f"  {tm} 시도 {a + 1}: curl {p.returncode}, {len(rows)}행", flush=True)
        time.sleep(2 + a * 2)
    return None


def main():
    today = datetime.now(timezone(timedelta(hours=9))).date()
    name, start, end = winter_range(today)
    if end < start:
        print("이번 겨울 자료 없음(12/1 당일)"); return
    stns = sorted(int(f.stem) for f in AWS.glob("*.json"))
    if not stns:
        sys.exit("관측소 파일 없음(build_aws.py 먼저)")
    prev = {}
    for s in stns:
        f = AWS / "now" / f"{s}.json"
        d = json.loads(f.read_text()) if f.exists() else None
        prev[s] = d if d and d.get("winter") == name and d.get("start") == start.isoformat() else None
    oldest = min((date.fromisoformat(p["through"]) for p in prev.values() if p), default=start - timedelta(days=1))
    if prev and all(p and date.fromisoformat(p["through"]) >= end for p in prev.values()):
        print(f"{name} 겨울 ~{end} | 이미 최신 (오늘 받음)")
        return
    frm = max(start, min(oldest + timedelta(days=1), today - timedelta(days=RECENT)))
    days = [frm + timedelta(n) for n in range((end - frm).days + 1)]
    print(f"{name} 겨울 · {frm}~{end} {len(days)}일 · 관측소 {len(stns)}곳", flush=True)

    k = key()
    got = {}  # 날짜 → 관측소 → [cold, severe, seen]
    temps = {}  # 관측소 → 날짜 → [24 기온]
    last_full = None
    for d in days:
        per = {}
        ok = True
        for h in range(24):
            v = hour(k, f"{d:%Y%m%d}{h:02d}00")
            if v is None:
                ok = False; print(f"{d} {h}시 실패 → 이 날부터는 다음 실행 때", flush=True); break
            for s, ta in v.items():
                c = per.setdefault(s, [0, 0, 0])
                if ta <= -50: continue
                temps.setdefault(s, {}).setdefault(d, [None] * 24)[h] = round(ta, 1)
                c[2] |= 1 << h
                if ta <= THRESH:
                    c[0] |= 1 << h
                    if ta <= SEVERE: c[1] |= 1 << h
            time.sleep(0.2)
        if not ok:
            for t in temps.values(): t.pop(d, None)  # 다 못 받은 날은 기온도 버림
            break
        got[d] = per; last_full = d
    if not last_full:
        sys.exit("하루도 다 받지 못함 → 이전 파일 유지")

    n = 0
    for s in stns:
        p = prev[s]
        f0 = frm if p else start
        span = [f0 + timedelta(i) for i in range((last_full - f0).days + 1)]
        cold, sev, miss = [], [], []
        for d in span:
            c = got.get(d, {}).get(s, [0, 0, 0])
            cold.append(c[0]); sev.append(c[1]); miss.append(FULL & ~c[2])
        if p:
            if date.fromisoformat(p["through"]) + timedelta(days=1) < f0:
                continue  # 사이가 비면(오래 못 받음) 이 관측소는 건너뜀 — build_aws.py로 다시 채움
            cold, miss, sev = merge(p, start, f0, cold, miss, sev)
        through = max(last_full, date.fromisoformat(p["through"]) if p else last_full)
        out = {"stn": s, "winter": name, "start": start.isoformat(), "through": through.isoformat(),
               "thresholdC": THRESH, "cold": cold, "miss": miss, "severe": sev,
               "temps": merge_temps(p, temps.get(s, {}), through)}
        tmp = AWS / "now" / f".{s}.tmp"
        tmp.write_text(json.dumps(out, separators=(",", ":")))
        tmp.rename(AWS / "now" / f"{s}.json")
        n += 1
    print(f"~{last_full} | 갱신 {n}/{len(stns)}곳")


if __name__ == "__main__":
    main()

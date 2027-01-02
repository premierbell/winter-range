"""기상청 단기예보 기온 격자 → 시각마다 작은 파일로 줄여 GitHub Release 'forecast'에 올림 (3시간마다 GitHub Actions)

사이트 서버(Vercel)에서 기상청 격자(한 장 340KB)를 받으면 4장에 11초가 걸렸다(GitHub 러너·내 컴퓨터에서는 장당 0.2초).
그래서 러너가 새 발표의 앞으로 48시간을 받아, 한 장을 글자 하나 = 칸 하나(37,697글자)로 줄여 Release 자산으로 둔다.
사이트는 이 파일을 먼저 읽고, 없으면 기상청에 직접 묻는다(web/src/lib/forecast.ts).
- 형식: 첫 줄 발표 시각(YYYYMMDDHH), 둘째 줄 칸마다 chr(기온 + 80)(−45~46도), 자료 없음(바다) '!'
- 키: 환경변수 KMA_APIHUB_KEY (출력하지 않음). 기상청 자료를 겨울 주행거리가 재가공
- 저장소 기록에는 아무것도 올리지 않음(Release 자산만 덮어씀)
"""
import os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

URL = "https://apihub.kma.go.kr/api/typ01/cgi-bin/url/nph-dfs_shrt_grd"
HOURS = 48  # 출발 24시간 안 + 주행 12시간 + Actions가 건너뛰는 8~9시간(1/2 실제 간격)
N = 149 * 253
KST = timezone(timedelta(hours=9))


def latest_issue(now):
    k = now - timedelta(minutes=20)
    h = max((x for x in (2, 5, 8, 11, 14, 17, 20, 23) if x <= k.hour), default=None)
    base = k.replace(minute=0, second=0, microsecond=0)
    return base.replace(hour=h) if h is not None else (base - timedelta(days=1)).replace(hour=23)


def pack(text):
    try:
        vals = [float(v) for v in text.replace(",", " ").split()]
    except ValueError:  # 기상청 오류 페이지(예: 504)
        return None
    if len(vals) != N:
        return None
    return "".join("!" if v <= -90 else chr(max(-45, min(46, round(v))) + 80) for v in vals)


def main():
    key = os.environ.get("KMA_APIHUB_KEY")
    if not key:
        sys.exit("KMA_APIHUB_KEY 없음")
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    now = datetime.now(KST)
    tmfc = latest_issue(now)
    start = now.replace(minute=0, second=0, microsecond=0)
    hours = [h for h in (start + timedelta(hours=i) for i in range(HOURS + 1)) if h > tmfc]

    def get(h):
        url = f"{URL}?tmfc={tmfc:%Y%m%d%H}&tmef={h:%Y%m%d%H}&vars=TMP&authKey={key}"
        t = time.time()
        for i in range(3):
            if i:
                time.sleep(5)
            r = subprocess.run(["curl", "-s", "-m", "120", url], capture_output=True, text=True)
            p = pack(r.stdout) if r.returncode == 0 else None
            if p:
                break
        print(f"{h:%m/%d %H}시 {'ok' if p else '실패'} {time.time() - t:.1f}s", flush=True)
        return h, p

    print(f"발표 {tmfc:%m/%d %H}시, {len(hours)}장")
    with ThreadPoolExecutor(4) as ex:
        got = list(ex.map(get, hours))
    if out:
        out.mkdir(parents=True, exist_ok=True)
        for h, p in got:
            if p:
                (out / f"t{h:%Y%m%d%H}.txt").write_text(f"{tmfc:%Y%m%d%H}\n{p}", encoding="ascii")
        print(f"파일 {sum(1 for _, p in got if p)}개")


if __name__ == "__main__":
    main()

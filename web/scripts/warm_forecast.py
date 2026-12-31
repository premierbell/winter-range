"""기상청 단기예보 격자 미리 요청(받은 내용은 버림) — 3시간마다 GitHub Actions

기상청 API허브 nph-dfs_shrt_grd는 발표·시각 한 장을 처음 요청받을 때 40초 넘게 걸리고, 그 뒤로는 0.2초 안팎이다.
사이트의 길 계산(api/trip)이 그 첫 요청을 맞지 않도록, 새 발표가 나오면 앞으로 36시간을 한 번씩 미리 부른다.
- 키: 환경변수 KMA_APIHUB_KEY (출력하지 않음)
- 저장하지 않음, 저장소에 아무것도 올리지 않음
"""
import os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

URL = "https://apihub.kma.go.kr/api/typ01/cgi-bin/url/nph-dfs_shrt_grd"
HOURS = 36
KST = timezone(timedelta(hours=9))


def latest_issue(now):
    k = now - timedelta(minutes=20)
    h = max((x for x in (2, 5, 8, 11, 14, 17, 20, 23) if x <= k.hour), default=None)
    base = k.replace(minute=0, second=0, microsecond=0)
    return base.replace(hour=h) if h is not None else (base - timedelta(days=1)).replace(hour=23)


def main():
    key = os.environ.get("KMA_APIHUB_KEY")
    if not key:
        sys.exit("KMA_APIHUB_KEY 없음")
    now = datetime.now(KST)
    tmfc = latest_issue(now)
    start = now.replace(minute=0, second=0, microsecond=0)
    hours = [start + timedelta(hours=i) for i in range(HOURS + 1)]
    hours = [h for h in hours if h > tmfc]

    def warm(h):
        url = f"{URL}?tmfc={tmfc:%Y%m%d%H}&tmef={h:%Y%m%d%H}&vars=TMP&authKey={key}"
        t = time.time()
        r = subprocess.run(["curl", "-s", "-m", "120", "-o", "/dev/null", "-w", "%{http_code} %{size_download}", url], capture_output=True, text=True)
        return f"{h:%m/%d %H}시 {r.stdout or 'curl ' + str(r.returncode)} {time.time() - t:.1f}s"

    print(f"발표 {tmfc:%m/%d %H}시, {len(hours)}장")
    with ThreadPoolExecutor(4) as ex:
        for line in ex.map(warm, hours):
            print(line, flush=True)


if __name__ == "__main__":
    main()

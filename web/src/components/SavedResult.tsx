"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getSaved, getSavedServer, setSaved, subscribeSaved, type Saved } from "@/lib/saved";
import { coldSince, DEFAULT_HOURS, loadNow, type NowWeather } from "@/lib/weather";

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;

/** 첫 화면 맨 위: 지난번에 기억해 둔 조건이 있으면 바로 다시 열기 + 그 뒤로 새로 쌓인 추운 날 */
export default function SavedResult() {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer);
  if (!saved) return null;
  return (
    <section aria-labelledby="saved-title" className="flex flex-wrap items-center justify-between gap-3 border-2 border-cold p-4">
      <div className="min-w-0">
        <h2 id="saved-title" className="text-[15px] font-bold">기억해 둔 내 조건</h2>
        <p className="mt-0.5 text-[14px]">{saved.label}</p>
        <Since saved={saved} />
      </div>
      <div className="flex gap-2">
        {/* 첫 화면 계산기가 주소를 다시 읽도록 전체 새로 불러오기 */}
        <a href={`/?${saved.qs}#result`} className="inline-flex h-11 items-center rounded-md bg-brand px-4 text-[14px] font-semibold text-white">
          다시 보기
        </a>
        <button type="button" onClick={() => setSaved(null)} className="h-11 rounded-md bg-bg px-3 text-[13px] text-sub hover:bg-line">
          지우기
        </button>
      </div>
    </section>
  );
}

/** 기억한 뒤(그때 받아 둔 마지막 기록 다음 날부터) 출퇴근 시간에 영하 7도 이하였던 날 수 */
function Since({ saved }: { saved: Saved }) {
  const ok = typeof saved.stn === "number" && (saved.src === "asos" || saved.src === "aws");
  const k = ok ? `${saved.src}:${saved.stn}` : null;
  const [got, setGot] = useState<{ k: string; n: NowWeather | null } | null>(null);
  useEffect(() => {
    if (!ok) return;
    let alive = true;
    loadNow(saved.stn!, saved.src).then((n) => alive && setGot({ k: k!, n }));
    return () => { alive = false; };
  }, [ok, k, saved.stn, saved.src]);

  const base = <p className="text-[12px] text-sub">기온 기록은 매일 새벽 갱신돼요. 다시 열면 어제까지의 추운 날이 더해져요.</p>;
  const now = got?.k === k ? got.n : null;
  if (!ok || !now) return base; // 예전 방식으로 기억한 것·불러오는 중·기록 없음
  const seen = saved.seen ?? saved.at; // seen이 없으면 기억한 날 기준
  const s = coldSince(now, seen, DEFAULT_HOURS);
  if (!s)
    return <p className="text-[12px] text-sub">{md(saved.at)}에 기억했어요. 새 기온 기록은 내일 새벽부터 더해져요.</p>;
  return (
    <p className="mt-1 text-[13px]" aria-live="polite">
      기억한 뒤 <span className="tabular-nums">{md(s.from)}~{md(s.through)}</span>({s.span}일) 출퇴근 시간에 영하 7도 이하였던 날{" "}
      <strong className={`text-[17px] tabular-nums ${s.days ? "text-cold" : ""}`}>{s.days}일</strong>
      <span className="block text-[12px] text-sub">
        {s.days ? "그런 날엔 기억해 둔 충전 주기대로 생각하세요." : "아직 그만큼 추운 날은 없었어요."} 기상청 관측 기록, 매일 새벽 갱신.
      </span>
    </p>
  );
}

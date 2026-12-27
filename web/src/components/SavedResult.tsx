"use client";

import { useSyncExternalStore } from "react";
import { getSaved, getSavedServer, setSaved, subscribeSaved } from "@/lib/saved";

/** 첫 화면 맨 위: 지난번에 기억해 둔 조건이 있으면 바로 다시 열기 */
export default function SavedResult() {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer);
  if (!saved) return null;
  return (
    <section aria-labelledby="saved-title" className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-brand/30 bg-card p-5">
      <div className="min-w-0">
        <h2 id="saved-title" className="text-[15px] font-bold">기억해 둔 내 조건</h2>
        <p className="mt-0.5 text-[14px]">{saved.label}</p>
        <p className="text-[12px] text-sub">기온 기록은 매일 새벽 갱신돼요. 다시 열면 어제까지의 추운 날이 더해져요.</p>
      </div>
      <div className="flex gap-2">
        {/* 첫 화면 계산기가 주소를 다시 읽도록 전체 새로 불러오기 */}
        <a href={`/?${saved.qs}#result`} className="inline-flex h-11 items-center rounded-xl bg-brand px-4 text-[14px] font-semibold text-white">
          다시 보기
        </a>
        <button type="button" onClick={() => setSaved(null)} className="h-11 rounded-xl bg-bg px-3 text-[13px] text-sub hover:bg-line">
          지우기
        </button>
      </div>
    </section>
  );
}

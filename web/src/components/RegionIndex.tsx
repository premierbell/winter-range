"use client";

import Link from "next/link";
import { useState } from "react";
import { shortSido, sidoOrder } from "@/lib/place";

export type RegionRow = { code: string; sido: string; name: string; full: string; last: number | null; now: number | null };

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

/** /region 목록: 검색 + 시도별 접기. 첫 HTML에 모든 지역 링크 포함(접힌 상태) */
export default function RegionIndex({ rows, lastLabel, through }: { rows: RegionRow[]; lastLabel: string; through: string | null }) {
  const [q, setQ] = useState("");
  const n = norm(q);
  const sidos = [...new Set(rows.map((r) => r.sido))].sort(sidoOrder);
  const hits = n ? rows.filter((r) => norm(r.full).includes(n) || norm(`${shortSido(r.sido)}${r.name}`).includes(n)) : [];

  const row = (r: RegionRow, withSido: boolean) => (
    <li key={r.code}>
      <Link href={`/region/${r.code}`} className="flex min-h-12 items-center gap-3 px-5 py-2 hover:bg-bg">
        <span className="min-w-0 flex-1 text-[15px]">{withSido ? `${shortSido(r.sido)} ${r.name}` : r.name}</span>
        <span className="shrink-0 text-right text-[13px]">
          {r.last !== null && <span className="text-sub">{lastLabel} <strong className="text-ink">{r.last}일</strong></span>}
          {r.now !== null && <span className="block text-[11px] text-faint">올겨울 {r.now}일</span>}
        </span>
        <span aria-hidden className="text-faint">›</span>
      </Link>
    </li>
  );

  return (
    <div className="flex flex-col gap-3">
      <label className="sr-only" htmlFor="region-search">지역 이름 검색</label>
      <input
        id="region-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="시·군·구 이름 (예: 춘천, 강남구)"
        className="h-12 rounded-md bg-card px-4 text-[15px] outline-none placeholder:text-faint focus:ring-2 focus:ring-brand"
      />
      <p className="px-1 text-[12px] text-faint">
        숫자 = 출퇴근 시간(7–9시, 18–20시)에 영하 7도 이하였던 날{through && ` · 올겨울은 12/1–${through}`}
      </p>
      {n ? (
        <section className="border-t-2 border-ink py-2">
          {hits.length === 0 ? <p className="px-5 py-6 text-center text-sm text-sub">&lsquo;{q}&rsquo;에 맞는 지역이 없어요.</p> : <ul>{hits.map((r) => row(r, true))}</ul>}
        </section>
      ) : (
        sidos.map((s) => {
          const list = rows.filter((r) => r.sido === s);
          return (
            <details key={s} className="group border-t-2 border-ink">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-[16px] font-bold">
                <span>{shortSido(s)} <span className="text-[13px] font-normal text-faint">{list.length}곳</span></span>
                <span aria-hidden className="text-faint transition-transform group-open:rotate-180">▾</span>
              </summary>
              <ul className="border-t border-line py-1">{list.map((r) => row(r, false))}</ul>
            </details>
          );
        })
      )}
    </div>
  );
}

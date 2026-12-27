"use client";

import Link from "next/link";
import { useState } from "react";
import { brandList, brandOf } from "@/lib/brand";

export type CarRow = { key: string; name: string; group: string; origin: string; winter: string; keep: string };

/** /car 목록: 차급별 ↔ 제조사별 전환. 첫 HTML은 차급별(모든 차 링크 포함) */
export default function CarIndex({ rows, groups }: { rows: CarRow[]; groups: readonly string[] }) {
  const [mode, setMode] = useState<"group" | "brand">("group");
  const heads = mode === "group" ? groups.filter((g) => rows.some((r) => r.group === g)) : brandList(rows.map((r) => r.name));
  const of = (h: string) => rows.filter((r) => (mode === "group" ? r.group === h : brandOf(r.name) === h));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex self-start rounded-lg bg-card p-0.5 text-[13px]" role="radiogroup" aria-label="나눠 보기">
        {([["group", "차급별"], ["brand", "제조사별"]] as const).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={`h-10 rounded-md px-4 font-medium ${mode === m ? "bg-ink text-white" : "text-sub"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {heads.map((h) => (
        <section key={h} className="border-t-2 border-ink py-2">
          <h2 className="px-5 pt-3 pb-1 text-[13px] font-medium text-faint">{h} · {of(h).length}대</h2>
          <ul>
            {of(h).map((r) => (
              <li key={r.key}>
                <Link href={`/car/${r.key}`} className="flex min-h-14 items-center gap-3 px-5 py-2.5 hover:bg-bg">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{r.name}</span>
                    <span className="text-xs text-faint">{r.origin}{mode === "brand" && ` · ${r.group}`}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[14px] font-medium text-cold">겨울 {r.winter}</span>
                    <span className="text-[11px] text-faint">상온의 {r.keep} 남음</span>
                  </span>
                  <span aria-hidden className="text-faint">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { RESERVE } from "@/lib/charge";

export type AskRow = {
  key: string;
  name: string;
  lows: number[]; // 지금 파는 트림들의 영하 7도 복합 인증값
  answers: number;
  ais: string[];
  saidKm: number | null;
  gUrl?: string; // GenRank.com의 이 차 이름 페이지(/ko-kr/e/…)
};

const KMS = [20, 40, 60, 80];
const range = (a: number, b: number) => (a === b ? `${a}` : `${a}~${b}`);

/** AI가 말한 차들을 영하 7도 인증값(공공 데이터, 가장 긴 트림) 긴 순으로 놓고 하루 거리로 충전 주기를 보여 준다. 3대까지 골라 계산기로.
 *  GenRank 값(언급 수)으로는 줄 세우지 않는다 — 가공한 값이 GenRank 결과처럼 보이면 안 된다는 이용 규칙. 언급 수는 사실로만 적는다. */
export default function AskRanking({ rows, totalAnswers }: { rows: AskRow[]; totalAnswers: number }) {
  const [km, setKm] = useState(40);
  const [picked, setPicked] = useState<string[]>([]);
  const top = Math.max(...rows.map((r) => Math.max(...r.lows)));
  const list = [...rows].sort((a, b) => Math.max(...b.lows) - Math.max(...a.lows) || a.name.localeCompare(b.name, "ko"));
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length < 3 ? [...p, k] : p));

  return (
    <section aria-labelledby="rank-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
      <div className="flex flex-col gap-1">
        <h2 id="rank-title" className="text-[18px] font-bold">영하 7도인 날, 하루 {km}km면</h2>
        <p className="text-[13px] text-sub">며칠에 한 번 충전할지 = 영하 7도 인증(복합) × 80%(20% 남기는 가정) ÷ 하루 거리</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {KMS.map((n) => (
          <button key={n} type="button" onClick={() => setKm(n)} aria-pressed={km === n}
            className={`min-h-10 rounded-full px-3 text-[14px] ${km === n ? "bg-ink text-white" : "bg-bg text-ink hover:bg-line"}`}>
            {n}km
          </button>
        ))}
      </div>

      <p className="text-[13px] text-sub">
        <strong className="text-ink">순서 = 영하 7도 인증이 가장 긴 트림 기준, 긴 차부터.</strong> AI 답변에 나온 횟수와는 관계없어요.
      </p>
      {picked.length === 0 && <p className="rounded-md bg-brand-soft px-3 py-2.5 text-[13px] text-sub">오른쪽 칸을 눌러 3대까지 고르면 우리 동네 기온으로 계산해요</p>}

      <ol className="flex flex-col">
        {list.map((r) => {
          const lo = Math.min(...r.lows), hi = Math.max(...r.lows);
          const dLo = Math.floor((lo * RESERVE) / km), dHi = Math.floor((hi * RESERVE) / km);
          const on = picked.includes(r.key);
          return (
            <li key={r.key} className="flex gap-3 border-t border-line py-3 first:border-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/car/${r.key}`} className="flex min-h-10 min-w-0 items-center truncate text-[15px] font-bold hover:underline">{r.name}</Link>
                  <span className="shrink-0 text-[13px] text-sub">
                    <strong className="text-[18px] text-cold tabular-nums">{dHi < 1 ? "1일 미만" : range(dLo, dHi)}</strong>{dHi >= 1 && "일에 한 번"}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-bg" aria-hidden>
                  <div className="h-full rounded-full bg-[#7fb6dc]" style={{ width: `${(hi / top) * 100}%` }} />
                </div>
                <p className="text-[12px] text-sub">
                  영하 7도 {range(lo, hi)}km
                  {r.saidKm && <> · AI가 말한 {r.saidKm}km = 상온 표시 주행거리</>}
                </p>
                <p className="text-[12px] text-faint">
                  {r.gUrl ? (
                    <a href={r.gUrl} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center underline underline-offset-2" title="GenRank.com에서 이 차가 나온 AI 답변 보기">
                      AI 답변 {r.answers}개에서 말함 ↗
                    </a>
                  ) : <>AI 답변 {r.answers}개에서 말함</>}
                  {" "}· {r.ais.slice(0, 2).join(", ")}{r.ais.length > 2 ? ` 외 ${r.ais.length - 2}곳` : ""}
                </p>
              </div>
              <label className="-mr-2 -mt-2 flex size-10 shrink-0 cursor-pointer items-center justify-center">
                <input type="checkbox" checked={on} onChange={() => toggle(r.key)} disabled={!on && picked.length >= 3}
                  className="size-5 accent-[#2b6a94]" aria-label={`${r.name} 비교에 넣기`} />
              </label>
            </li>
          );
        })}
      </ol>
      <p className="text-[12px] text-faint">영하 7도 인증: 국립환경과학원(지금 파는 트림) · AI 답변 수는 이 질문의 답변 {totalAnswers}개 중 그 차를 말한 답변(같은 AI라도 측정 주가 다르면 따로 셈)이고 순서에는 쓰지 않아요</p>

      {picked.length > 0 && (
        <div className="sticky bottom-3 z-10">
          {/* 보통 링크(새로 불러오기): 사이트 안 이동이면 Next가 아까 본 첫 화면을 상태째 다시 꺼내 써서
              계산기가 새 주소(?cars=)를 읽지 않고 빈 채로 남았다 */}
          <a href={`/?cars=${picked.join(",")}&km=${km}#q-region`} className="flex min-h-12 items-center justify-center rounded-md bg-ink px-4 text-[15px] font-bold text-white shadow-lg">
            고른 {picked.length}대로 우리 동네 계산하기 ›
          </a>
        </div>
      )}
    </section>
  );
}

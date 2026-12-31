"use client";

import Link from "next/link";
import { useState } from "react";
import type { Car } from "@/lib/cars";
import type { Region } from "@/lib/regions";
import type { AskLite, GenPage } from "@/lib/quotes";
import { RESERVE, bestTrim, chargePlan } from "@/lib/charge";
import { shortWeek } from "@/lib/format";
import { encode, type PickLite, type Road } from "@/lib/share";

const SHORT: Record<string, string> = {
  "long-distance": "장거리",
  "buy-now": "요즘 살 만한",
  suv: "SUV",
  value: "가성비",
  imported: "수입",
  "city-small": "도심 소형",
};
const FIRST = 6;

type Props = {
  asks: AskLite[]; askWeeks: readonly [string, string]; cars: Car[]; pages: Record<string, GenPage>;
  picks: PickLite[]; region: Region; km: number; road: Road; stn: number | null;
  /** 지난겨울 이 동네에서 고른 시간대에 영하 7도 이하였던 날(기록을 받았으면) */
  cold: { days: number; winter: string; place: string; when: string } | null;
};

/** 결과 안에서: GenRank가 AI에게 물은 질문 하나를 고르면, 그 질문에 AI가 말한 차들을 내 하루 거리로 다시 센다.
 *  계산은 위 결과와 같은 규칙(영하 7도 인증 × 80% ÷ 하루 거리, 차마다 가장 긴 트림). 순서는 인증값 긴 순 — AI 언급 수로는 줄 세우지 않는다. */
export default function AskInResult({ asks, askWeeks, cars, pages, picks, region, km, road, stn, cold }: Props) {
  const picked = picks.map((p) => p.key);
  const start = asks.find((a) => a.cars.some((c) => picked.includes(c.key))) ?? asks[0];
  const [slug, setSlug] = useState(start?.slug);
  const [all, setAll] = useState(false);
  const ask = asks.find((a) => a.slug === slug) ?? asks[0];
  if (!ask) return null;

  const rows = ask.cars.flatMap((c) => {
    const car = cars.find((x) => x.key === c.key);
    if (!car || !car.trims.length) return [];
    const t = bestTrim(car, road);
    const every = Math.floor((t.low * RESERVE) / km);
    return [{ key: c.key, name: car.name, answers: c.answers, low: t.low, every, tier: chargePlan(every).tier }];
  }).sort((a, b) => b.low - a.low || a.name.localeCompare(b.name, "ko"));
  const weekly = rows.filter((r) => r.tier === "weekly").length;
  const twice = rows.filter((r) => r.tier === "twice").length;
  const often = rows.length - weekly - twice;
  const shown = all ? rows : rows.slice(0, FIRST);
  // 고른 차가 3대 미만이면 비교에 더하고, 3대면 그 차로 바꿔서 다시 계산
  const add = picks.length < 3;
  const href = (key: string) => `/?${encode(add ? [...picks, { key, trim: null }] : [{ key, trim: null }], cars, region, km, road, stn)}#result`;

  return (
    <section aria-labelledby="ai-cars-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
      <div className="flex flex-col gap-1">
        <h3 id="ai-cars-title" className="text-[17px] font-bold">AI가 추천한 차라면, 하루 {km}km에</h3>
        <p className="text-[13px] text-sub">GenRank.com이 매주 AI에게 묻는 질문을 고르면, 그 질문에 AI가 말한 차들을 위와 같은 계산으로 다시 세요.</p>
      </div>

      <div role="radiogroup" aria-label="AI에게 물은 질문" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
        {asks.map((a) => (
          <button
            key={a.slug}
            type="button"
            role="radio"
            aria-checked={a.slug === ask.slug}
            onClick={() => { setSlug(a.slug); setAll(false); }}
            className={`h-10 shrink-0 rounded-full px-3.5 text-[13px] ${a.slug === ask.slug ? "bg-ink text-white" : "bg-bg text-ink hover:bg-line"}`}
          >
            {SHORT[a.slug] ?? a.question}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5 bg-card p-4">
        <p className="text-[13px] text-sub">
          AI에게 <a href={ask.qUrl} target="_blank" rel="noopener" className="underline underline-offset-2">&ldquo;{ask.question}&rdquo;</a>라고 물었을 때 AI {ask.ais}곳이 말한 전기차 {rows.length}대, 영하 7도인 날 하루 {km}km면
        </p>
        <p className="text-[20px] leading-snug font-bold">
          {weekly > 0 ? (
            <><span className="text-cold tabular-nums">{weekly}대</span>는 주 1회 충전으로 돼요</>
          ) : twice > 0 ? (
            <>주 1회로 되는 차는 없고, <span className="text-cold tabular-nums">{twice}대</span>는 주 2회쯤 충전해요</>
          ) : (
            <>모두 주 2회보다 자주 충전해야 해요</>
          )}
        </p>
        {(weekly > 0 || twice > 0) && (twice > 0 && weekly > 0 ? true : often > 0) && (
          <p className="text-[14px] text-sub">
            {weekly > 0 && twice > 0 && <>주 2회쯤 {twice}대</>}{weekly > 0 && twice > 0 && often > 0 && " · "}{often > 0 && <>더 자주 충전해야 하는 차 {often}대</>}
          </p>
        )}
        {cold && (
          <p className="text-[13px] text-sub">
            이렇게 추운 날이 {cold.winter} {cold.place} {cold.when}에 <strong className="text-ink">{cold.days}일</strong> 있었어요.
          </p>
        )}
      </div>

      <ol className="flex flex-col">
        {shown.map((r) => (
          <li key={r.key} className="flex flex-col gap-0.5 border-t border-line py-2.5 first:border-0">
            <div className="flex items-baseline justify-between gap-2">
              <Link href={`/car/${r.key}`} className="flex min-h-10 min-w-0 items-center truncate text-[15px] font-bold hover:underline">
                {r.name}
                {picked.includes(r.key) && <span className="ml-1.5 shrink-0 rounded bg-brand-soft px-1.5 text-[11px] font-medium text-brand">고른 차</span>}
              </Link>
              <span className="shrink-0 text-[13px] text-sub">
                {r.every < 1 ? <strong className="text-[16px] text-cold">하루 못 감</strong> : <><strong className="text-[18px] text-cold tabular-nums">{r.every}일</strong>에 한 번</>}
              </span>
            </div>
            <p className="flex flex-wrap items-center gap-x-3 text-[12px] text-sub">
              <span>영하 7도 {r.low}km</span>
              {pages[r.key] ? (
                <a href={pages[r.key].url} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center underline underline-offset-2">AI 답변 {r.answers}개에서 말함 ↗</a>
              ) : <span>AI 답변 {r.answers}개에서 말함</span>}
              {!picked.includes(r.key) && <a href={href(r.key)} className="inline-flex min-h-10 items-center font-medium text-brand underline underline-offset-2">{add ? "비교에 넣기 ›" : "이 차로 계산 ›"}</a>}
            </p>
          </li>
        ))}
      </ol>
      {rows.length > FIRST && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="inline-flex min-h-10 items-center self-start text-[13px] text-sub underline underline-offset-2">
          {all ? "접기" : `${rows.length - FIRST}대 더 보기`}
        </button>
      )}
      <p className="text-[11px] text-faint">
        차마다 영하 7도 인증(국립환경과학원)이 가장 긴 트림 기준 · 순서는 인증값 긴 순이고 AI 답변 수와는 관계없어요 · 주 1회 = 7일 이상에 한 번 ·
        AI 답변: GenRank.com {shortWeek(askWeeks[0])}~{shortWeek(askWeeks[1])} 주 측정 ·{" "}
        <Link href={`/ask/${ask.slug}`} className="underline underline-offset-2">이 질문 페이지</Link>
      </p>
    </section>
  );
}

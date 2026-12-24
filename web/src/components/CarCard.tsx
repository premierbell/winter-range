"use client";

import Link from "next/link";
import { useState } from "react";
import type { Car } from "@/lib/cars";
import type { GenPage, Quote } from "@/lib/quotes";
import { kmRange, shortWeek } from "@/lib/format";
import type { Road } from "./KmQuestion";

const RESERVE = 0.8; // 배터리를 다 쓰지 않고 20% 남겨 두는 가정
const SCALE = 700; // 막대 최대 km

type Props = { car: Car; trim: string | null; quotes: Quote[]; page?: GenPage; km: number; road: Road };
const ROAD_LABEL: Record<Road, string> = { city: "도심", mix: "복합", hwy: "고속도로" };

export default function CarCard({ car, trim, quotes, page, km, road }: Props) {
  const [more, setMore] = useState(false);
  const [oldOpen, setOldOpen] = useState(false);

  const trims = trim ? car.trims.filter((t) => t.name === trim) : car.trims;
  const lows = trims.map((t) => (road === "city" ? t.lowCityKm : road === "hwy" ? t.lowHwyKm : t.lowKm));
  const lowsMix = trims.map((t) => t.lowKm);
  const labels = trims.flatMap((t) => (t.labelKm ? [t.labelKm, t.labelKmMax ?? t.labelKm] : [t.roomKm]));
  const keeps = trims.map((t) => Math.round((t.lowKm / t.roomKm) * 100));
  const lo = Math.floor((Math.min(...lows) * RESERVE) / km), hi = Math.floor((Math.max(...lows) * RESERVE) / km);

  // 고른 트림을 말한 인용을 앞으로
  const ordered = trim ? [...quotes].sort((a, b) => Number(b.trims.includes(trim)) - Number(a.trims.includes(trim))) : quotes;
  const shown = more ? ordered : ordered.slice(0, 1);
  const pct = (n: number) => `${Math.min(100, (n / SCALE) * 100)}%`;

  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-3xl bg-card p-5">
      <header>
        <h3 className="text-[19px] font-bold"><Link href={`/car/${car.key}`} className="hover:underline">{car.name}</Link></h3>
        <p className="text-xs text-faint">{trim ?? `지금 파는 트림 ${car.trims.length}개 전체`}</p>
      </header>

      <div className="rounded-2xl bg-brand-soft p-4">
        <p className="text-[13px] text-sub">그렇게 추운 날, 하루 {km}km면</p>
        <p className="mt-0.5 text-[22px] leading-snug font-bold text-cold">
          {lo < 1 ? "하루를 다 못 달릴 수 있어요" : lo === hi ? `약 ${lo}일에 한 번 충전` : `약 ${lo}~${hi}일에 한 번 충전`}
        </p>
        <p className="mt-1 text-[11px] text-faint">겨울 인증({ROAD_LABEL[road]}) {kmRange(lows)} × 80%(20% 남기는 가정) ÷ 하루 거리</p>
      </div>

      <section className="flex flex-col gap-2" aria-label="AI가 한 말">
        <h4 className="text-[13px] font-medium text-sub">AI가 한 말 <span className="font-normal text-faint">· 최근 4주</span></h4>
        {shown.length === 0 && <p className="text-sm text-faint">최근 4주 AI 답변에서 이 차를 설명한 문장을 찾지 못했어요.</p>}
        <ul className="flex flex-col gap-2">
          {shown.map((q, i) => (
            <li key={i} className="rounded-xl border border-line p-3">
              {q.verdict === "same" && (
                <span className="mb-1.5 inline-block rounded-md bg-[#e5f8ee] px-2 py-0.5 text-[11px] font-medium text-[#0a7d45]">
                  공식값과 같아요
                </span>
              )}
              {q.verdict === "diff" && (
                <span className="mb-1.5 inline-block rounded-md bg-[#fff1e6] px-2 py-0.5 text-[11px] font-medium text-[#b54708]">
                  국내 공식값과 다른 숫자예요
                </span>
              )}
              <blockquote className="text-[14px] leading-relaxed">&ldquo;{q.text}&rdquo;</blockquote>
              <p className="mt-1.5 text-[11px] text-faint">
                {q.ai} ·{" "}
                <a href={q.qUrl} target="_blank" rel="noopener" className="underline underline-offset-2">
                  &lsquo;{q.question}&rsquo;
                </a>{" "}
                · {shortWeek(q.week)} 주
              </p>
              {q.verdict === "same" && q.evidence && <p className="mt-1 text-[11px] text-[#0a7d45]">{q.evidence}</p>}
              {q.verdict === "diff" && (
                <p className="mt-1 text-[11px] text-[#b54708]">
                  국내 공식값: 표시 {kmRange(car.trims.map((t) => t.labelKm ?? t.roomKm))} · 인증 상온 {kmRange(car.trims.map((t) => t.roomKm))}
                </p>
              )}
            </li>
          ))}
        </ul>
        {ordered.length > 1 && (
          <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="self-start text-xs text-sub underline underline-offset-2">
            {more ? "접기" : `AI 답변 ${ordered.length - 1}개 더 보기`}
          </button>
        )}
        {page && (
          <a href={page.url} target="_blank" rel="noopener" className="self-start text-xs text-sub underline underline-offset-2">
            GenRank.com에서 &lsquo;{page.name}&rsquo; 전체 답변 보기 ↗
          </a>
        )}
      </section>

      <section className="flex flex-col gap-1.5 text-sm" aria-label="공식값">
        <h4 className="text-[13px] font-medium text-sub">국내 공식값 · {trim ? "이 트림" : `트림 ${trims.length}개`}</h4>
        <div className="flex justify-between"><span className="text-sub">표시 주행거리(상온)</span><strong>{kmRange(labels)}</strong></div>
        <div className="flex justify-between"><span className="text-sub">겨울 (−7°C 인증, 복합)</span><strong className="text-cold">{kmRange(lowsMix)}</strong></div>
        {road !== "mix" && (
          <div className="flex justify-between"><span className="text-sub">겨울 ({ROAD_LABEL[road]})</span><strong className="text-cold">{kmRange(lows)}</strong></div>
        )}
        <div className="flex justify-between"><span className="text-sub">겨울에 남는 비율</span><strong>{Math.min(...keeps) === Math.max(...keeps) ? `${keeps[0]}%` : `${Math.min(...keeps)}~${Math.max(...keeps)}%`}</strong></div>

        <div aria-hidden className="relative mt-2 h-9">
          <div className="absolute inset-x-0 top-2 h-2 rounded-full bg-bg" />
          <div className="absolute top-2 h-2 rounded-full bg-line" style={{ left: pct(Math.min(...labels)), width: `max(4px, calc(${pct(Math.max(...labels))} - ${pct(Math.min(...labels))}))` }} />
          <div className="absolute top-2 h-2 rounded-full bg-cold" style={{ left: pct(Math.min(...lowsMix)), width: `max(4px, calc(${pct(Math.max(...lowsMix))} - ${pct(Math.min(...lowsMix))}))` }} />
          <span className="absolute top-5 left-0 text-[10px] text-faint">0</span>
          <span className="absolute top-5 right-0 text-[10px] text-faint">{SCALE}km</span>
        </div>
        <p className="text-[11px] text-faint">
          <span className="text-cold">■</span> 겨울 인증 · <span className="text-line">■</span> 표시 주행거리
          {" · "}
          {car.price ? `참고 가격 약 ${Math.round(car.price.min / 1e4).toLocaleString()}만~${Math.round(car.price.max / 1e4).toLocaleString()}만 원` : "가격 정보 없음"}
        </p>
      </section>

      <div>
        <button
          type="button"
          onClick={() => setOldOpen(!oldOpen)}
          aria-expanded={oldOpen}
          className="min-h-10 rounded-xl bg-bg px-3 text-[13px] text-sub hover:bg-line"
        >
          이전 버전 / 중고차라면 {oldOpen ? "▲" : "▼"}
        </button>
        {oldOpen && (
          <div className="mt-2 flex flex-col gap-1.5 rounded-xl border border-dashed border-line p-3 text-[13px]">
            {car.oldTrims.length === 0 && <span className="text-sub">이전 버전 인증 기록이 없어요.</span>}
            {car.oldTrims.map((t) => (
              <div key={t.name + t.certDate} className="flex justify-between gap-2">
                <span className="min-w-0">{t.name} <span className="text-faint">· {t.reason} · {t.certDate.slice(0, 7)} 인증</span></span>
                <span className="shrink-0">겨울 <strong className="text-cold">{t.lowKm}km</strong></span>
              </div>
            ))}
            <span className="text-xs text-faint">중고차는 배터리가 닳아 실제 주행거리가 인증값(새 차 기준)보다 짧을 수 있어요. 히트펌프가 달려 있는지도 꼭 확인하세요.</span>
          </div>
        )}
      </div>
    </article>
  );
}

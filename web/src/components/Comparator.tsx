"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Car } from "@/lib/cars";
import type { Region } from "@/lib/regions";
import type { AskLite, GenPage, Quote } from "@/lib/quotes";
import KmQuestion, { type Road } from "./KmQuestion";
import RegionQuestion from "./RegionQuestion";
import Results from "./Results";
import { kmRange, wonRange } from "@/lib/format";
import CarPicker from "./CarPicker";
import { encode } from "@/lib/share";
import { dongOf, regionLabel } from "@/lib/place";
import { loadArea } from "@/lib/weather";

export type Pick = { key: string; trim: string | null }; // trim null = 전체 트림(범위)

type Props = { cars: Car[]; groups: readonly string[]; latestWeek: string; regions: Region[]; quotes: Record<string, Quote[]>; pages: Record<string, GenPage>; asks: AskLite[]; askWeeks: readonly [string, string];
  /** 차종 페이지·지역 페이지에서 미리 채워 두는 값 */
  initialCar?: string; initialRegion?: Region;
  /** 공유 링크(?cars=…)에서 읽은 값 */
  initialPicks?: Pick[]; initialKm?: number | null; draftKm?: number | null; initialRoad?: Road; initialStn?: number | null;
};

export default function Comparator({ cars, groups, latestWeek, regions, quotes, pages, asks, askWeeks, initialCar, initialRegion, initialPicks, initialKm, draftKm, initialRoad, initialStn }: Props) {
  const [slots, setSlots] = useState<(Pick | null)[]>(() => {
    const first: Pick[] = initialPicks?.length ? initialPicks : initialCar ? [{ key: initialCar, trim: null }] : [];
    return [0, 1, 2].map((i) => first[i] ?? null);
  });
  const [active, setActive] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [stnInfo, setStnInfo] = useState<{ stn: number; label: string } | null>(null); // 고른 동네 관측소 이름(요약 카드용) // 결과가 나온 뒤 조건 카드를 펼쳐 고치는 중
  const [region, setRegion] = useState<Region | null>(initialRegion ?? null);
  const [km, setKm] = useState<number | null>(initialKm ?? null);
  const [road, setRoad] = useState<Road>(initialRoad ?? "mix");
  // 결과 화면에서 고른 동네 관측소(AWS). 지역이 바뀌면 code가 달라져 무시됨
  const [local, setLocal] = useState<{ code: string; stn: number; pt?: { lat: number; lng: number; label: string } } | null>(
    initialStn && initialRegion ? { code: initialRegion.code, stn: initialStn } : null,
  );
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const byKey = (k: string) => cars.find((c) => c.key === k)!;

  const close = useCallback(() => {
    setActive((i) => {
      if (i !== null) requestAnimationFrame(() => slotRefs.current[i]?.querySelector("button")?.focus({ preventScroll: true }));
      return null;
    });
  }, []);

  const pick = (key: string) => {
    if (active === null) return;
    const next = slots.slice();
    next[active] = { key, trim: null };
    setSlots(next);
    close();
    requestAnimationFrame(() => slotRefs.current[0]?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  const setTrim = (i: number, trim: string | null) => {
    const next = slots.slice();
    next[i] = { ...next[i]!, trim };
    setSlots(next);
  };
  const clear = (i: number) => {
    const next = slots.slice();
    next[i] = null;
    setSlots(next);
  };

  const chosen = slots.filter(Boolean) as Pick[];
  // 차를 하나라도 고르면 첫 화면의 소개 섹션([data-home-intro])을 숨김(globals.css). 미리 만든 HTML에는 그대로 있음
  const started = chosen.length > 0;
  useEffect(() => {
    document.documentElement.toggleAttribute("data-calc", started);
    return () => document.documentElement.removeAttribute("data-calc");
  }, [started]);
  const ready = chosen.length >= 1;
  const step = !ready ? 0 : !region ? 1 : km === null ? 2 : 3;

  // 다음 단계가 처음 열릴 때만 그쪽으로 스크롤(토스식 한 단계씩)
  const seen = useRef(initialKm != null ? 0 : initialCar || initialPicks?.length ? 1 : 0); // 미리 고른 단계로는 스크롤하지 않음(공유 링크로 결과까지 왔으면 결과로)
  useEffect(() => {
    if (step <= seen.current || active !== null) return;
    seen.current = step;
    const id = ["", "q-region", "q-region", "result"][step]; // 지역을 고른 뒤에도 지역 카드에 머물러 동네 목록이 보이게(하루 거리는 바로 아래)
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
  }, [step, active]);

  // 질문 페이지에서 차를 골라 왔으면(#q-region) 바로 '어디 사세요?'로
  useEffect(() => {
    if (step === 1 && window.location.hash === "#q-region") requestAnimationFrame(() => document.getElementById("q-region")?.scrollIntoView({ block: "start" }));
  }, [step]);

  // 결과가 나오면 주소창을 공유 링크로(새 기록 없이 바꿈). 결과 전이면 쿼리 없앰
  const stnNow = local && region && local.code === region.code ? local.stn : null;
  useEffect(() => {
    if (!region || stnNow === null) return;
    let alive = true;
    loadArea(region.code).then((list) => {
      const x = list.find((y) => y.stn === stnNow);
      if (alive && x) setStnInfo({ stn: x.stn, label: `${dongOf(x.addr)} · ${x.name} 관측소` });
    });
    return () => { alive = false; };
  }, [region, stnNow]);
  const placeNote = stnNow !== null && stnInfo?.stn === stnNow ? stnInfo.label : null;
  const qs = step === 3 ? encode(chosen, cars, region, km, road, stnNow) : "";
  // 받아 온 링크(?cars=… 등)는 지우지 않는다: 느린 브라우저(삼성 인터넷)에서는 주소를 읽기 전의 빈 계산기가 먼저 그려져
  // 여기서 주소를 지워 버리면 고른 차가 사라졌다. 그래서 이 계산기가 직접 써 넣은 주소만 나중에 지운다.
  const wrote = useRef(false);
  useEffect(() => {
    if (!qs && !wrote.current) return;
    wrote.current = !!qs;
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [qs]);

  if (step === 3 && !editing && active === null)
    return (
      <>
      <section aria-label="고른 조건" className="flex items-start justify-between gap-3 border-t-2 border-ink pt-5 pb-2">
        <dl className="grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
          <dt className="text-sub">차</dt>
          <dd className="min-w-0 font-medium">{chosen.map((c) => byKey(c.key).name + (c.trim ? ` (${c.trim})` : "")).join(", ")}</dd>
          <dt className="text-sub">사는 곳</dt>
          <dd className="font-medium">
            {regionLabel(region!)}
            {placeNote && <span className="block text-[13px] font-normal text-sub">{placeNote}</span>}
          </dd>
          <dt className="text-sub">하루</dt>
          <dd className="font-medium">{km}km</dd>
        </dl>
        <button
          type="button"
          onClick={() => { setEditing(true); requestAnimationFrame(() => document.getElementById("pick-title")?.scrollIntoView({ block: "start" })); }}
          className="min-h-10 shrink-0 rounded-lg bg-bg px-3 text-sm font-medium text-sub hover:bg-line"
        >
          바꾸기
        </button>
      </section>
      <Results cars={cars} picks={chosen} region={region!} km={km!} road={road} onRoad={setRoad} quotes={quotes} pages={pages} asks={asks} askWeeks={askWeeks} local={local} onLocal={setLocal} />
      </>
    );

  return (
    <>
    <section aria-labelledby="pick-title" className="flex flex-col gap-4 border-t-2 border-ink pt-5 pb-2">
      <h2 id="pick-title" className="text-[20px] font-bold">
        어떤 차가 궁금해요?
        <span className="mt-0.5 block text-[14px] font-normal text-sub">1대도 되고, 비교하려면 3대까지</span>
      </h2>

      <div className={`grid grid-cols-1 gap-2 ${chosen.length ? "sm:grid-cols-3 sm:gap-3" : ""}`}>
        {slots.map((s, i) => {
          const isActive = active === i;
          const firstEmpty = slots.findIndex((x) => !x);
          if (!s)
            return (
              <div key={i} ref={(el) => { slotRefs.current[i] = el; }} className={i === firstEmpty || isActive ? "" : "hidden"}>
                {chosen.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setActive(isActive ? null : i)}
                    aria-expanded={isActive}
                    className={`flex min-h-14 w-full items-center justify-between rounded-md px-5 text-[17px] font-bold transition-colors ${
                      isActive ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-ink text-white hover:bg-ink/90"
                    }`}
                  >
                    차 고르기
                    <span aria-hidden className="text-xl font-normal">{isActive ? "▴" : "›"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActive(isActive ? null : i)}
                    aria-expanded={isActive}
                    className={`flex h-full min-h-14 w-full items-center justify-center gap-2 rounded-md border-2 border-dashed text-[15px] transition-colors sm:min-h-32 sm:flex-col sm:gap-1 ${
                      isActive ? "border-brand bg-brand-soft text-brand" : "border-line bg-bg text-sub hover:border-faint"
                    }`}
                  >
                    <span aria-hidden className="text-2xl leading-none">+</span>
                    비교할 차 추가 (선택)
                  </button>
                )}
              </div>
            );
          const car = byKey(s.key);
          const trim = s.trim ? car.trims.find((t) => t.name === s.trim) : null;
          const lows = trim ? [trim.lowKm] : car.trims.map((t) => t.lowKm);
          return (
            <div
              key={i}
              ref={(el) => { slotRefs.current[i] = el; }}
              className={`rise flex min-w-0 flex-col gap-1.5 rounded-md p-4 sm:min-h-32 ${isActive ? "bg-brand-soft ring-2 ring-brand" : "bg-bg"}`}
            >
              <div className="flex items-start justify-between gap-1">
                <strong className="text-[15px] leading-snug sm:text-base">{car.name}</strong>
                <button
                  type="button"
                  onClick={() => clear(i)}
                  aria-label={`${car.name} 빼기`}
                  className="-mt-2 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-faint hover:bg-line"
                >
                  ✕
                </button>
              </div>
              <span className="text-xs text-sub">
                겨울 <strong className="text-[15px] text-cold">{kmRange(lows)}</strong>
              </span>
              {car.trims.length > 1 && (
                <>
                  <label className="sr-only" htmlFor={`trim-${i}`}>{car.name} 트림</label>
                  <select
                    id={`trim-${i}`}
                    value={s.trim ?? ""}
                    onChange={(e) => setTrim(i, e.target.value || null)}
                    className="mt-auto h-10 w-full min-w-0 truncate rounded-lg border border-line bg-card px-2 text-[13px]"
                  >
                    <option value="">전체 트림 {car.trims.length}개</option>
                    {car.trims.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.aiNamed ? "★ " : ""}{t.name} · 겨울 {t.lowKm}km
                      </option>
                    ))}
                  </select>
                </>
              )}
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-faint">{wonRange(car.price)}</span>
                <button
                  type="button"
                  onClick={() => setActive(isActive ? null : i)}
                  className="min-h-10 shrink-0 text-xs text-sub underline underline-offset-2"
                >
                  바꾸기
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {chosen.some((s) => byKey(s.key).trims.some((t) => t.aiNamed)) && (
        <p className="-mt-1 text-xs text-faint">★ = 최근 4주 AI 답변이 콕 집어 말한 트림</p>
      )}

      {active !== null && (
        <CarPicker
          cars={cars}
          groups={groups}
          taken={chosen.map((s) => s.key)}
          slotNo={active + 1}
          latestWeek={latestWeek}
          onPick={pick}
          onClose={close}
        />
      )}

    </section>

    {ready && (
      <section id="q-region" aria-labelledby="q-region-title" className="rise flex scroll-mt-4 flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
        <h2 id="q-region-title" className="text-[20px] font-bold">어디 사세요?</h2>
        <RegionQuestion regions={regions} value={region} onChange={setRegion} onLocal={setLocal} />
      </section>
    )}

    {ready && region && (
      <section id="q-km" aria-labelledby="q-km-title" className="rise flex scroll-mt-4 flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
        <h2 id="q-km-title" className="text-[20px] font-bold">하루에 얼마나 달려요?</h2>
        <KmQuestion value={km} onChange={setKm} road={road} onRoad={setRoad} start={draftKm ?? undefined} />
        {step === 3 && editing && (
          <button
            type="button"
            onClick={() => { setEditing(false); requestAnimationFrame(() => document.getElementById("result")?.scrollIntoView({ block: "start" })); }}
            className="mt-1 flex min-h-12 items-center justify-center rounded-md bg-ink text-[16px] font-bold text-white"
          >
            다 골랐어요 · 결과 보기
          </button>
        )}
      </section>
    )}

    {ready && region && km !== null && <Results cars={cars} picks={chosen} region={region} km={km} road={road} onRoad={setRoad} quotes={quotes} pages={pages} asks={asks} askWeeks={askWeeks} local={local} onLocal={setLocal} />}
    </>
  );
}

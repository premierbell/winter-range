"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type { Car } from "@/lib/cars";
import { kmRange } from "@/lib/format";
import CarPicker from "./CarPicker";
import TripCheck from "./TripCheck";

type Pick = { key: string; trim: string | null };
type Props = { cars: Car[]; groups: readonly string[]; latestWeek: string };
const MAX = 3;

/** /trip: 차(1~3대) → 출발지·도착지·출발 시각 → 차마다 배터리 %. 사는 곳·하루 거리는 묻지 않는다.
 *  ?car=키 로 오면(차종 페이지·첫 화면에서) 그 차를 미리 골라 둔다. */
export default function TripPlanner(props: Props) {
  return (
    <Suspense fallback={<Planner {...props} initial={null} />}>
      <FromLink {...props} />
    </Suspense>
  );
}

function FromLink(props: Props) {
  const k = useSearchParams().get("car");
  const ok = k && props.cars.some((c) => c.key === k && c.trims.length) ? k : null;
  return <Planner key={ok ?? ""} {...props} initial={ok} />;
}

function Planner({ cars, groups, latestWeek, initial }: Props & { initial: string | null }) {
  const [picks, setPicks] = useState<Pick[]>(initial ? [{ key: initial, trim: null }] : []);
  const [open, setOpen] = useState(false);
  const usable = cars.filter((c) => c.trims.length);
  const byKey = (k: string) => cars.find((c) => c.key === k)!;

  return (
    <>
      <section aria-labelledby="trip-car-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
        <h2 id="trip-car-title" className="text-[20px] font-bold">
          어떤 차로 가요?
          <span className="mt-0.5 block text-[14px] font-normal text-sub">비교하려면 {MAX}대까지</span>
        </h2>

        {picks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {picks.map((p, i) => {
              const car = byKey(p.key);
              return (
                <li key={p.key} className="flex flex-col gap-1.5 rounded-md bg-bg p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <strong className="block text-[15px]">{car.name}</strong>
                      <span className="text-xs text-sub">겨울 <strong className="text-[14px] text-cold">{kmRange(car.trims.map((t) => t.lowKm))}</strong></span>
                    </span>
                    <button type="button" onClick={() => setPicks(picks.filter((_, j) => j !== i))} aria-label={`${car.name} 빼기`}
                      className="-mt-1 -mr-1 grid size-10 shrink-0 place-items-center rounded-full text-faint hover:bg-line">✕</button>
                  </div>
                  {car.trims.length > 1 && (
                    <>
                      <label className="sr-only" htmlFor={`trip-trim-${i}`}>{car.name} 트림</label>
                      <select id={`trip-trim-${i}`} value={p.trim ?? ""}
                        onChange={(e) => setPicks(picks.map((x, j) => (j === i ? { ...x, trim: e.target.value || null } : x)))}
                        className="h-10 w-full min-w-0 truncate rounded-lg border border-line bg-card px-2 text-[13px]">
                        <option value="">트림 안 고름(영하 7도 인증이 가장 긴 트림으로 계산)</option>
                        {car.trims.map((t) => <option key={t.name} value={t.name}>{t.name} · 겨울 {t.lowKm}km</option>)}
                      </select>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {picks.length < MAX && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            className={picks.length === 0
              ? `flex min-h-14 w-full items-center justify-between rounded-md px-5 text-[17px] font-bold ${open ? "bg-brand-soft text-brand ring-2 ring-brand" : "bg-ink text-white hover:bg-ink/90"}`
              : `flex min-h-12 w-full items-center justify-center gap-2 rounded-md border-2 border-dashed text-[15px] ${open ? "border-brand bg-brand-soft text-brand" : "border-line bg-bg text-sub hover:border-faint"}`}>
            {picks.length === 0 ? <>차 고르기<span aria-hidden className="text-xl font-normal">{open ? "▴" : "›"}</span></> : <><span aria-hidden className="text-2xl leading-none">+</span>비교할 차 추가 (선택)</>}
          </button>
        )}
        {open && (
          <CarPicker cars={usable} groups={groups} taken={picks.map((p) => p.key)} slotNo={picks.length + 1} latestWeek={latestWeek}
            onPick={(key) => { setPicks([...picks, { key, trim: null }]); setOpen(false); }}
            onClose={() => setOpen(false)} />
        )}
      </section>

      <TripCheck cars={cars} picks={picks} standalone />
    </>
  );
}

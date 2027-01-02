"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import type { Car } from "@/lib/cars";
import { kmRange } from "@/lib/format";
import CarPicker from "./CarPicker";
import TripCheck, { type TripPreset } from "./TripCheck";

type Pick = { key: string; trim: string | null };
type Props = { cars: Car[]; groups: readonly string[]; latestWeek: string };
const MAX = 3;
const EX_CAR = "hyundai-ioniq6";
// 12/31에 실제로 계산해 본 길. 버튼을 누르면 같은 길·같은 출발 시각(내일 아침 7시)을 지금 예보로 다시 계산
const EXAMPLE: TripPreset = {
  origin: { label: "종로구청 본관", lat: 37.574771, lng: 126.979612 },
  dest: { label: "강릉역", lat: 37.764524, lng: 128.899628 },
  dep: "am",
};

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
  const [swap, setSwap] = useState<number | null>(null); // 바꾸는 중인 차(칸 번호)
  const [run, setRun] = useState<{ n: number; preset?: TripPreset }>({ n: 0 }); // 예시 버튼을 누르면 길 찾기 칸을 새로 그림
  const tryExample = () => {
    const keep = picks.some((p) => p.key === EX_CAR) ? picks : [{ key: EX_CAR, trim: null }, ...picks].slice(0, MAX);
    setPicks(keep);
    setRun((r) => ({ n: r.n + 1, preset: EXAMPLE }));
    requestAnimationFrame(() => document.getElementById("trip-title")?.scrollIntoView({ block: "start" }));
  };
  const usable = cars.filter((c) => c.trims.length);
  const byKey = (k: string) => cars.find((c) => c.key === k)!;

  return (
    <>
      {/* 입력 전에도 어떤 답이 나오는지: 실제로 계산해 본 한 번(날짜를 밝힘) + 같은 길을 지금 예보로 바로 */}
      <figure className="flex flex-col gap-2 rounded-md bg-ink p-4 text-white">
        <figcaption className="text-[12px] text-white/70">예: 12월 31일에 계산해 본 길 · 예보는 날마다 바뀌어요</figcaption>
        <p className="text-[15px] font-bold">서울 종로 → 강릉역 · 아침 7시 출발 · 현대 아이오닉 6</p>
        <div className="grid grid-cols-2 gap-3">
          <p className="flex flex-col"><span className="text-[12px] text-white/70">편도</span><span className="text-[34px] leading-tight font-black text-[#b8dbf3] tabular-nums">49%</span></p>
          <p className="flex flex-col"><span className="text-[12px] text-white/70">왕복</span><span className="text-[34px] leading-tight font-black tabular-nums">99%</span></p>
        </div>
        <p className="text-[14px] text-white/90">223km 중 222km가 영하 7도 이하 예보(가장 추운 곳 영동고속도로 −19°) → 가서 한 번 충전하고 오는 게 안전해요</p>
        <button type="button" onClick={tryExample} className="mt-1 flex min-h-12 items-center justify-center rounded-md bg-white px-4 text-[15px] font-bold text-ink hover:bg-white/90">
          같은 길을 지금 예보로 계산해 보기 ↓
        </button>
      </figure>

      <section aria-labelledby="trip-car-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
        <h2 id="trip-car-title" className="text-[20px] font-bold">
          어떤 차로 가요?
          <span className="mt-0.5 block text-[14px] font-normal text-sub">비교하려면 {MAX}대까지</span>
        </h2>

        {picks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {picks.map((p, i) => {
              const car = byKey(p.key);
              const fromLink = i === 0 && p.key === initial;
              return (
                <li key={p.key} className="flex flex-col gap-1.5 rounded-md bg-bg p-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <strong className="block text-[15px]">{car.name}</strong>
                      <span className="text-xs text-sub">겨울 <strong className="text-[14px] text-cold">{kmRange(car.trims.map((t) => t.lowKm))}</strong></span>
                    </span>
                    <span className="-mt-1 -mr-1 flex shrink-0 items-center">
                      <button type="button" onClick={() => { setSwap(swap === i ? null : i); setOpen(false); }} aria-expanded={swap === i}
                        className="h-10 px-2 text-[13px] text-sub underline underline-offset-2">바꾸기</button>
                      <button type="button" onClick={() => { setPicks(picks.filter((_, j) => j !== i)); setSwap(null); }} aria-label={`${car.name} 빼기`}
                        className="grid size-10 place-items-center rounded-full text-faint hover:bg-line">✕</button>
                    </span>
                  </div>
                  {fromLink && <p className="text-[12px] text-sub">앞 페이지에서 보던 차를 골라 뒀어요. 다른 차면 &lsquo;바꾸기&rsquo;.</p>}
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

        {swap !== null && picks[swap] && (
          <CarPicker cars={usable} groups={groups} taken={picks.map((p) => p.key)} slotNo={swap + 1} latestWeek={latestWeek}
            onPick={(key) => { setPicks(picks.map((x, j) => (j === swap ? { key, trim: null } : x))); setSwap(null); }}
            onClose={() => setSwap(null)} />
        )}

        {picks.length < MAX && (
          <button type="button" onClick={() => { setOpen(!open); setSwap(null); }} aria-expanded={open}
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

      <TripCheck key={run.n} cars={cars} picks={picks} standalone preset={run.preset} />
    </>
  );
}

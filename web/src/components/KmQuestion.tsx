"use client";

import { useState } from "react";

const MIN = 10, MAX = 200, MARKS = [20, 40, 60, 80, 100];

export type Road = "city" | "mix" | "hwy";
export const ROADS: { id: Road; label: string; note: string }[] = [
  { id: "city", label: "거의 시내", note: "저온 도심 인증값" },
  { id: "mix", label: "반반", note: "저온 복합 인증값" },
  { id: "hwy", label: "거의 고속도로", note: "저온 고속도로 인증값" },
];

type Props = { value: number | null; onChange: (km: number | null) => void; road: Road; onRoad: (r: Road) => void; start?: number };

export default function KmQuestion({ value, onChange, road, onRoad, start }: Props) {
  const [draft, setDraft] = useState(start && start >= MIN && start <= MAX ? start : 40);

  if (value !== null)
    return (
      <div className="flex items-center justify-between gap-2">
        <strong className="text-[19px]">하루 {value}km · {ROADS.find((r) => r.id === road)!.label}</strong>
        <button type="button" onClick={() => { setDraft(value); onChange(null); }} className="min-h-10 rounded-lg px-3 text-sm text-sub hover:bg-bg">
          수정
        </button>
      </div>
    );

  const set = (n: number) => setDraft(Math.max(MIN, Math.min(MAX, Math.round(n) || MIN)));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline gap-2">
        <label htmlFor="km-input" className="sr-only">하루 주행거리(km)</label>
        <input
          id="km-input"
          type="number"
          inputMode="numeric"
          min={MIN}
          max={MAX}
          value={draft}
          onChange={(e) => set(Number(e.target.value))}
          className="h-12 w-24 rounded-xl bg-bg px-3 text-right text-[22px] font-bold outline-none focus:ring-2 focus:ring-brand"
        />
        <span className="text-[17px] font-medium">km / 하루</span>
      </div>
      <div>
        <input
          type="range"
          aria-label="하루 주행거리 슬라이더"
          min={MIN}
          max={120}
          step={5}
          value={Math.min(draft, 120)}
          onChange={(e) => set(Number(e.target.value))}
          className="w-full accent-brand"
          list="km-marks"
        />
        <datalist id="km-marks">{MARKS.map((m) => <option key={m} value={m} />)}</datalist>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {MARKS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDraft(m)}
              className={`h-10 rounded-full px-3 text-xs ${draft === m ? "bg-ink text-white" : "bg-bg text-sub hover:bg-line"}`}
            >
              {m}km
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-faint">출퇴근 왕복 + 자주 가는 곳. 120km 넘으면 숫자로 입력해 주세요.</p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-medium">주로 어디를 달려요?</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {ROADS.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={road === r.id}
              onClick={() => onRoad(r.id)}
              className={`min-h-11 rounded-xl text-[14px] ${road === r.id ? "bg-ink font-medium text-white" : "bg-bg text-sub hover:bg-line"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={() => onChange(draft)} className="h-13 min-h-12 rounded-2xl bg-brand text-[16px] font-bold text-white hover:bg-[#1f5f8a]">
        하루 {draft}km로 충전 주기 보기
      </button>
    </div>
  );
}

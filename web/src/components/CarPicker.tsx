"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Car } from "@/lib/cars";
import { brandList, brandOf } from "@/lib/brand";
import { kmRange, shortWeek } from "@/lib/format";

type Props = {
  cars: Car[];
  groups: readonly string[];
  taken: string[];
  slotNo: number;
  latestWeek: string;
  onPick: (key: string) => void;
  onClose: () => void;
};

const winter = (c: Car) => kmRange(c.trims.map((t) => t.lowKm));
const byOriginThenName = (a: Car, b: Car) =>
  a.origin === b.origin ? a.name.localeCompare(b.name, "ko") : a.origin === "국산" ? -1 : 1;

/** 빈 칸을 누르면 그 아래에 열리는 차 고르기 패널(인라인). */
export default function CarPicker({ cars, groups, taken, slotNo, latestWeek, onPick, onClose }: Props) {
  const usedGroups = groups.filter((g) => cars.some((c) => c.group === g));
  const brands = useMemo(() => brandList(cars.map((c) => c.name)), [cars]);
  const [mode, setMode] = useState<"group" | "brand">("group");
  const [group, setGroup] = useState<string>(usedGroups[1] ?? usedGroups[0]);
  const [brand, setBrand] = useState<string>(brands[0]);
  const chips = mode === "group" ? usedGroups : brands;
  const chip = mode === "group" ? group : brand;
  const setChip = mode === "group" ? setGroup : setBrand;
  const [q, setQ] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    search.current?.focus({ preventScroll: true });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const query = q.trim().toLowerCase().replace(/\s+/g, "");
  const list = useMemo(() => {
    const hit = query
      ? cars.filter((c) => c.name.toLowerCase().replace(/\s+/g, "").includes(query))
      : cars.filter((c) => (mode === "group" ? c.group === group : brandOf(c.name) === brand));
    const sorted = [...hit].sort(byOriginThenName);
    return { now: sorted.filter((c) => c.mention === "thisWeek"), recent: sorted.filter((c) => c.mention === "recent") };
  }, [cars, group, brand, mode, query]);

  const row = (c: Car) => {
    const isTaken = taken.includes(c.key);
    return (
      <li key={c.key}>
        <button
          type="button"
          disabled={isTaken}
          onClick={() => onPick(c.key)}
          className="flex w-full min-h-14 items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-bg active:bg-line disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent"
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-medium">{c.name}</span>
            <span className="text-xs text-faint">
              {c.origin}
              {(query || mode === "brand") && ` · ${c.group}`}
              {c.mention === "recent" && ` · ${shortWeek(c.lastWeek)} 주에 언급`}
            </span>
          </span>
          <span className="shrink-0 text-right text-sm">
            {isTaken ? (
              <span className="text-faint">선택됨</span>
            ) : (
              <>
                <span className="block text-[11px] text-faint">겨울</span>
                <span className="font-medium text-cold">{winter(c)}</span>
              </>
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div ref={box} role="dialog" aria-label={`${slotNo}번째 차 고르기`} className="rise -mx-2 overflow-hidden rounded-md sm:mx-0 bg-card shadow-[0_8px_32px_rgba(0,23,51,0.12)]">
      <div className="flex flex-col gap-3 border-b border-line px-5 pt-5 pb-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">{slotNo}번째 차 고르기</h3>
          <button type="button" onClick={onClose} className="min-h-10 rounded-lg px-3 text-sm text-sub hover:bg-bg">
            닫기
          </button>
        </div>
        <label className="sr-only" htmlFor="car-search">차 이름 검색</label>
        <input
          id="car-search"
          ref={search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="차 이름으로 찾기 (예: EV3, 모델 Y)"
          className="h-12 rounded-md bg-bg px-4 text-[15px] outline-none placeholder:text-faint focus:ring-2 focus:ring-brand"
        />
        {!query && (
          <div className="flex flex-col gap-2">
            <div className="flex self-start rounded-lg bg-bg p-0.5 text-[13px]" role="radiogroup" aria-label="나눠 보기">
              {([["group", "차급별"], ["brand", "제조사별"]] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`h-10 rounded-md px-3 font-medium ${mode === m ? "bg-card text-ink shadow-sm" : "text-sub"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="tablist" aria-label={mode === "group" ? "차급" : "제조사"}>
              {chips.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="tab"
                  aria-selected={g === chip}
                  onClick={() => setChip(g)}
                  className={`h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors ${
                    g === chip ? "bg-ink text-white" : "bg-bg text-sub hover:bg-line"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="max-h-[min(380px,55dvh)] overflow-y-auto overscroll-contain">
        {list.now.length + list.recent.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-sub">
            최근 4주 AI 답변에 나온 차 중에 &lsquo;{q}&rsquo;가 없어요.
          </p>
        )}
        {list.now.length > 0 && (
          <section>
            <h4 className="px-5 pt-3 pb-1 text-xs font-medium text-faint">이번 주({shortWeek(latestWeek)}) AI 답변에 나온 차 · 추천 순위 아님</h4>
            <ul>{list.now.map(row)}</ul>
          </section>
        )}
        {list.recent.length > 0 && (
          <section className="border-t border-line">
            <h4 className="px-5 pt-3 pb-1 text-xs font-medium text-faint">최근 4주에 말한 차 · 이번 주엔 없음</h4>
            <ul>{list.recent.map(row)}</ul>
          </section>
        )}
      </div>
      <p className="border-t border-line px-5 py-3 text-xs text-faint">
        국산 먼저, 가나다순 · 겨울 = 저온(−7°C) 공식 인증, 지금 파는 트림 범위
      </p>
    </div>
  );
}

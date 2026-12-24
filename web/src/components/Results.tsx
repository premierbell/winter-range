"use client";

import { useEffect, useState } from "react";
import type { Car } from "@/lib/cars";
import type { Region } from "@/lib/regions";
import type { GenPage, Quote } from "@/lib/quotes";
import CarCard from "./CarCard";
import ChargerMap from "./ChargerMap";
import type { Road } from "./KmQuestion";
import { coldDays, DEFAULT_HOURS, loadNow, loadStation, nowVsLast, type NowWeather, type StationWeather } from "@/lib/weather";
import { regionLabel } from "./RegionQuestion";
import type { Pick } from "./Comparator";

const WINDOWS: { id: string; label: string; hours: number[] }[] = [
  { id: "commute", label: "출퇴근 (7–9시, 18–20시)", hours: DEFAULT_HOURS },
  { id: "day", label: "낮 (10–17시)", hours: [10, 11, 12, 13, 14, 15, 16, 17] },
  { id: "night", label: "밤·새벽 (21–6시)", hours: [21, 22, 23, 0, 1, 2, 3, 4, 5, 6] },
  { id: "all", label: "하루 종일", hours: Array.from({ length: 24 }, (_, h) => h) },
];
const winterLabel = (l: string) => `${l.slice(2, 4)}–${l.slice(5)} 겨울`;

type Props = { cars: Car[]; picks: Pick[]; region: Region; km: number; road: Road; quotes: Record<string, Quote[]>; pages: Record<string, GenPage> };

export default function Results({ cars, picks, region, km, road, quotes, pages }: Props) {
  const [useAlt, setUseAlt] = useState(false);
  const [win, setWin] = useState(WINDOWS[0]);
  const [got, setGot] = useState<{ stn: number; w?: StationWeather; err?: string } | null>(null);
  const [nowGot, setNowGot] = useState<{ stn: number; n: NowWeather | null } | null>(null);
  const stn = useAlt && region.alt ? region.alt : region.stn;

  useEffect(() => {
    let alive = true;
    loadStation(stn).then(
      (w) => alive && setGot({ stn, w }),
      (e: Error) => alive && setGot({ stn, err: e.message }),
    );
    loadNow(stn).then((n) => alive && setNowGot({ stn, n }));
    return () => { alive = false; };
  }, [stn]);
  const cur = got?.stn === stn ? got : null; // 관측소를 바꾸면 새 자료가 올 때까지 비움
  const w = cur?.w ?? null, err = cur?.err ?? null;

  const counts = w ? coldDays(w, win.hours) : null;
  const nowData = nowGot?.stn === stn ? nowGot.n : null;
  const now = w && nowData ? nowVsLast(nowData, w, win.hours) : null;
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  const dist = useAlt ? region.altKm : region.km;

  return (
    <section id="result" aria-labelledby="result-title" className="rise flex flex-col gap-3">
      <h2 id="result-title" className="sr-only">결과</h2>

      <div className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-white sm:p-6">
        <p className="text-[13px] text-white/70">
          {regionLabel(region)} · {win.label} 기온이 <strong className="text-white">영하 7도 이하</strong>였던 날
        </p>
        {err && <p className="text-sm">{err} 잠시 뒤 다시 열어 주세요.</p>}
        {now && (
          <div className="rounded-2xl bg-white/10 px-4 py-3">
            <span className="text-xs text-white/70">올겨울 지금까지 · 12/1–{md(now.through)}</span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
              <span className="text-[26px] leading-tight font-bold">{now.days}일</span>
              {now.prevDays !== null && (
                <span className="text-[13px] text-white/80">지난겨울 같은 기간 {now.prevDays}일</span>
              )}
              {now.severe > 0 && <span className="text-[12px] text-[#9cc8ff]">그중 −15도 이하 {now.severe}일</span>}
              {now.missing > 0 && <span className="text-[11px] text-white/50">기록 빠진 날 {now.missing}일</span>}
            </div>
            <span className="text-[11px] text-white/50">매일 새벽 전날까지 기록으로 갱신</span>
          </div>
        )}
        {!err && (
          <div className="grid grid-cols-3 gap-2" aria-busy={!counts}>
            {(counts ?? [0, 1, 2].map(() => null)).map((c, i) => (
              <div key={i} className="flex flex-col">
                <span className="text-xs text-white/60">{c ? winterLabel(c.label) : "…"}</span>
                <span className="text-[26px] leading-tight font-bold">{c ? `${c.days}일` : "—"}</span>
                {c && counts!.some((x) => x.severe > 0) && (
                  <span className="text-[12px] text-[#9cc8ff]">그중 −15도 이하 {c.severe}일</span>
                )}
                {c && c.missing > 0 && <span className="text-[11px] text-white/50">기록 빠진 날 {c.missing}일</span>}
              </div>
            ))}
          </div>
        )}
        <p className="text-xs leading-relaxed text-white/60">
          {counts?.some((x) => x.severe > 0) && (
            <>−15도 이하는 인증 조건(−7도)보다 훨씬 추운 날이라, 주행거리가 인증값보다 더 줄 수 있어요.<br /></>
          )}
          기온 기준: 기상청 {w?.name ?? (useAlt ? region.altName : region.stnName)} 관측소 · {dist}km 거리
          {w ? ` · 해발 ${Math.round(w.ht)}m` : ""} · 겨울 = 12월~2월
          {region.alt && (
            <>
              {" · "}
              <button type="button" onClick={() => setUseAlt(!useAlt)} className="text-white underline underline-offset-2">
                {useAlt ? `${region.stnName} 관측소로 돌아가기` : `${region.altName} 관측소(${region.altKm}km)로 보기`}
              </button>
            </>
          )}
        </p>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {WINDOWS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === win.id}
              onClick={() => setWin(x)}
              className={`h-8 shrink-0 rounded-full px-3 text-xs ${x.id === win.id ? "bg-white text-ink" : "bg-white/10 text-white/80 hover:bg-white/20"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid gap-3 ${picks.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {picks.map((p) => (
          <CarCard key={p.key} car={cars.find((c) => c.key === p.key)!} trim={p.trim} quotes={quotes[p.key] ?? []} page={pages[p.key]} km={km} road={road} />
        ))}
      </div>

      <ChargerMap code={region.code} place={regionLabel(region)} lat={region.lat} lng={region.lng} />

      <Factors road={road} />
    </section>
  );
}

function Factors({ road }: { road: Road }) {
  // [제목, 한 줄 요약, 펼치면 보이는 설명]
  const items: [string, string, string][] = [
    ["난방", "히트펌프가 있으면 덜 줄어요", "겨울에 줄어드는 거리의 큰 몫이 실내 난방이에요. 지금 파는 기아 EV3·EV6·니로 EV, 현대 코나 일렉트릭은 가격표에 히트펌프가 기본품목으로 적혀 있어요(12/24 확인). 다른 차, 이전 버전·중고차는 가격표나 매장에서 꼭 확인하세요."],
    ["시내 출퇴근", "추운 날엔 고속도로보다 더 줄어요", "인증 시험에서 −7°C일 땐 214개 트림 중 211개가 고속도로보다 도심에서 덜 갔어요. 상온에선 반대로 도심에서 더 갔어요. 도심은 같은 거리를 더 오래 달려 난방을 오래 켜기 때문으로 추정돼요."],
    ["바깥 주차", "아침 첫 몇 km 효율이 나빠요", "밤새 밖에 세워 두면 배터리가 차가워져요. 실내·지하 주차가 유리해요."],
    ["짧게 자주", "겨울에 가장 불리한 패턴이에요", "매번 차가운 상태로 출발하고 실내를 새로 데워야 해요."],
    ["급속충전", "추우면 충전이 느려져요", "배터리가 차가우면 충전 속도가 떨어져요. 충전 전 배터리 예열(프리컨디셔닝)이 되는 차인지 확인하세요."],
    ["휠·짐", "큰 휠, 무거운 짐은 거리를 줄여요", "휠 크기는 트림을 고르면 인증값에 반영돼요. 짐·오르막은 공식 수치가 없어요."],
  ];
  return (
    <section aria-labelledby="factors-title" className="flex flex-col gap-2 rounded-3xl bg-card p-5 sm:p-6">
      <h3 id="factors-title" className="text-[17px] font-bold">겨울에 주행거리를 더 줄이는 것</h3>
      <p className="text-xs text-faint">눌러서 자세히 보기</p>
      <ul className="flex flex-col">
        {items.map(([t, short, long]) => (
          <li key={t} className="border-b border-line last:border-0">
            <details className="group">
              <summary className={`flex min-h-11 cursor-pointer list-none items-center gap-3 py-2 text-[14px] [&::-webkit-details-marker]:hidden ${t === "시내 출퇴근" && road === "city" ? "text-cold" : ""}`}>
                <strong className="w-20 shrink-0 font-medium">{t}</strong>
                <span className="flex-1 text-sub">{short}</span>
                <span aria-hidden className="text-[15px] text-faint transition-transform group-open:rotate-180">▾</span>
              </summary>
              <p className="pb-3 sm:pl-23 text-[13px] leading-relaxed text-sub">{long}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Car } from "@/lib/cars";
import type { Region } from "@/lib/regions";
import type { AskLite, GenPage, Quote } from "@/lib/quotes";
import AskInResult from "./AskInResult";
import TripCheck from "./TripCheck";
import CarCard from "./CarCard";
import { ROAD_LABEL, chargeEvery, chargePlan, dayRange, winterLows } from "@/lib/charge";
import { kmRange } from "@/lib/format";
import { dongOf } from "@/lib/place";
import ChargerMap from "./ChargerMap";
import { ROADS, type Road } from "./KmQuestion";
import { coldDays, DEFAULT_HOURS, loadArea, loadNow, loadStation, nowVsLast, recentDays, type AreaStation, type NowWeather, type Src, type StationWeather } from "@/lib/weather";
import { regionLabel, winterLabel } from "@/lib/place";
import { KMA_ASOS, KMA_AWS } from "@/lib/source";
import { getSaved, getSavedServer, setSaved, subscribeSaved, todayKST, type Saved } from "@/lib/saved";
import { encode } from "@/lib/share";
import type { Pick } from "./Comparator";

const WINDOWS: { id: string; label: string; short: string; hours: number[] }[] = [
  { id: "commute", label: "출퇴근 (7–9시, 18–20시)", short: "출퇴근 시간", hours: DEFAULT_HOURS },
  { id: "day", label: "낮 (10–17시)", short: "낮", hours: [10, 11, 12, 13, 14, 15, 16, 17] },
  { id: "night", label: "밤·새벽 (21–6시)", short: "밤·새벽", hours: [21, 22, 23, 0, 1, 2, 3, 4, 5, 6] },
  { id: "all", label: "하루 종일", short: "하루", hours: Array.from({ length: 24 }, (_, h) => h) },
];

type Props = {
  cars: Car[]; picks: Pick[]; region: Region; km: number; road: Road; onRoad: (r: Road) => void;
  quotes: Record<string, Quote[]>; pages: Record<string, GenPage>; asks: AskLite[]; askWeeks: readonly [string, string];
  local: { code: string; stn: number; pt?: { lat: number; lng: number; label: string } } | null; onLocal: (v: { code: string; stn: number } | null) => void;
};

export default function Results({ cars, picks, region, km, road, onRoad, quotes, pages, asks, askWeeks, local, onLocal }: Props) {
  const [useAlt, setUseAlt] = useState(false);
  const [win, setWin] = useState(WINDOWS[0]);
  // 동네 관측소(AWS): 시군구 안 목록과 고른 관측소. 지역이 바뀌면 code가 달라져 자동으로 무시됨
  const [area, setArea] = useState<{ code: string; list: AreaStation[] } | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const areaList = area?.code === region.code ? area.list : [];
  const mine = local?.code === region.code ? areaList.find((x) => x.stn === local.stn) ?? null : null;
  const src: Src = mine ? "aws" : "asos";
  const stn = mine ? mine.stn : useAlt && region.alt ? region.alt : region.stn;
  const key = `${src}:${stn}`;

  const [got, setGot] = useState<{ key: string; w?: StationWeather; err?: string } | null>(null);
  const [tries, setTries] = useState(0);
  const [nowGot, setNowGot] = useState<{ key: string; n: NowWeather | null } | null>(null);
  useEffect(() => {
    let alive = true;
    loadStation(stn, src).then(
      (w) => alive && setGot({ key, w }),
      (e: Error) => alive && setGot({ key, err: e.message }),
    );
    loadNow(stn, src).then((n) => alive && setNowGot({ key, n }));
    return () => { alive = false; };
  }, [stn, src, key, tries]);
  useEffect(() => {
    let alive = true;
    loadArea(region.code).then((list) => alive && setArea({ code: region.code, list }));
    return () => { alive = false; };
  }, [region.code]);
  const cur = got?.key === key ? got : null; // 관측소를 바꾸면 새 자료가 올 때까지 비움
  const w = cur?.w ?? null, err = cur?.err ?? null;
  // 8초 넘게 안 오면 '느려요' 안내 + 다시 불러오기
  const [slowKey, setSlowKey] = useState<string | null>(null);
  const waiting = !cur;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setSlowKey(`${key}#${tries}`), 8000);
    return () => clearTimeout(t);
  }, [waiting, key, tries]);
  const slow = waiting && slowKey === `${key}#${tries}`;

  const counts = w ? coldDays(w, win.hours) : null;
  const nowData = nowGot?.key === key ? nowGot.n : null;
  const now = w && nowData ? nowVsLast(nowData, w, win.hours) : null;
  const recent = nowData ? recentDays(nowData, win.hours) : [];
  const last = recent.at(-1);
  const dist = useAlt ? region.altKm : region.km;

  const list = areaList;
  const lastKey = list[0] ? Object.keys(list[0].days).sort().at(-1)! : null;
  const ranged = lastKey ? list.filter((x) => x.full[lastKey]).map((x) => x.days[lastKey]) : [];
  const spread = ranged.length > 1 ? [Math.min(...ranged), Math.max(...ranged)] : null;

  const rememberQs = encode(picks, cars, region, km, road, local?.code === region.code ? local.stn : null);
  const rememberExtra: SavedExtra = { stn, src, ...(nowData ? { seen: nowData.through } : {}) };
  const rememberLabel = `${picks.map((p) => cars.find((c) => c.key === p.key)!.name).join(", ")} · ${regionLabel(region)}${mine ? ` ${dongOf(mine.addr)}` : ""} · 하루 ${km}km`;

  return (
    <section id="result" aria-labelledby="result-title" className="rise flex flex-col gap-3">
      <h2 id="result-title" className="sr-only">결과</h2>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg bg-card p-0.5 text-[13px]" role="radiogroup" aria-label="주로 달리는 길">
          {ROADS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={road === x.id}
              onClick={() => onRoad(x.id)}
              className={`h-10 rounded-md px-3 font-medium ${road === x.id ? "bg-ink text-white" : "text-sub"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RememberQuick qs={rememberQs} label={rememberLabel} extra={rememberExtra} />
          <ShareButton />
        </div>
      </div>

      <div className="flex flex-col gap-3 bg-ink p-5 text-white sm:p-6">
        <section aria-labelledby="cycle-title">
          <h3 id="cycle-title" className="text-[15px] font-bold">영하 7도인 날, 하루 {km}km면</h3>
          <ul className="mt-1 divide-y divide-white/10">
            {picks.map((p) => {
              const car = cars.find((c) => c.key === p.key)!;
              const lows = winterLows(car, p.trim, road);
              const c = chargeEvery(lows, km);
              return (
                <li key={p.key} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block text-[16px] font-medium">{car.name}</span>
                    <span className="block text-[12px] text-white/60">{p.trim ?? "전체 트림"} · 겨울 {kmRange(lows)}</span>
                    {picks.length > 1 && <span className="mt-0.5 block text-[13px] text-white/85">→ {chargePlan(c.lo).title}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    {c.lo < 1 ? (
                      <span className="text-[15px] font-bold text-[#b8dbf3]">하루를 다 못 달릴 수 있어요</span>
                    ) : (
                      <>
                        <span className="text-[30px] leading-none font-bold text-[#b8dbf3] tabular-nums">{dayRange(c)}</span>
                        <span className="ml-1 text-[14px] text-white/80">일에 한 번 충전</span>
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-[12px] text-white/60">겨울 = 영하 7도 인증({ROAD_LABEL[road]}) · 인증 × 80%(20% 남기는 가정) ÷ 하루 거리 · 실제로는 운전·난방에 따라 달라요<span className="block">충전 주기는 영하 7도 인증으로 계산하고, 아래 동네 기온 기록은 그런 추위가 얼마나 자주 오는지 알려 줘요.</span></p>
          {(() => {
            // 가장 짧게 가는 차·트림 기준(여러 대면 가장 불리한 차로 할 일을 정함)
            const rows = picks.map((p) => { const car = cars.find((c) => c.key === p.key)!; return { name: car.name, lo: chargeEvery(winterLows(car, p.trim, road), km).lo }; });
            const worst = rows.reduce((a, b) => (b.lo < a.lo ? b : a));
            const plan = chargePlan(worst.lo);
            const place = local?.pt?.label ?? (mine ? dongOf(mine.addr) : regionLabel(region));
            return (
              <div aria-labelledby="plan-title" role="group" className="mt-3 rounded-md bg-white p-4 text-ink">
                <p className="text-[12px] font-medium text-sub">그래서 할 일{picks.length > 1 ? ` · 가장 짧게 가는 ${worst.name} 기준` : ""}</p>
                <p id="plan-title" className="mt-0.5 text-[18px] leading-snug font-bold">{plan.title}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-sub">{plan.todo}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href="#charger-title" className="inline-flex h-11 items-center rounded-md bg-ink px-4 text-[14px] font-semibold text-white">
                    {place} 근처 충전소 보기 ↓
                  </a>
                  <a href="#trip-title" className="inline-flex h-11 items-center rounded-md bg-bg px-4 text-[14px] font-medium text-ink hover:bg-line">
                    갈 곳까지 배터리 몇 %? ↓
                  </a>
                  <a href="#subsidy-title" className="inline-flex h-11 items-center rounded-md bg-bg px-4 text-[14px] font-medium text-ink hover:bg-line">
                    보조금 보기 ↓
                  </a>
                </div>
                <p className="mt-2 text-[11px] text-faint">기준: 추운 날 7일 이상에 한 번 · 3~6일 · 2일 이하(가장 짧은 트림 기준)</p>
              </div>
            );
          })()}
        </section>
        <div className="mt-1 border-t border-white/15 pt-4" />
        <h3 className="text-[15px] font-bold">우리 동네 기온 기록</h3>
        <p className="-mt-2 text-[13px] text-white/70">
          {regionLabel(region)}{mine ? ` ${dongOf(mine.addr)}` : ""}, <strong className="text-white">영하 7도 이하</strong>였던 날은 며칠이었을까요?
        </p>
        <div role="group" aria-label="어느 시간대 기온으로 볼까요" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
          {WINDOWS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === win.id}
              onClick={() => setWin(x)}
              className={`h-10 shrink-0 rounded-full px-3 text-xs ${x.id === win.id ? "bg-white text-ink" : "bg-white/10 text-white/80 hover:bg-white/20"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        {waiting && (
          <div role="status" className="flex flex-wrap items-center gap-2 text-[13px] text-white/75">
            <p>{slow ? "기상청 기록을 받는 데 평소보다 오래 걸리고 있어요." : "기상청 관측 기록을 불러오는 중…"}</p>
            {slow && (
              <button type="button" onClick={() => { setGot(null); setTries((t) => t + 1); }} className="h-10 rounded-lg bg-white px-3 font-medium text-ink">
                다시 불러오기
              </button>
            )}
          </div>
        )}
        {err && (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <p>{err}</p>
            <button type="button" onClick={() => { setGot(null); setTries((t) => t + 1); }} className="h-10 rounded-lg bg-white px-3 font-medium text-ink">
              다시 불러오기
            </button>
          </div>
        )}
        {now && last && last.min !== null && (
          <div className="flex flex-col gap-2.5">
            <p className="text-[15px] leading-snug">
              {dayName(last.date)} {win.short} 최저{" "}
              <strong className={`text-[22px] ${last.cold ? "text-[#b8dbf3]" : "text-white"}`}>{fmtC(last.min)}</strong>
              <span className="block text-[13px] text-white/75">
                {last.cold ? "영하 7도 이하였어요. 그런 날엔 위 충전 주기대로 생각하세요." : "영하 7도보다 따뜻했어요."}
              </span>
            </p>
            <ol className="flex max-w-md items-end justify-between gap-1" aria-label={`최근 ${recent.length}일 ${win.label} 최저 기온`}>
              {recent.map((d) => (
                <li key={d.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <span className={`text-[11px] tabular-nums ${d.cold ? "text-[#b8dbf3]" : "text-white/70"}`}>{d.min === null ? "–" : fmtC(d.min, true)}</span>
                  <span aria-hidden className={`size-2.5 rounded-full ${d.cold ? "bg-[#7fb6dc]" : "border border-white/35"}`} />
                  <span className="text-[11px] text-white/50">{wd(d.date)}</span>
                  <span className="sr-only">{d.cold ? "영하 7도 이하" : ""}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {now && (
          <div className="rounded-md bg-white/10 px-4 py-3">
            <span className="text-xs text-white/70">올겨울 지금까지 · 12/1–{md(now.through)}</span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
              <span className="text-[26px] leading-tight font-bold">{now.days}일</span>
              {now.prevDays !== null && (
                <span className="text-[13px] text-white/80">지난겨울 같은 기간 {now.prevDays}일</span>
              )}
              {now.severe > 0 && <span className="text-[12px] text-[#b8dbf3]">그중 −15도 이하 {now.severe}일</span>}
              {now.missing > 0 && <span className="text-[11px] text-white/50">기록 빠진 날 {now.missing}일</span>}
            </div>
            <span className="text-[11px] text-white/50">매일 새벽 전날까지 기록으로 갱신</span>
          </div>
        )}
        {!err && (
          <ul className="flex flex-col gap-2" aria-busy={!counts} aria-label="지난 세 겨울">
            {(counts ?? [0, 1, 2].map(() => null)).map((c, i) => {
              return (
                <li key={i} className="grid grid-cols-[76px_1fr_auto] items-center gap-x-3">
                  <span className="text-[13px] text-white/70">{c ? winterLabel(c.label) : "…"}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    {c && <span className="block h-full rounded-full bg-[#7fb6dc]" style={{ width: `${Math.max(2, (c.days / c.total) * 100)}%` }} />}
                  </span>
                  <span className="min-w-12 text-right text-[20px] leading-tight font-bold tabular-nums">{c ? `${c.days}일` : "—"}</span>
                  {c && (c.severe > 0 || c.missing > 0) && (
                    <span className="col-start-2 col-end-4 -mt-0.5 text-[12px] text-white/55">
                      {counts!.some((x) => x.severe > 0) && <span className="text-[#b8dbf3]">그중 −15도 이하 {c.severe}일</span>}
                      {c.severe > 0 && c.missing > 0 && " · "}
                      {c.missing > 0 && `기록 빠진 날 ${c.missing}일`}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!err && (
          <p className="-mt-1 text-[11px] text-white/50">막대 = 겨울(12월~2월) 전체 날 중 그런 날의 비율</p>
        )}
        <p className="text-xs leading-relaxed text-white/60">
          {counts?.some((x) => x.severe > 0) && (
            <span className="block">−15도 이하는 인증 조건(−7도)보다 훨씬 추운 날이라, 주행거리가 인증값보다 더 줄 수 있어요.</span>
          )}
          {mine ? (
            <>기온 기준: 기상청 동네 관측소(AWS) {mine.name} · {mine.addr}{` · 해발 ${Math.round(mine.ht)}m`} · 겨울 = 12월~2월</>
          ) : (
            <>
              기온 기준: 기상청 {w?.name ?? (useAlt ? region.altName : region.stnName)} 관측소 · {dist}km 거리
              {w ? ` · 해발 ${Math.round(w.ht)}m` : ""} · 겨울 = 12월~2월
              {region.alt && list.length === 0 && (
                <>
                  {" · "}
                  <button type="button" onClick={() => setUseAlt(!useAlt)} className="text-white underline underline-offset-2">
                    {useAlt ? `${region.stnName} 관측소로 돌아가기` : `${region.altName} 관측소(${region.altKm}km)로 보기`}
                  </button>
                </>
              )}
            </>
          )}
          {" "}<span className="block">{mine ? KMA_AWS : KMA_ASOS}</span>
        </p>
        {list.length > 0 && (
          <div className="rounded-md bg-white/10">
            <button
              type="button"
              aria-expanded={listOpen}
              onClick={() => setListOpen(!listOpen)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <span className="text-[13px]">
                <strong className="text-white">{regionLabel(region)} 안 동네 관측소 {list.length}곳</strong>
                {spread && spread[0] !== spread[1] && (
                  <span className="text-white/70"> · {winterLabel(lastKey!)} 출퇴근 시간 기준 {spread[0]}~{spread[1]}일로 차이 나요(기록이 온전한 곳끼리)</span>
                )}
                <span className="block text-[12px] text-white/60">사는 곳과 가까운 관측소를 고르면 그 기록으로, 위에서 고른 시간대로 다시 세요</span>
              </span>
              <span aria-hidden className={`text-white/60 transition-transform ${listOpen ? "rotate-180" : ""}`}>▾</span>
            </button>
            {listOpen && (
              <ul className="border-t border-white/10 pb-1">
                <li>
                  <button
                    type="button"
                    onClick={() => onLocal(null)}
                    aria-pressed={!mine}
                    className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] ${!mine ? "bg-white/10" : "hover:bg-white/5"}`}
                  >
                    <span className="flex-1">
                      {useAlt && region.alt ? region.altName : region.stnName} <span className="text-white/50">· 시군구 대표(기본)</span>
                    </span>
                    {!mine && <span className="text-[12px] text-[#b8dbf3]">보는 중</span>}
                  </button>
                </li>
                {list.map((x) => {
                  const on = mine?.stn === x.stn;
                  return (
                    <li key={x.stn}>
                      <button
                        type="button"
                        onClick={() => onLocal({ code: region.code, stn: x.stn })}
                        aria-pressed={on}
                        className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] ${on ? "bg-white/10" : "hover:bg-white/5"}`}
                      >
                        <span className="min-w-0 flex-1">
                          {x.name}
                          <span className="block truncate text-[11px] text-white/50">{x.addr} · 해발 {Math.round(x.ht)}m</span>
                        </span>
                        <span className="shrink-0 text-right text-[12px]">
                          {on ? (
                            <span className="text-[#b8dbf3]">보는 중</span>
                          ) : lastKey && x.full[lastKey] ? (
                            <span className="text-white/80">{winterLabel(lastKey)} {x.days[lastKey]}일</span>
                          ) : (
                            <span className="text-white/40">기록 일부 빠짐</span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
                <li className="px-4 pt-1.5 pb-2 text-[11px] text-white/50">
                  날 수는 출퇴근 시간 기준(기록이 3일 넘게 빠진 겨울은 빼요) · {KMA_AWS}
                </li>
              </ul>
            )}
          </div>
        )}
      </div>

      <AskInResult
        asks={asks} askWeeks={askWeeks} cars={cars} pages={pages} picks={picks}
        region={region} km={km} road={road} stn={local?.code === region.code ? local.stn : null}
        cold={counts?.length ? { days: counts.at(-1)!.days, winter: "지난겨울", place: local?.pt?.label ?? (mine ? dongOf(mine.addr) : regionLabel(region)), when: win.short } : null}
      />

      <div className={`grid gap-3 ${picks.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {picks.map((p) => (
          <CarCard key={p.key} car={cars.find((c) => c.key === p.key)!} trim={p.trim} quotes={quotes[p.key] ?? []} page={pages[p.key]} road={road} />
        ))}
      </div>

      <TripCheck
        cars={cars}
        picks={picks}
        from={local?.pt ? { label: local.pt.label, lat: local.pt.lat, lng: local.pt.lng } : mine ? { label: `${regionLabel(region)} ${dongOf(mine.addr)}`, lat: mine.lat, lng: mine.lng } : { label: regionLabel(region), lat: region.lat, lng: region.lng }}
      />

      <ChargerMap code={region.code} place={regionLabel(region)} lat={region.lat} lng={region.lng} focus={mine ? (local?.pt ?? { lat: mine.lat, lng: mine.lng, label: `${mine.name} 관측소` }) : null} />

      <Subsidy region={region} names={picks.map((p) => cars.find((c) => c.key === p.key)!.name)} />

      <Factors road={road} />

      <RememberCard qs={rememberQs} label={rememberLabel} extra={rememberExtra} />

      <section aria-labelledby="share-title" className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-5 pb-2">
        <div>
          <h3 id="share-title" className="text-[17px] font-bold">이 결과 그대로 보내기</h3>
          <p className="mt-1 text-[13px] text-sub">차·동네·하루 거리가 링크에 담겨요(위치 좌표는 안 담겨요)</p>
        </div>
        <ShareButton strong />
      </section>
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
    <section aria-labelledby="factors-title" className="flex flex-col gap-2 border-t-2 border-ink pt-5 pb-2">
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

const noSub = () => () => {};
const canShareNow = () => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

/** 지금 주소(결과가 담긴 공유 링크) 복사. 복사가 막히면 링크를 보여 줌.
 *  휴대폰 공유 창(최근 대화 상대가 보임)은 '다른 앱으로 보내기'를 따로 눌렀을 때만 연다 */
/** 이 기기에 조건 기억하기(누를 때만 저장, 좌표 없음) → 다음에 첫 화면 맨 위에서 바로 다시 열림 */
type SavedExtra = { stn?: Saved["stn"]; src?: Saved["src"]; seen?: Saved["seen"] };

function RememberCard({ qs, label, extra }: { qs: string; label: string; extra: SavedExtra }) {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer);
  const isThis = !!saved && saved.qs === qs;
  return (
    <section aria-labelledby="remember-title" className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-5 pb-2">
      <div className="min-w-0">
        <h3 id="remember-title" className="text-[17px] font-bold">이 조건 기억해 두기</h3>
        <p className="mt-1 text-[13px] text-sub">
          {isThis
            ? "기억했어요. 다음에 첫 화면을 열면 맨 위에 바로 나와요."
            : "기온 기록은 매일 새벽 갱신돼요. 기억해 두면 다음에 첫 화면에서 바로 다시 볼 수 있어요(이 기기에만 저장)."}
        </p>
      </div>
      <button
        type="button"
        aria-pressed={isThis}
        onClick={() => setSaved(isThis ? null : { qs, label, at: todayKST(), ...extra })}
        className={`h-11 shrink-0 rounded-md px-4 text-[14px] font-semibold ${isThis ? "bg-bg text-sub" : "bg-ink text-white"}`}
      >
        {isThis ? "기억 지우기" : "기억하기"}
      </button>
    </section>
  );
}

/** 결과 맨 위, '결과 링크 복사' 옆의 짧은 기억하기(아래 RememberCard와 같은 저장) */
function RememberQuick({ qs, label, extra }: { qs: string; label: string; extra: SavedExtra }) {
  const saved = useSyncExternalStore(subscribeSaved, getSaved, getSavedServer);
  const isThis = !!saved && saved.qs === qs;
  return (
    <button
      type="button"
      aria-pressed={isThis}
      onClick={() => setSaved(isThis ? null : { qs, label, at: todayKST(), ...extra })}
      className={`h-10 rounded-lg px-3 text-[13px] font-medium ${isThis ? "bg-ink text-white" : "bg-card text-brand"}`}
    >
      {isThis ? "기억했어요 ✓" : "조건 기억하기"}
    </button>
  );
}

function ShareButton({ strong = false }: { strong?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | string>("idle");
  const canShare = useSyncExternalStore(noSub, canShareNow, () => false);
  const copy = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setState("done");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState(url);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: document.title, url: window.location.href });
    } catch {
      /* 취소 */
    }
  };
  if (state !== "idle" && state !== "done")
    return <input readOnly value={state} onFocus={(e) => e.target.select()} aria-label="결과 링크" className="h-10 min-w-0 flex-1 rounded-lg bg-card px-3 text-[12px]" />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copy} className={strong ? "h-11 rounded-md bg-brand px-4 text-[14px] font-semibold text-white" : "h-10 rounded-lg bg-card px-3 text-[13px] font-medium text-brand"}>
        {state === "done" ? "링크를 복사했어요" : "결과 링크 복사"}
      </button>
      {strong && canShare && (
        <button type="button" onClick={share} className="h-11 rounded-md px-3 text-[14px] font-medium text-brand">
          다른 앱으로 보내기
        </button>
      )}
    </div>
  );
}

const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const wd = (iso: string) => WD[new Date(`${iso}T00:00:00Z`).getUTCDay()];
/** 짧게는 소수점 버림(−6.6 → −6): 영하 7도 이하 점 색과 숫자가 어긋나지 않게 */
const fmtC = (n: number, short = false) => {
  const v = short ? Math.trunc(n) : Math.round(n * 10) / 10;
  return `${v < 0 ? "−" : ""}${short ? Math.abs(v) : Math.abs(v).toFixed(1)}도`;
};
/** 어제면 '어제', 아니면 '12/23(화)' (한국 시간 기준) */
function dayName(iso: string) {
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const y = new Date(new Date(`${today}T00:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
  return iso === y ? `어제(${md(iso)})` : `${md(iso)}(${wd(iso)})`;
}

/** 결과 다음 할 일: 보조금 계산기(무공해차 통합누리집). 주소로 차·지역을 넘길 수 없어 무엇을 고를지 적어 둔다 */
function Subsidy({ region, names }: { region: Region; names: string[] }) {
  const place = region.sido === region.name ? region.sido : `${region.sido} › ${region.name}`;
  return (
    <section aria-labelledby="subsidy-title" className="flex flex-col gap-2 border-t-2 border-ink pt-5 pb-2">
      <h3 id="subsidy-title" className="scroll-mt-4 text-[17px] font-bold">보조금은 지역마다 달라요</h3>
      <p className="text-[14px] leading-relaxed text-sub">
        무공해차 통합누리집 보조금 계산기에서 <strong className="text-ink">{place}</strong>와 차종({names.join(", ")})을 고르면 예상 보조금이 나와요. 지자체 예산이 떨어지면 마감될 수 있어요.
      </p>
      <a
        href="https://ev.or.kr/nportal/buySupprt/initSubsiCalcAction.do"
        target="_blank"
        rel="noopener"
        className="flex min-h-11 items-center self-start rounded-md bg-brand-soft px-4 text-[14px] font-medium text-brand hover:bg-[#d5e5f0]"
      >
        보조금 계산기 열기 ↗
      </a>
    </section>
  );
}

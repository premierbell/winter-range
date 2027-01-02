"use client";

import { useEffect, useState } from "react";
import type { Car } from "@/lib/cars";
import { bestTrim } from "@/lib/charge";
import { makeup, tripUse, type Seg } from "@/lib/trip";

type Pick = { key: string; trim: string | null };
type Place = { name: string; addr: string; kind?: string; lat: number; lng: number };
type Spot = { label: string; lat: number; lng: number };
type Trip = { km: number; min: number; depart: string | null; forecast: string | null; segs: Seg[] };
const COLD = -7;
const deg = (t: number) => `${t < 0 ? "−" : ""}${Math.abs(Math.round(t))}°`;

/** 출발 시각 고르기(한국 시각). 지나간 시각은 빼고, '지금'은 실시간 길찾기 */
function departures(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600e3); // UTC 필드로 한국 시각을 읽음
  const stamp = (dayOff: number, h: number) => {
    const d = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + dayOff, h));
    const p = (n: number) => String(n).padStart(2, "0");
    return { t: `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(h)}00`, ms: d.getTime() };
  };
  const list: { id: string; label: string; t: string | null }[] = [{ id: "now", label: "지금", t: null }];
  const tonight = stamp(0, 18);
  if (tonight.ms - kst.getTime() > 30 * 60e3) list.push({ id: "tonight", label: "오늘 저녁 6시", t: tonight.t });
  list.push({ id: "am", label: "내일 아침 7시", t: stamp(1, 7).t });
  list.push({ id: "pm", label: "내일 저녁 6시", t: stamp(1, 18).t });
  list.push({ id: "pick", label: "시각 직접 고르기", t: null });
  // 직접 고르기: 다음 정시부터 내일 23시까지(버튼의 '내일 저녁 6시'와 같은 '오늘·내일' 범위, 서버도 같은 제한)
  const today = kst.getUTCDate();
  const left = 24 * 2 - kst.getUTCHours() - 1; // 다음 정시 ~ 내일 23시
  const hours = Array.from({ length: left }, (_, i) => {
    const d = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate(), kst.getUTCHours() + 1 + i));
    const p = (n: number) => String(n).padStart(2, "0");
    return { t: `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}00`, label: `${d.getUTCDate() === today ? "오늘" : "내일"} ${d.getUTCHours()}시` };
  });
  return { list, hours };
}
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}시간 ${Math.round(min % 60)}분` : `${Math.round(min)}분`);
const pct = (x: number) => Math.round(x * 100);

export type TripPreset = { origin: Spot; dest: Spot; dep: string };

/** standalone = /trip 페이지(출발지를 비워 두고 시작, 페이지 h1 아래 h2). 결과 화면에서는 사는 곳이 출발지.
 *  preset = /trip의 '이 예시 그대로 계산해 보기'(출발지·도착지·출발 시각을 채운 채로 바로 계산) */
export default function TripCheck({ cars, picks, from, standalone, preset }: { cars: Car[]; picks: Pick[]; from?: Spot; standalone?: boolean; preset?: TripPreset }) {
  const [origin, setOrigin] = useState<Spot | null>(preset?.origin ?? from ?? null);
  const [dest, setDest] = useState<Spot | null>(preset?.dest ?? null);
  const [editing, setEditing] = useState<"o" | "d" | null>(preset ? null : from ? "d" : "o");
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Place[] | null>(null);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  // 출발 시각 목록은 지금 시각에 따라 달라서 브라우저에서 만든다(미리 만든 HTML에는 '지금'만)
  const [deps, setDeps] = useState<ReturnType<typeof departures>>(() => ({ list: [{ id: "now", label: "지금", t: null }], hours: [] }));
  const [choice, setChoice] = useState(deps.list[0]);
  useEffect(() => {
    const t = setTimeout(() => {
      const d = departures();
      setDeps(d);
      if (preset) setChoice(d.list.find((x) => x.id === preset.dep) ?? d.list[0]);
    }, 0);
    return () => clearTimeout(t);
  }, [preset]);
  const [pickT, setPickT] = useState<string | null>(null);
  const picked = deps.hours.find((h) => h.t === pickT) ?? deps.hours[0];
  const dep = choice.id === "pick" && picked ? { id: "pick", label: picked.label, t: picked.t } : choice;
  const depT = dep.t; // 효과(길찾기)는 문자열 시각에만 걸어, 렌더마다 새로 생기는 dep 객체로 다시 부르지 않게
  const [trip, setTrip] = useState<{ key: string; data?: Trip; err?: string } | null>(null);
  const [tries, setTries] = useState(0);
  const [slow, setSlow] = useState<string | null>(null);
  const [geo, setGeo] = useState<"idle" | "busy" | "denied" | "fail">("idle");

  // 지역을 바꾸면 출발지도 그 지역으로
  const fk = from ? `${from.lat},${from.lng}` : "";
  const [fromKey, setFromKey] = useState(fk);
  if (fromKey !== fk) { setFromKey(fk); if (from) setOrigin(from); }

  // 출발 시각 목록(브라우저에서 만듦)이 준비된 뒤에만 길을 찾음: 예시로 들어오면 '지금'으로 한 번 헛부르지 않게
  const key = origin && dest && deps.hours.length ? `${origin.lng},${origin.lat}|${dest.lng},${dest.lat}|${dep.t ?? "now"}|${tries}` : null;
  useEffect(() => {
    if (!key || !origin || !dest) return;
    let alive = true;
    const qs = new URLSearchParams({ o: `${origin.lng},${origin.lat}`, d: `${dest.lng},${dest.lat}` });
    if (depT) qs.set("t", depT);
    fetch(`/api/trip?${qs}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: "길찾기 응답을 읽지 못했어요." }));
        if (!alive) return;
        setTrip(r.ok ? { key, data: j as Trip } : { key, err: (j as { error?: string }).error ?? "길을 찾지 못했어요." });
      })
      .catch(() => alive && setTrip({ key, err: "인터넷 연결이 끊겨 길을 찾지 못했어요." }));
    const t = setTimeout(() => alive && setSlow(key), 6000);
    return () => { alive = false; clearTimeout(t); };
  }, [key, origin, dest, depT]);
  const cur = trip?.key === key ? trip : null;
  const loading = !!key && !cur;

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setSearchErr(null);
    setFound(null);
    try {
      const r = await fetch(`/api/place?q=${encodeURIComponent(q.trim())}`);
      const j = (await r.json()) as { places?: Place[]; error?: string };
      if (!r.ok || !j.places) setSearchErr(j.error ?? "장소 검색이 안 돼요. 잠시 뒤 다시 찾아 주세요.");
      else setFound(j.places);
    } catch {
      setSearchErr("인터넷 연결이 끊겨 장소를 찾지 못했어요.");
    }
  }
  function choose(p: Place) {
    const s = { label: p.name, lat: p.lat, lng: p.lng };
    // 출발지를 고르면 비어 있는 도착지로, 도착지를 고르면 비어 있는 출발지로 바로 넘어감
    if (editing === "o") { setOrigin(s); setEditing(dest ? null : "d"); } else { setDest(s); setEditing(origin ? null : "o"); }
    setQ("");
    setFound(null);
  }

  // 현재 위치를 출발지로: 좌표는 화면 상태에만 두고 길찾기 요청에만 씀(주소·저장소에 안 남김)
  function locate() {
    if (!navigator.geolocation) return setGeo("fail");
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo("idle");
        setOrigin({ label: "현재 위치", lat: p.coords.latitude, lng: p.coords.longitude });
        setEditing(dest ? null : "d");
        setQ("");
        setFound(null);
      },
      (e) => setGeo(e.code === e.PERMISSION_DENIED ? "denied" : "fail"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  }

  const data = cur?.data;
  const mk = data ? makeup(data.segs) : null;

  return (
    <section aria-labelledby="trip-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
      <div className="flex flex-col gap-1">
        {standalone
          ? <h2 id="trip-title" className="text-[20px] font-bold">어디서 어디까지 가요?</h2>
          : <h3 id="trip-title" className="text-[17px] font-bold">이 길 다녀오면 배터리 몇 %? 출발 시각 예보 기온으로</h3>}
        {!standalone && <p className="text-[13px] text-sub">갈 곳과 출발 시각을 고르면, 길을 10km씩 나눠 지날 때의 기상청 예보 기온과 고속도로·도심 거리로 배터리 사용량을 계산해요.</p>}
      </div>

      <dl className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-y-2 border-ink text-[15px]">
        <dt className="py-2 text-[12px] text-sub">출발</dt>
        <dd className="truncate py-2 font-bold">{origin?.label ?? <span className="font-normal text-faint">아래에서 찾아 주세요</span>}</dd>
        <dd>{origin && <button type="button" onClick={() => { setEditing(editing === "o" ? null : "o"); setFound(null); }} className="h-10 px-2 text-[13px] text-brand underline underline-offset-2">바꾸기</button>}</dd>
        <dt className="border-t border-dashed border-faint/60 py-2 text-[12px] text-sub">도착</dt>
        <dd className="truncate border-t border-dashed border-faint/60 py-2 font-bold">{dest?.label ?? <span className="font-normal text-faint">아래에서 찾아 주세요</span>}</dd>
        <dd className="border-t border-dashed border-faint/60">{dest && <button type="button" onClick={() => { setEditing(editing === "d" ? null : "d"); setFound(null); }} className="h-10 px-2 text-[13px] text-brand underline underline-offset-2">바꾸기</button>}</dd>
      </dl>

      {editing && (
        <form onSubmit={search} className="flex flex-col gap-2">
          <label className="text-[13px] text-sub" htmlFor="trip-q">{editing === "o" ? "어디서 출발해요?" : "어디까지 가요?"} (장소 이름이나 도로명 주소)</label>
          <div className="flex gap-2">
            <input id="trip-q" value={q} onChange={(e) => { setQ(e.target.value); setFound(null); setSearchErr(null); }} placeholder={editing === "o" ? "예: 고려대학교 정문, 안암로 145" : "예: 강릉역, 경포해변"} className="h-11 min-w-0 flex-1 rounded-md border border-line bg-card px-3 text-[16px]" />
            <button type="submit" className="h-11 shrink-0 rounded-md bg-ink px-4 text-[15px] font-semibold text-white">찾기</button>
          </div>
          {editing === "o" && (
            <div className="flex flex-col gap-1">
              <button type="button" onClick={locate} disabled={geo === "busy"} className="flex h-11 items-center justify-center gap-1.5 rounded-md border border-line bg-card text-[15px] font-medium hover:bg-bg disabled:opacity-60">
                <span aria-hidden>◎</span>{geo === "busy" ? "위치 찾는 중…" : "현재 위치에서 출발"}
              </button>
              {geo === "denied" && <p role="alert" className="text-[13px] text-sub">위치 권한이 꺼져 있어요. 브라우저 설정에서 켜거나, 장소 이름으로 찾아 주세요.</p>}
              {geo === "fail" && <p role="alert" className="text-[13px] text-sub">현재 위치를 찾지 못했어요. 장소 이름으로 찾아 주세요.</p>}
              <p className="text-[12px] text-faint">현재 위치는 길을 찾는 데만 쓰고(카카오모빌리티 길찾기로 보냄) 저장하거나 주소에 남기지 않아요.</p>
            </div>
          )}
          <p className="text-[12px] text-faint">딱 그 자리가 안 나오면 &lsquo;고려대 정문&rsquo; 대신 &lsquo;고려대학교 정문&rsquo;처럼 전체 이름이나 도로명 주소로 찾아 보세요.</p>
          {searchErr && <p role="alert" className="text-[13px] text-sub">{searchErr}</p>}
          {found && found.length === 0 && <p role="status" className="text-[13px] text-sub">&lsquo;{q}&rsquo;로 찾은 곳이 없어요. 역이나 동네 이름으로 다시 찾아 주세요.</p>}
          {found && found.length > 0 && (
            <ul className="flex flex-col">
              {found.map((p, i) => (
                <li key={i} className="border-t border-line first:border-0">
                  <button type="button" onClick={() => choose(p)} className="flex min-h-12 w-full flex-col justify-center py-1.5 text-left hover:bg-bg">
                    <span className="text-[15px] font-medium">{p.name}{p.kind && <span className="text-[12px] font-normal text-sub"> · {p.kind}</span>}</span>
                    <span className="text-[12px] text-sub">{p.addr}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
      )}

      <div role="radiogroup" aria-label="출발 시각" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]">
        {deps.list.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === choice.id} onClick={() => setChoice(x)}
            className={`h-10 shrink-0 rounded-full px-3.5 text-[13px] ${x.id === choice.id ? "bg-ink text-white" : "bg-bg text-ink hover:bg-line"}`}>
            {x.label}
          </button>
        ))}
      </div>
      {choice.id === "pick" && picked && (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="trip-hour" className="text-[13px] text-sub">출발</label>
          <select id="trip-hour" value={picked.t} onChange={(e) => setPickT(e.target.value)}
            className="h-10 min-w-0 rounded-lg border border-line bg-card px-2 text-[15px]">
            {deps.hours.map((h) => <option key={h.t} value={h.t}>{h.label}</option>)}
          </select>
          <span className="text-[12px] text-faint">오늘·내일 중(기상청 단기예보가 닿는 범위)</span>
        </div>
      )}

      {loading && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-[13px] text-sub">
          <p>{slow === key ? "길찾기가 평소보다 오래 걸려요." : "길을 찾는 중…"}</p>
        </div>
      )}
      {cur?.err && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-[14px]">
          <p>{cur.err}</p>
          <button type="button" onClick={() => setTries((n) => n + 1)} className="h-10 rounded-lg bg-bg px-3 font-medium text-ink hover:bg-line">다시 찾기</button>
        </div>
      )}

      {data && mk && (() => {
        const temps = data.segs.filter((x) => x.temp != null);
        const fc = temps.length > 0;
        const cold = (x: Seg) => x.temp != null && x.temp <= COLD;
        const coldKm = data.segs.filter(cold).reduce((a, x) => a + x.km, 0);
        const coldest = fc ? temps.reduce((a, x) => (x.temp! < a.temp! ? x : a)) : null;
        const first = temps[0], last = temps.at(-1);
        // 영하 7도 이하 예보 구간이 가장 긴 도로 이름(길이순)
        const byRoad = new Map<string, number>();
        for (const x of data.segs) if (cold(x) && x.name) byRoad.set(x.name, (byRoad.get(x.name) ?? 0) + x.km);
        const coldRoads = [...byRoad].sort((a, b) => b[1] - a[1]).map(([n]) => n);
        const knownKm = temps.reduce((a, x) => a + x.km, 0);
        const missKm = data.km - knownKm;
        const partial = fc && missKm >= 1;
        const colder = coldest && coldest.temp! < COLD; // 영하 7도보다 추운 곳이 있으면 인증값보다 더 쓸 수 있음
        return (
        <div className="flex flex-col gap-3">
          {/* 차마다 배터리 %를 맨 위에 크게(첫 화면 '며칠에 한 번'과 같은 어두운 칸) → 아래에 길·기온 근거 */}
          {picks.length === 0 && <p className="text-[14px] text-sub">위에서 차를 고르면 차마다 배터리를 몇 % 쓰는지 나와요.</p>}
          <ul className="flex flex-col gap-2">
            {picks.map((p) => {
              const car = cars.find((c) => c.key === p.key);
              if (!car || !car.trims.length) return null;
              const tr = (p.trim && car.trims.find((t) => t.name === p.trim)) || car.trims.find((t) => t.name === bestTrim(car, "mix").name)!;
              const use = (t: typeof tr) => (fc ? tripUse(data.segs, t, cold) : tripUse(data.segs, t));
              const u = use(tr);
              // 트림을 안 골랐으면 가장 많이 쓰는 트림도 한 줄(가장 긴 트림만 보이면 낙관적)
              const worst = p.trim || car.trims.length < 2 ? null : car.trims.map((t) => ({ t, u: use(t) })).reduce((a, b) => (b.u.hi > a.u.hi ? b : a));
              // 판단은 넉넉하게(영하 7도 아닌 구간도 영하 7도처럼 쓸 수 있다고 보고), 말은 단정하지 않게(남은 배터리·난방은 안 물음)
              const round = u.hi * 2;
              const verdict = u.hi > 1 ? "가득 채워도 편도가 모자랄 수 있어요. 가는 길에 충전을 계획하세요"
                : u.hi > 0.8 ? "편도만으로 20%가 남기 어려워요. 가는 길에 한 번 충전을 계획하세요"
                : round > 0.8 ? "가서 한 번 충전하고 오는 게 안전해요"
                : "충전 없이 다녀올 수 있을 거예요";
              const span = fc && pct(u.hi) !== pct(u.lo);
              return (
                <li key={p.key} className="flex flex-col gap-1 rounded-md bg-ink p-4 text-white">
                  <span className="text-[15px] font-bold">{car.name}</span>
                  <div className="grid grid-cols-2 gap-3">
                    <p className="flex flex-col">
                      <span className="text-[12px] text-white/70">편도</span>
                      <span className="text-[34px] leading-tight font-black text-[#b8dbf3] tabular-nums">{span ? `${pct(u.lo)}~${pct(u.hi)}` : pct(u.hi)}%</span>
                    </p>
                    <p className="flex flex-col">
                      <span className="text-[12px] text-white/70">왕복(돌아오는 길도 같은 기온)</span>
                      <span className="text-[34px] leading-tight font-black tabular-nums">{span ? `${pct(u.lo * 2)}~` : ""}{pct(round)}%</span>
                    </p>
                  </div>
                  <p className="text-[16px] font-bold">→ {verdict}</p>
                  {colder && <p className="text-[14px] text-white/90">가장 추운 곳이 {deg(coldest!.temp!)} 예보라, 영하 7도 인증으로 센 {pct(u.hi)}%보다 더 쓸 수 있어요.</p>}
                  <p className="mt-1 text-[13px] text-white/80">
                    계산한 트림: <strong className="font-medium text-white">{tr.name}</strong>(영하 7도 고속도로 {tr.lowHwyKm}km · 도심 {tr.lowCityKm}km 인증){p.trim ? "" : " — 트림을 안 골라 영하 7도 인증이 가장 긴 트림"}
                  </p>
                  {worst && worst.t.name !== tr.name && (
                    <p className="text-[13px] text-white/80">가장 짧은 트림({worst.t.name})이면 편도 {pct(worst.u.hi)}% · 왕복 {pct(worst.u.hi * 2)}%</p>
                  )}
                  <p className="text-[12px] text-white/65">
                    {fc
                      ? partial
                        ? `영하 7도 이하 예보 ${Math.round(coldKm)}km는 영하 7도 인증으로, 예보를 못 받은 ${Math.round(missKm)}km와 더 따뜻한 구간은 상온~영하 7도 인증 사이로 셈`
                        : data.km - coldKm < 1 ? "지나는 길 전체가 영하 7도 이하 예보라 영하 7도 인증으로 셈"
                        : coldKm >= 1 ? "영하 7도 이하 예보 구간은 영하 7도 인증으로, 나머지는 상온~영하 7도 인증 사이로 셈" : "영하 7도 이하 구간이 없어 상온~영하 7도 인증 사이로 셈"
                      : `상온이었다면 편도 ${pct(u.lo)}%`} · {span ? "판단은 큰 쪽 숫자로, " : ""}20%를 남긴다고 보고 판단
                  </p>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-1.5">
            <p className="text-[14px] text-sub">
              {Math.round(data.km)}km · {hm(data.min)}{dep.t ? ` (${dep.label} 출발 예상)` : ""} · 고속 {Math.round(mk.hwyKm)}km · 도심 {Math.round(mk.cityKm)}km
              {mk.slowKm >= 1 && <> (막혀서 도심으로 센 {Math.round(mk.slowKm)}km 포함)</>}
            </p>
            {fc && coldest && first && last ? (
              <p className="text-[15px] leading-relaxed">
                {coldKm >= 1
                  ? <><strong className="text-cold">{partial ? "예보를 받은 " : ""}{Math.round(partial ? knownKm : data.km)}km 중 {Math.round(coldKm)}km</strong>가 영하 7도 이하 예보예요{coldRoads.length > 0 && <span className="text-sub">({coldRoads.slice(0, 2).join(", ")}{coldRoads.length > 2 ? " 등" : ""})</span>}.</>
                  : <>{partial ? `예보를 받은 ${Math.round(knownKm)}km에는` : "지나는 길에"} 영하 7도 이하 예보 구간이 없어요.</>}{" "}
                <span className="text-sub">
                  {deg(first.temp!) === deg(coldest.temp!) && deg(last.temp!) === deg(coldest.temp!)
                    ? `지나는 길 내내 ${deg(coldest.temp!)} 예보`
                    : `출발 ${deg(first.temp!)} → 가장 추운 곳 ${deg(coldest.temp!)}(${coldest.name || "도로"}, 출발 ${hm(coldest.at)} 뒤) → 도착 ${deg(last.temp!)}`}
                </span>
              </p>
            ) : (
              <p className="text-[13px] text-sub">예보 기온을 받지 못해 모든 구간을 영하 7도로 보고 계산했어요.</p>
            )}
            {partial && (
              <p className="text-[13px] text-sub">나머지 {Math.round(missKm)}km는 기상청 예보를 받지 못했어요. 길 띠에 회색 빗금으로 두고, 배터리는 그 구간을 상온~영하 7도 사이로 셌어요. <button type="button" onClick={() => setTries((n) => n + 1)} className="h-10 px-1 text-brand underline underline-offset-2">예보 다시 받기</button></p>
            )}
            {/* 길 띠 위: 영하 7도 이하 예보 구간(겨울 파랑) / 아래: 고속(진하게)·도심(옅게) */}
            <div role="img" aria-label={`경로 ${Math.round(data.km)}km 중 영하 7도 이하 예보 ${Math.round(coldKm)}km, 고속 ${Math.round(mk.hwyKm)}km`} className="flex flex-col gap-0.5">
              {fc && (
                <div className="flex h-4 w-full overflow-hidden rounded-sm bg-line">
                  {data.segs.map((x, i) => (
                    <span key={i} className={cold(x) ? "bg-cold" : x.temp == null ? "bg-[repeating-linear-gradient(45deg,#d5dbe1_0_3px,#eef1f4_3px_6px)]" : x.temp < 0 ? "bg-[#c9d6e0]" : "bg-[#eef1f4]"} style={{ width: `${(x.km / mk.km) * 100}%` }} />
                  ))}
                </div>
              )}
              <div className="flex h-1.5 w-full overflow-hidden rounded-sm bg-line">
                {data.segs.map((x, i) => (
                  <span key={i} className={x.hwy ? "bg-ink" : "bg-[#a9b4bf]"} style={{ width: `${(x.km / mk.km) * 100}%` }} />
                ))}
              </div>
            </div>
            <p className="flex justify-between gap-3 text-[11px] text-faint"><span className="truncate">{origin?.label}</span><span className="truncate text-right">{dest?.label}</span></p>
            <p className="text-[11px] text-faint">
              {fc && <>위 줄 <span className="text-cold">■</span> 영하 7도 이하 <span className="text-[#c9d6e0]">■</span> 영하 · </>}아래 줄 <span className="text-ink">■</span> 고속 <span className="text-[#a9b4bf]">■</span> 도심
            </p>
          </div>

          <p className="text-[11px] text-faint">
            계산: 고속 km ÷ 영하 7도 고속도로 인증 + 도심 km ÷ 영하 7도 도심 인증(국립환경과학원). 고속도로·도시고속화도로라도 통행 속도 45km/h 미만이면 도심으로 셈 ·
            경로: 카카오모빌리티 길찾기 · 기온: 기상청 단기예보{data.forecast ? `(${Number(data.forecast.slice(8, 10))}시 발표)` : ""}를 10km 구간·지나는 시각별로 재가공 · 결과는 저장하지 않아요
          </p>
        </div>
        );
      })()}
    </section>
  );
}

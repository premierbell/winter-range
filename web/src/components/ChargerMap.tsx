"use client";

import { loadKakao as loadKakaoSdk } from "@/lib/kakao";

import { useEffect, useMemo, useRef, useState } from "react";

export type Station = {
  id: string; name: string; addr: string; lat: number; lng: number;
  fast: number; slow: number; maxKw: number; under: boolean; time: string; op: string;
};
type ChargerFile = { code: string; date: string; fastKw: number; stations: Station[] };
type Filter = "all" | "fast" | "under";

// 카카오맵 JS SDK 중 쓰는 부분만
type LatLng = object;
type KMap = { setCenter(p: LatLng): void; setLevel(n: number): void; relayout(): void; setZoomable(z: boolean): void; addControl(c: object, pos: number): void };
type KMarker = { setMap(m: KMap | null): void };
type Kakao = {
  maps: {
    load(cb: () => void): void;
    LatLng: new (lat: number, lng: number) => LatLng;
    Map: new (el: HTMLElement, o: { center: LatLng; level: number }) => KMap;
    Marker: new (o: { position: LatLng; title?: string }) => KMarker;
    MarkerClusterer: new (o: { map: KMap; averageCenter: boolean; minLevel: number }) => {
      addMarkers(m: KMarker[]): void; clear(): void;
    };
    event: { addListener(t: KMarker, type: string, cb: () => void): void };
    ZoomControl: new () => object;
    ControlPosition: { RIGHT: number };
  };
};

const loadKakao = () => loadKakaoSdk<Kakao>();

const files = new Map<string, Promise<ChargerFile>>();
function loadChargers(code: string) {
  if (!files.has(code)) {
    const p = fetch(`/chargers/${code}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<ChargerFile>;
    });
    p.catch(() => files.delete(code));
    files.set(code, p);
  }
  return files.get(code)!;
}

type Focus = { lat: number; lng: number; label: string };
type Props = { code: string; place: string; lat: number; lng: number; focus?: Focus | null };

export default function ChargerMap({ code, place, lat, lng, focus }: Props) {
  const focusKey = focus ? `${focus.lat},${focus.lng}` : null;
  const [wideFor, setWideFor] = useState<string | null>(null); // 이 동네에선 시·군·구 전체로 보기
  const near = focus && wideFor !== focusKey ? focus : null;
  const cLat = near?.lat ?? lat, cLng = near?.lng ?? lng, level = near ? 6 : 7; // 6: 반경 약 3~4km(이웃 동까지)
  const [got, setGot] = useState<ChargerFile | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [sel, setSel] = useState<Station | null>(null);
  const [mapState, setMapState] = useState<"loading" | "ok" | "off">("loading");
  const [listOpen, setListOpen] = useState(false);
  const [tries, setTries] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{ k: Kakao; map: KMap } | null>(null);

  useEffect(() => {
    let live = true;
    loadChargers(code).then(
      (d) => { if (live) { setGot(d); setFailed(null); setSel(null); } },
      () => { if (live) setFailed(code); },
    );
    return () => { live = false; };
  }, [code, tries]);
  const data = got?.code === code ? got : null;

  const shown = useMemo(() => {
    const s = data?.stations ?? [];
    return filter === "fast" ? s.filter((x) => x.fast > 0) : filter === "under" ? s.filter((x) => x.under) : s;
  }, [data, filter]);
  // 동네(검색한 곳·현재 위치·고른 관측소)가 있으면 목록은 거기서 가까운 순
  const listed = useMemo(() => {
    if (!focus) return shown.map((s) => ({ s, km: null as number | null }));
    const rad = Math.PI / 180;
    const d = (s: Station) => {
      const x = (s.lng - focus.lng) * rad * Math.cos(focus.lat * rad), y = (s.lat - focus.lat) * rad;
      return Math.sqrt(x * x + y * y) * 6371;
    };
    return shown.map((s) => ({ s, km: d(s) })).sort((a, b) => a.km - b.km);
  }, [shown, focus]);

  // 지도 만들기(한 번)
  useEffect(() => {
    let live = true;
    loadKakao().then(
      (k) => {
        if (!live || !box.current) return;
        const map = new k.maps.Map(box.current, { center: new k.maps.LatLng(cLat, cLng), level });
        map.setZoomable(false); // 페이지 스크롤이 지도 확대로 바뀌지 않게
        map.addControl(new k.maps.ZoomControl(), k.maps.ControlPosition.RIGHT);
        mapRef.current = { k, map };
        setMapState("ok");
      },
      () => { if (live) setMapState("off"); },
    );
    return () => { live = false; };
    // 지역이 바뀌면 아래 effect가 중심만 옮긴다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 지역·동네(검색한 곳, 현재 위치, 고른 관측소) 바뀌면 중심 이동. 동네가 있으면 그 주변을 확대
  useEffect(() => {
    const m = mapRef.current;
    if (mapState !== "ok" || !m) return;
    m.map.setLevel(level);
    m.map.setCenter(new m.k.maps.LatLng(cLat, cLng));
  }, [cLat, cLng, level, mapState]);

  // 핀
  useEffect(() => {
    const m = mapRef.current;
    if (mapState !== "ok" || !m) return;
    const cl = new m.k.maps.MarkerClusterer({ map: m.map, averageCenter: true, minLevel: 6 });
    const markers = shown.map((s) => {
      const mk = new m.k.maps.Marker({ position: new m.k.maps.LatLng(s.lat, s.lng), title: s.name });
      m.k.maps.event.addListener(mk, "click", () => setSel(s));
      return mk;
    });
    cl.addMarkers(markers);
    return () => cl.clear();
  }, [shown, mapState]);

  const count = (f: Filter) =>
    !data ? 0 : f === "fast" ? data.stations.filter((x) => x.fast).length : f === "under" ? data.stations.filter((x) => x.under).length : data.stations.length;
  const chips: [Filter, string][] = [["all", "공용"], ["fast", "급속"], ["under", "지하 주차장"]];

  return (
    <section aria-labelledby="charger-title" className="flex flex-col gap-3 rounded-3xl bg-card p-5 sm:p-6">
      <div>
        <h3 id="charger-title" className="scroll-mt-4 text-[17px] font-bold">{place}의 충전소</h3>
        <p className="mt-0.5 text-[13px] text-sub">
          누구나 쓸 수 있는 곳만 보여요(아파트·버스 차고지처럼 이용이 제한된 곳은 뺌).{focus && <> 아래 숫자는 {place} 전체 기준이에요.</>}
        </p>
      </div>

      {failed === code && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-sub">
          <p>충전소 정보를 불러오지 못했어요.</p>
          <button type="button" onClick={() => { setFailed(null); setTries((t) => t + 1); }} className="h-10 rounded-lg bg-bg px-3 font-medium text-ink hover:bg-line">
            다시 불러오기
          </button>
        </div>
      )}

      <div role="group" aria-label="충전소 거르기" aria-busy={!data} className="flex flex-wrap gap-1.5">
        {chips.map(([f, label]) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => { setFilter(f); setSel(null); }}
            className={`h-10 rounded-full px-3.5 text-[13px] ${filter === f ? "bg-ink text-white" : "bg-bg text-sub hover:bg-line"}`}
          >
            {label}{" "}
            <strong className="font-bold tabular-nums">{data ? `${count(f).toLocaleString()}곳` : failed === code ? "–" : "…"}</strong>
          </button>
        ))}
      </div>

      {!data && failed !== code && <p role="status" className="text-[13px] text-sub">충전소 목록을 불러오는 중…</p>}
      {data && shown.length === 0 && (
        <p role="status" className="rounded-xl bg-bg px-3 py-2.5 text-[13px] text-sub">
          {near ? `${focus!.label} 주변에는` : `${place}에는`} 이 조건에 맞는 공용 충전소가 없어요.{" "}
          {filter !== "all" ? "위에서 '공용'을 눌러 보세요." : near ? `${place} 전체로 넓혀 보세요.` : ""}
        </p>
      )}

      {focus && (
        <p className="-mb-1 flex flex-wrap items-center justify-between gap-x-2 text-[13px] text-sub">
          <span>{near ? <>{focus.label} 주변이에요</> : <>{place} 전체예요</>}</span>
          <button type="button" onClick={() => setWideFor(near ? focusKey : null)} className="min-h-10 text-[13px] font-medium text-brand">
            {near ? `${place} 전체 보기` : `${focus.label} 주변으로`}
          </button>
        </p>
      )}

      <div className="relative -mx-1 overflow-hidden rounded-2xl bg-bg sm:mx-0">
        <div ref={box} className="h-[320px] w-full sm:h-[380px]" aria-label={`${place} 충전소 지도`} role="application" />
        {mapState !== "ok" && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-sub">
            {mapState === "loading" ? "지도를 불러오는 중…" : "지도를 불러오지 못했어요. 아래 목록으로 볼 수 있어요."}
          </div>
        )}
      </div>

      {sel ? <StationCard s={sel} onClose={() => setSel(null)} /> : mapState === "ok" && <p className="text-[12px] text-faint">핀을 누르면 충전소 정보가 나와요. 숫자 원이나 오른쪽 +/− 버튼으로 확대해요.</p>}

      <p className="text-[12px] leading-relaxed text-sub">
        추운 날엔 배터리가 차가워 급속충전이 느려질 수 있어요. 지하 주차장은 바깥보다 덜 추워요.
      </p>

      <div>
        <button type="button" onClick={() => setListOpen(!listOpen)} aria-expanded={listOpen || mapState === "off"} className="min-h-10 rounded-xl bg-bg px-3 text-[13px] text-sub hover:bg-line">
          {focus ? `${focus.label}에서 가까운 순으로 보기` : `목록으로 보기 (${shown.length.toLocaleString()}곳)`} {listOpen || mapState === "off" ? "▲" : "▼"}
        </button>
        {(listOpen || mapState === "off") && (
          <ul className="mt-2 flex max-h-[420px] flex-col overflow-y-auto rounded-xl border border-line">
            {listed.slice(0, 100).map(({ s, km }) => (
              <li key={s.id} className="border-b border-line last:border-0">
                <button type="button" onClick={() => setSel(s)} className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left hover:bg-bg">
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium">{s.name}</span>
                    <span className="block truncate text-[12px] text-faint">{s.addr}</span>
                  </span>
                  <span className="shrink-0 text-right text-[12px] text-sub">
                    {summary(s)}
                    {km !== null && <span className="block text-faint">{km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`}</span>}
                  </span>
                </button>
              </li>
            ))}
            {shown.length > 100 && <li className="px-3 py-2 text-[12px] text-faint">{focus ? "가까운" : "급속 많은"} 순 100곳까지만 보여요. 지도에서 전체를 볼 수 있어요.</li>}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-faint">
        출처: 한국환경공단 전기자동차 충전소 정보 · {data?.date ?? "…"} 기준 · 급속은 {data?.fastKw ?? 50}kW 이상 · 지금 비어 있는지(실시간)는 충전 앱에서 확인하세요.
      </p>
    </section>
  );
}

function summary(s: Station) {
  const parts = [];
  if (s.fast) parts.push(`급속 ${s.fast}기`);
  if (s.slow) parts.push(`완속 ${s.slow}기`);
  return parts.join(" · ");
}

function StationCard({ s, onClose }: { s: Station; onClose: () => void }) {
  return (
    <div className="rounded-2xl border border-line p-4" aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <strong className="block text-[15px]">{s.name}</strong>
          <span className="block text-[12px] text-faint">{s.addr}</span>
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="size-10 shrink-0 rounded-lg text-faint hover:bg-bg">✕</button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[12px]">
        {s.fast > 0 && <span className="rounded-md bg-brand-soft px-2 py-0.5 text-cold">급속 {s.fast}기 · 최대 {s.maxKw}kW</span>}
        {s.slow > 0 && <span className="rounded-md bg-bg px-2 py-0.5 text-sub">완속 {s.slow}기</span>}
        <span className="rounded-md bg-bg px-2 py-0.5 text-sub">{s.under ? "지하" : "지상"}</span>
      </div>
      <p className="mt-2 text-[12px] text-sub">{s.time || "이용시간 정보 없음"}{s.op ? ` · ${s.op}` : ""}</p>
      <a
        href={`https://map.kakao.com/link/to/${encodeURIComponent(s.name)},${s.lat},${s.lng}`}
        target="_blank"
        rel="noopener"
        className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-bg px-3 text-[13px] font-medium hover:bg-line"
      >
        카카오맵에서 길찾기 ↗
      </a>
    </div>
  );
}

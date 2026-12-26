"use client";

import { useEffect, useMemo, useState } from "react";
import type { Region } from "@/lib/regions";
import { dongOf, regionLabel, shortSido, sidoOrder } from "@/lib/place";
import { loadArea, type AreaStation } from "@/lib/weather";
import { searchPlace, type Place } from "@/lib/kakao";

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6371;
};

/** 카카오 주소의 시·군·구 이름으로 먼저 찾고(같은 이름이 여럿이면 가까운 곳), 없으면 가장 가까운 시·군·구 */
function regionOf(regions: Region[], p: Place) {
  const toks = p.addr.split(/\s+/).slice(1, 3);
  const named = regions.filter((r) => toks.includes(r.name));
  return nearest(named.length ? named : regions, p.lat, p.lng);
}

function nearest(regions: Region[], lat: number, lng: number) {
  const rad = Math.PI / 180;
  let best = regions[0], bestD = Infinity;
  for (const r of regions) {
    const dLat = (r.lat - lat) * rad, dLng = (r.lng - lng) * rad * Math.cos(lat * rad);
    const d = dLat * dLat + dLng * dLng;
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

type Local = { code: string; stn: number; pt?: { lat: number; lng: number; label: string } } | null;
type Props = { regions: Region[]; value: Region | null; onChange: (r: Region | null) => void; onLocal: (v: Local) => void };
type Near = { name: string; addr: string; km: number; from: string; picked?: boolean };

export default function RegionQuestion({ regions, value, onChange, onLocal }: Props) {
  const [q, setQ] = useState("");
  const [sido, setSido] = useState<string | null>(null);
  const [geo, setGeo] = useState<"idle" | "busy" | "denied" | "fail">("idle");
  const [how, setHow] = useState<"list" | "geo" | "place">("list");
  const [near, setNear] = useState<Near | null>(null);
  const [places, setPlaces] = useState<{ q: string; list: Place[] } | null>(null);
  const [look, setLook] = useState<"idle" | "busy" | "fail">("idle");
  const [area, setArea] = useState<{ code: string; list: AreaStation[] } | null>(null);
  const [dongOpen, setDongOpen] = useState(true);

  // 시·군·구를 고르면 그 안 동네 관측소 목록(동네까지 한 번 더 고를 수 있게)
  useEffect(() => {
    if (!value) return;
    let alive = true;
    loadArea(value.code).then((list) => alive && setArea({ code: value.code, list: list.filter((x) => Object.values(x.full).some(Boolean)) }));
    return () => { alive = false; };
  }, [value]);
  const dongs = area && value && area.code === value.code ? [...area.list].sort((a, b) => dongOf(a.addr).localeCompare(dongOf(b.addr), "ko")) : [];

  const pickDong = (r: Region, x: AreaStation) => {
    const d = dongOf(x.addr);
    onLocal({ code: r.code, stn: x.stn, pt: { lat: x.lat, lng: x.lng, label: d } });
    setNear({ name: x.name, addr: x.addr, km: 0, from: d, picked: true });
    setDongOpen(false);
  };

  const sidos = useMemo(() => [...new Set(regions.map((r) => r.sido))].sort(sidoOrder), [regions]);
  const hits = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    return regions
      .filter((r) => norm(r.full).includes(n) || norm(regionLabel(r)).includes(n))
      .slice(0, 8);
  }, [q, regions]);

  const choose = (r: Region, by: "list" | "geo" | "place" = "list") => {
    setHow(by);
    setNear(null);
    setQ("");
    setSido(null);
    setPlaces(null);
    setDongOpen(true);
    onLocal(null);
    onChange(r);
  };

  // 한 점(내 위치·검색한 동네)에서 시·군·구와 가장 가까운 동네 관측소까지 정함. 좌표는 이 기기 안에서만 씀
  const pickPoint = async (r: Region, pt: { lat: number; lng: number }, by: "geo" | "place", from: string) => {
    choose(r, by);
    const list = await loadArea(r.code);
    const ok = list.filter((x) => Object.values(x.full).some(Boolean)); // 기록이 온전한 겨울이 하나라도 있는 곳
    if (!ok.length) return;
    const best = ok.map((x) => ({ x, km: kmBetween(pt, x) })).sort((a, b) => a.km - b.km)[0];
    if (best.km > 15) return; // 너무 멀면 시·군·구 대표 관측소 그대로
    onLocal({ code: r.code, stn: best.x.stn, pt: { lat: pt.lat, lng: pt.lng, label: from === "현재 위치" ? "현재 위치" : from } }); // 좌표는 화면 상태에만(주소·저장소에 안 남김)
    setNear({ name: best.x.name, addr: best.x.addr, km: best.km, from });
    setDongOpen(false);
  };

  const locate = () => {
    if (!navigator.geolocation) return setGeo("fail");
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo("idle");
        const pt = { lat: p.coords.latitude, lng: p.coords.longitude };
        pickPoint(nearest(regions, pt.lat, pt.lng), pt, "geo", "현재 위치");
      },
      (e) => setGeo(e.code === e.PERMISSION_DENIED ? "denied" : "fail"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const findPlace = async () => {
    const query = q.trim();
    setLook("busy");
    try {
      setPlaces({ q: query, list: await searchPlace(query) });
      setLook("idle");
    } catch {
      setLook("fail");
    }
  };

  if (value)
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-[19px]">{regionLabel(value)}</strong>
          <button type="button" onClick={() => onChange(null)} className="min-h-10 rounded-lg px-3 text-sm text-sub hover:bg-bg">
            수정
          </button>
        </div>
        {near?.picked ? (
          <p className="text-[13px] text-sub">
            <strong className="text-ink">{near.from}</strong> · 동네 관측소 {near.name}({near.addr.split(" ").slice(1).join(" ")}) 기록으로 계산해요.
          </p>
        ) : near ? (
          <p className="text-[13px] text-sub">
            {near.from === "현재 위치" ? "현재 위치" : <>&lsquo;{near.from}&rsquo;</>}에서 가장 가까운 동네 관측소 <strong className="text-ink">{near.name}</strong>({near.addr.split(" ").slice(-2).join(" ")} · {near.km < 1 ? "1km 안" : `${Math.round(near.km)}km`}) 기록으로 계산해요.
            {how === "geo" ? " 위치는 이 기기 밖으로 보내지 않아요." : ""}
          </p>
        ) : how === "geo" ? (
          <p className="text-xs text-faint">현재 위치에서 가장 가까운 시·군·구예요. 경계 근처면 다를 수 있어요. 위치는 이 기기 밖으로 보내지 않아요.</p>
        ) : null}
        {dongs.length > 0 && (
          dongOpen ? (
            <div className="mt-2 flex flex-col gap-2">
              <p className="text-[14px] font-medium">
                동네까지 고르면 더 가까운 기록으로 계산해요 <span className="font-normal text-sub">(선택 · 동네 관측소 {dongs.length}곳)</span>
              </p>
              <button type="button" onClick={() => { onLocal(null); setNear(null); setDongOpen(false); }} className="flex min-h-12 items-center justify-between rounded-lg border border-line px-3 py-1.5 text-left hover:bg-bg">
                <span>
                  <span className="block text-[14px]">{regionLabel(value)} 대표 관측소 그대로</span>
                  <span className="block text-[11px] text-sub">{value.stnName} 관측소 · 고르지 않으면 이걸로 계산해요</span>
                </span>
              </button>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {dongs.map((x) => (
                  <button key={x.stn} type="button" onClick={() => pickDong(value, x)} className="flex min-h-12 flex-col items-start justify-center rounded-lg bg-bg px-3 py-1.5 text-left hover:bg-line">
                    <span className="text-[14px]">{dongOf(x.addr)}</span>
                    <span className="text-[11px] text-sub">{x.name} 관측소</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => { onChange(null); requestAnimationFrame(() => document.getElementById("region-search")?.focus()); }} className="flex min-h-11 items-center gap-1 self-start text-[14px] font-medium text-brand">
                목록에 없는 동네 검색 ›
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setDongOpen(true)} className="min-h-10 self-start text-[13px] text-sub underline underline-offset-2">
              다른 동네 고르기
            </button>
          )
        )}
      </div>
    );

  const btn = "min-h-11 rounded-xl px-4 text-[15px] transition-colors";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label htmlFor="region-search" className="sr-only">시·군·구나 동네 검색</label>
        <input
          id="region-search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setSido(null); setLook("idle"); }}
          placeholder="시군구·동·아파트·역 이름"
          className="h-12 min-w-0 flex-1 rounded-xl bg-bg px-4 text-[15px] outline-none placeholder:text-faint focus:ring-2 focus:ring-brand"
          autoComplete="off"
          enterKeyHint="search"
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing || !q.trim()) return;
            if (hits.length === 1) choose(hits[0]);
            else if (!hits.length && places?.q !== q.trim()) findPlace();
          }}
        />
        <button type="button" onClick={locate} disabled={geo === "busy"} className={`${btn} shrink-0 bg-brand-soft font-medium text-brand hover:bg-[#d5e5f0] disabled:opacity-60`}>
          {geo === "busy" ? "찾는 중…" : "현재 위치"}
        </button>
      </div>
      {geo === "denied" && <p className="text-xs text-sub">위치 권한이 꺼져 있어요. 이름으로 찾거나 아래에서 골라 주세요.</p>}
      {geo === "fail" && <p className="text-xs text-sub">위치를 찾지 못했어요. 이름으로 찾거나 아래에서 골라 주세요.</p>}

      {q.trim() !== "" && (
        <ul className="overflow-hidden rounded-2xl border border-line">
          {hits.map((r) => (
            <li key={r.code} className="border-b border-line last:border-0">
              <button type="button" onClick={() => choose(r)} className="w-full px-4 py-3 text-left text-[15px] hover:bg-bg">
                {r.full}
              </button>
            </li>
          ))}
          {places?.q === q.trim() ? (
            places.list.length ? (
              places.list.map((p, i) => (
                <li key={i} className="border-b border-line last:border-0">
                  <button type="button" onClick={() => pickPoint(regionOf(regions, p), p, "place", p.name === p.addr ? p.addr.split(" ").slice(-1)[0] : p.name)} className="w-full px-4 py-3 text-left hover:bg-bg">
                    <span className="block text-[15px]">{p.name}</span>
                    {p.addr !== p.name && <span className="block text-xs text-sub">{p.addr}</span>}
                  </button>
                </li>
              ))
            ) : (
              <li className="px-4 py-3 text-sm text-sub">&lsquo;{q}&rsquo;로 찾은 곳이 없어요. 시·군·구 이름이나 동 이름으로 다시 찾아 주세요.</li>
            )
          ) : (
            <li>
              <button type="button" onClick={findPlace} disabled={look === "busy"} className="w-full px-4 py-3 text-left text-[15px] text-brand hover:bg-bg disabled:opacity-60">
                {look === "busy" ? "찾는 중…" : <>&lsquo;{q.trim()}&rsquo; 동·읍·면, 아파트, 역 이름으로 찾기 ›</>}
                {look === "fail" && <span className="block text-xs text-sub">지금은 동네 검색이 안 돼요. 시·군·구 이름으로 찾아 주세요.</span>}
              </button>
            </li>
          )}
        </ul>
      )}

      {q.trim() === "" && (
        <details className="group" open={sido !== null}>
          <summary className="cursor-pointer list-none py-2.5 text-sm text-sub underline underline-offset-2">시·도부터 골라서 찾기</summary>
          <div className="mt-3 flex flex-wrap gap-2">
            {sidos.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSido(sido === s ? null : s)}
                aria-pressed={sido === s}
                className={`h-9 rounded-full px-3.5 text-sm ${sido === s ? "bg-ink text-white" : "bg-bg text-sub hover:bg-line"}`}
              >
                {shortSido(s)}
              </button>
            ))}
          </div>
          {sido && (
            <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {regions.filter((r) => r.sido === sido).map((r) => (
                <button key={r.code} type="button" onClick={() => choose(r)} className="min-h-10 rounded-lg bg-bg px-2 text-sm hover:bg-line">
                  {r.name}
                </button>
              ))}
            </div>
          )}
        </details>
      )}
    </div>
  );
}

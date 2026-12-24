"use client";

import { useMemo, useState } from "react";
import type { Region } from "@/lib/regions";

const SHORT: Record<string, string> = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천", 대전광역시: "대전", 울산광역시: "울산",
  세종특별자치시: "세종", 경기도: "경기", 강원특별자치도: "강원", 충청북도: "충북", 충청남도: "충남", 전북특별자치도: "전북",
  전남광주통합특별시: "전남·광주", 경상북도: "경북", 경상남도: "경남", 제주특별자치도: "제주",
};
export const shortSido = (s: string) => SHORT[s] ?? s;
export const regionLabel = (r: Region) => (r.sido === r.name ? shortSido(r.sido) : `${shortSido(r.sido)} ${r.name}`);

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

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

type Props = { regions: Region[]; value: Region | null; onChange: (r: Region | null) => void };

export default function RegionQuestion({ regions, value, onChange }: Props) {
  const [q, setQ] = useState("");
  const [sido, setSido] = useState<string | null>(null);
  const [geo, setGeo] = useState<"idle" | "busy" | "denied" | "fail">("idle");
  const [geoPicked, setGeoPicked] = useState(false);

  const sidos = useMemo(() => [...new Set(regions.map((r) => r.sido))], [regions]);
  const hits = useMemo(() => {
    const n = norm(q);
    if (!n) return [];
    return regions
      .filter((r) => norm(r.full).includes(n) || norm(regionLabel(r)).includes(n))
      .slice(0, 8);
  }, [q, regions]);

  const choose = (r: Region, byGeo = false) => {
    setGeoPicked(byGeo);
    setQ("");
    setSido(null);
    onChange(r);
  };

  const locate = () => {
    if (!navigator.geolocation) return setGeo("fail");
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      (p) => { setGeo("idle"); choose(nearest(regions, p.coords.latitude, p.coords.longitude), true); },
      (e) => setGeo(e.code === e.PERMISSION_DENIED ? "denied" : "fail"),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  if (value)
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-[19px]">{regionLabel(value)}</strong>
          <button type="button" onClick={() => onChange(null)} className="min-h-9 rounded-lg px-3 text-sm text-sub hover:bg-bg">
            수정
          </button>
        </div>
        {geoPicked && (
          <p className="text-xs text-faint">현재 위치에서 가장 가까운 시·군·구예요. 경계 근처면 다를 수 있어요. 위치는 이 기기 밖으로 보내지 않아요.</p>
        )}
      </div>
    );

  const btn = "min-h-11 rounded-xl px-4 text-[15px] transition-colors";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label htmlFor="region-search" className="sr-only">시·군·구 검색</label>
        <input
          id="region-search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setSido(null); }}
          placeholder="시·군·구 이름 (예: 춘천, 강남구)"
          className="h-12 min-w-0 flex-1 rounded-xl bg-bg px-4 text-[15px] outline-none placeholder:text-faint focus:ring-2 focus:ring-brand"
          autoComplete="off"
        />
        <button type="button" onClick={locate} disabled={geo === "busy"} className={`${btn} shrink-0 bg-brand-soft font-medium text-brand hover:bg-[#d6e9ff] disabled:opacity-60`}>
          {geo === "busy" ? "찾는 중…" : "현재 위치"}
        </button>
      </div>
      {geo === "denied" && <p className="text-xs text-sub">위치 권한이 꺼져 있어요. 이름으로 찾거나 아래에서 골라 주세요.</p>}
      {geo === "fail" && <p className="text-xs text-sub">위치를 찾지 못했어요. 이름으로 찾거나 아래에서 골라 주세요.</p>}

      {q.trim() !== "" && (
        <ul className="overflow-hidden rounded-2xl border border-line">
          {hits.length === 0 && <li className="px-4 py-3 text-sm text-sub">&lsquo;{q}&rsquo;에 맞는 시·군·구가 없어요.</li>}
          {hits.map((r) => (
            <li key={r.code} className="border-b border-line last:border-0">
              <button type="button" onClick={() => choose(r)} className="w-full px-4 py-3 text-left text-[15px] hover:bg-bg">
                {r.full}
              </button>
            </li>
          ))}
        </ul>
      )}

      {q.trim() === "" && (
        <details className="group" open={sido !== null}>
          <summary className="cursor-pointer list-none text-sm text-sub underline underline-offset-2">시·도부터 골라서 찾기</summary>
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

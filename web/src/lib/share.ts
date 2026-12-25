/** 결과 공유 주소: ?cars=kia-ev3,kia-ev6.2&region=41460&km=40&road=mix&stn=576
 *  - cars: 차종 키, 트림을 골랐으면 '.트림 번호'
 *  - 위치 좌표는 넣지 않는다(지역 코드만) */
import type { Car } from "./cars";
import type { Region } from "./regions";

export type Road = "city" | "mix" | "hwy";
export type PickLite = { key: string; trim: string | null };
export type Shared = { picks: PickLite[]; region: Region | null; km: number | null; road: Road; stn: number | null };

export function decode(sp: URLSearchParams, cars: Car[], regions: Region[]): Shared {
  const picks: PickLite[] = [];
  for (const tok of (sp.get("cars") ?? "").split(",").filter(Boolean).slice(0, 3)) {
    const [key, i] = tok.split(".");
    const car = cars.find((c) => c.key === key);
    if (!car || picks.some((p) => p.key === key)) continue;
    const t = i !== undefined ? car.trims[Number(i)] : undefined;
    picks.push({ key, trim: t ? t.name : null });
  }
  const region = regions.find((r) => r.code === sp.get("region")) ?? null;
  const n = Number(sp.get("km"));
  const km = Number.isFinite(n) && n >= 1 && n <= 1000 ? Math.round(n) : null;
  const r = sp.get("road");
  const road: Road = r === "city" || r === "hwy" ? r : "mix";
  const s = Number(sp.get("stn"));
  return { picks, region, km, road, stn: Number.isInteger(s) && s > 0 ? s : null };
}

export function encode(picks: PickLite[], cars: Car[], region: Region | null, km: number | null, road: Road, stn: number | null) {
  const sp = new URLSearchParams();
  if (picks.length) {
    sp.set("cars", picks.map((p) => {
      const i = p.trim ? cars.find((c) => c.key === p.key)?.trims.findIndex((t) => t.name === p.trim) ?? -1 : -1;
      return i >= 0 ? `${p.key}.${i}` : p.key;
    }).join(","));
  }
  if (region) sp.set("region", region.code);
  if (km !== null) sp.set("km", String(km));
  if (road !== "mix") sp.set("road", road);
  if (stn !== null) sp.set("stn", String(stn));
  return sp.toString().replace(/%2C/g, ",");
}

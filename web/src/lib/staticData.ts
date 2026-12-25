import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import areaRaw from "@/data/region_aws.json";
import { coldDays, DEFAULT_HOURS, nowVsLast, type NowWeather, type StationWeather } from "./weather";

/** 빌드 때 public/ 파일을 직접 읽어 페이지 첫 HTML에 넣는다(차종·지역 페이지). 화면에서는 같은 파일을 fetch로 읽는다. */
const PUB = path.join(process.cwd(), "public");
const read = <T,>(p: string): T | null => {
  try {
    return JSON.parse(readFileSync(path.join(PUB, p), "utf8")) as T;
  } catch {
    return null;
  }
};

/** 지역 관측소의 지난 겨울들·올겨울 지금까지 (출퇴근 시간대 기준) */
export function regionWinters(stn: number) {
  const w = read<StationWeather>(`weather/${stn}.json`);
  if (!w) return null;
  const now = read<NowWeather>(`weather/now/${stn}.json`);
  return {
    name: w.name,
    ht: w.ht,
    past: coldDays(w, DEFAULT_HOURS),
    now: now ? nowVsLast(now, w, DEFAULT_HOURS) : null,
  };
}

type ChargerFile = { date: string; fastKw: number; stations: { fast: number; under: boolean }[] };
/** 공용 충전소 수 요약 */
export function chargerSummary(code: string) {
  const c = read<ChargerFile>(`chargers/${code}.json`);
  if (!c) return null;
  return {
    date: c.date,
    fastKw: c.fastKw,
    total: c.stations.length,
    fast: c.stations.filter((s) => s.fast > 0).length,
    under: c.stations.filter((s) => s.under).length,
  };
}

type Area = { stn: number; name: string; addr: string; ht: number; days: Record<string, number>; full: Record<string, boolean> };
/** 시군구 안 동네 관측소(AWS)와 겨울별 출퇴근 시간 영하 7도 이하 날 수 */
export function areaStations(code: string) {
  const list = ((areaRaw as unknown as Record<string, Area[]>)[code] ?? []);
  const keys = list[0] ? Object.keys(list[0].days).sort() : [];
  const last = keys.at(-1) ?? null;
  const ok = last ? list.filter((x) => x.full[last]).map((x) => x.days[last]) : [];
  return { list, keys, last, spread: ok.length > 1 ? ([Math.min(...ok), Math.max(...ok)] as const) : null };
}

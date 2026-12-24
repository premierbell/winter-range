/** 클라이언트에서 쓰는 기온 계산. 관측소 파일: /weather/{stn}.json (scripts/build_weather.py) */
export type Winter = { start: string; cold: number[]; miss: number[]; severe: number[] };
export type StationWeather = { stn: number; name: string; ht: number; thresholdC: number; winters: Record<string, Winter> };

export const DEFAULT_HOURS = [7, 8, 9, 18, 19, 20]; // 출근·퇴근 시간대(정시 관측)

export const hoursMask = (hours: number[]) => hours.reduce((m, h) => m | (1 << h), 0);

/** 겨울마다: 운전 시간대 중 한 번이라도 ≤ −7°C였던 날 수, 그 시간대 기록이 빠진 날 수 */
export function coldDays(w: StationWeather, hours: number[]) {
  const mask = hoursMask(hours);
  return Object.entries(w.winters).map(([label, v]) => ({
    label,
    days: v.cold.filter((c) => (c & mask) !== 0).length,
    severe: v.severe.filter((c) => (c & mask) !== 0).length, // ≤ −15°C
    missing: v.miss.filter((m, i) => (m & mask) !== 0 && (v.cold[i] & mask) === 0).length,
    total: v.cold.length,
  }));
}

const cache = new Map<number, Promise<StationWeather>>();
export function loadStation(stn: number) {
  if (!cache.has(stn)) {
    cache.set(
      stn,
      fetch(`/weather/${stn}.json`).then((r) => {
        if (!r.ok) throw new Error(`기온 자료를 못 불러왔어요 (${r.status})`);
        return r.json();
      }),
    );
  }
  return cache.get(stn)!;
}

/** 이번 겨울 지금까지: /weather/now/{stn}.json (scripts/update_winter_now.py, 매일 갱신) */
export type NowWeather = { stn: number; winter: string; start: string; through: string; cold: number[]; miss: number[]; severe: number[] };

const nowCache = new Map<number, Promise<NowWeather | null>>();
export function loadNow(stn: number) {
  if (!nowCache.has(stn)) {
    nowCache.set(stn, fetch(`/weather/now/${stn}.json`).then((r) => (r.ok ? r.json() : null), () => null));
  }
  return nowCache.get(stn)!;
}

/** 올겨울 지금까지 날 수와, 지난겨울 같은 기간(12/1부터 같은 날 수) 날 수 */
export function nowVsLast(now: NowWeather, past: StationWeather, hours: number[]) {
  const mask = hoursMask(hours);
  const y = Number(now.winter.slice(0, 4));
  const prevLabel = `${y - 1}-${String(y % 100).padStart(2, "0")}`;
  const prev = past.winters[prevLabel];
  const n = now.cold.length;
  return {
    through: now.through,
    days: now.cold.filter((c) => (c & mask) !== 0).length,
    severe: now.severe.filter((c) => (c & mask) !== 0).length,
    missing: now.miss.filter((m, i) => (m & mask) !== 0 && (now.cold[i] & mask) === 0).length,
    prevLabel,
    prevDays: prev ? prev.cold.slice(0, n).filter((c) => (c & mask) !== 0).length : null,
  };
}

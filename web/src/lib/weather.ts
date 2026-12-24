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

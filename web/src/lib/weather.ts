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

/** 관측소 출처: asos = 종관(시군구 대표), aws = 방재기상(동네 관측소, 기상청 API허브) */
export type Src = "asos" | "aws";
const base = (src: Src) => (src === "aws" ? "/weather/aws" : "/weather");

const cache = new Map<string, Promise<StationWeather>>();
export function loadStation(stn: number, src: Src = "asos") {
  const k = `${src}:${stn}`;
  if (!cache.has(k)) {
    cache.set(
      k,
      fetch(`${base(src)}/${stn}.json`)
        .then(
          (r) => {
            if (!r.ok) throw new Error("기온 자료를 못 불러왔어요.");
            return r.json() as Promise<StationWeather>;
          },
          () => { throw new Error("인터넷 연결이 끊겨 기온 자료를 못 불러왔어요."); },
        )
        .catch((e: Error) => {
          cache.delete(k); // 실패는 기억하지 않음 → '다시 불러오기'로 재시도
          throw e;
        }),
    );
  }
  return cache.get(k)!;
}

/** 이번 겨울 지금까지: /weather/now/{stn}.json (scripts/update_winter_now.py, 매일 갱신) */
export type NowWeather = {
  stn: number; winter: string; start: string; through: string; cold: number[]; miss: number[]; severe: number[];
  /** 최근 7일 정시 기온(없는 시각 null) — 매일 갱신 */
  temps?: { start: string; t: (number | null)[][] } | null;
};

/** 최근 며칠: 고른 시간대의 최저 기온과 영하 7도 이하 여부(날 수 세는 규칙과 같게 시각 비트로) */
export function recentDays(now: NowWeather, hours: number[]) {
  if (!now.temps) return [];
  const mask = hoursMask(hours);
  const d0 = new Date(`${now.temps.start}T00:00:00Z`);
  const s0 = new Date(`${now.start}T00:00:00Z`);
  return now.temps.t.map((day, i) => {
    const d = new Date(d0.getTime() + i * 86400000);
    const j = Math.round((d.getTime() - s0.getTime()) / 86400000);
    const vals = hours.map((h) => day[h]).filter((v): v is number => v !== null);
    return {
      date: d.toISOString().slice(0, 10),
      min: vals.length ? Math.min(...vals) : null,
      cold: j >= 0 && j < now.cold.length ? (now.cold[j] & mask) !== 0 : vals.some((v) => v <= -7),
    };
  });
}

const nowCache = new Map<string, Promise<NowWeather | null>>();
export function loadNow(stn: number, src: Src = "asos") {
  const k = `${src}:${stn}`;
  if (!nowCache.has(k)) {
    nowCache.set(k, fetch(`${base(src)}/now/${stn}.json`).then((r) => (r.ok ? r.json() : null), () => null));
  }
  return nowCache.get(k)!;
}

/** 시군구 안 동네 관측소(AWS) 목록. days = 출퇴근 시간 기준 겨울별 영하 7도 이하 날 수 */
export type AreaStation = {
  stn: number; name: string; lat: number; lng: number; ht: number; addr: string;
  days: Record<string, number>; full: Record<string, boolean>;
};
const areaCache = new Map<string, Promise<AreaStation[]>>();
export function loadArea(code: string) {
  if (!areaCache.has(code)) {
    areaCache.set(code, fetch(`/weather/aws/region/${code}.json`).then((r) => (r.ok ? r.json() : []), () => []));
  }
  return areaCache.get(code)!;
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

/** 기억해 둔 뒤 새로 쌓인 기록: seen(그때까지 받은 마지막 날) 다음 날부터 through까지,
 *  고른 시간대에 영하 7도 이하였던 날 수. 새 기록이 없으면 null */
export function coldSince(now: NowWeather, seen: string, hours: number[]) {
  const mask = hoursMask(hours);
  const s0 = new Date(`${now.start}T00:00:00Z`).getTime();
  const from = Math.max(0, Math.round((new Date(`${seen}T00:00:00Z`).getTime() - s0) / 86400000) + 1);
  const to = now.cold.length; // through까지
  if (from >= to) return null;
  const days = now.cold.slice(from, to).filter((c) => (c & mask) !== 0).length;
  const fromDate = new Date(s0 + from * 86400000).toISOString().slice(0, 10);
  return { days, span: to - from, from: fromDate, through: now.through };
}

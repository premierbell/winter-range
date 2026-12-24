import "server-only";
import raw from "@/data/cars.json";

/** 화면(클라이언트)에 넘기는 최소 데이터. 검토용 필드(diffCandidates 등)는 넘기지 않는다. */
export type Trim = {
  name: string;
  roomKm: number; // 환경부 인증 상온 복합
  lowKm: number; // 환경부 인증 저온(−7°C) 복합
  lowCityKm: number; // 저온 도심
  lowHwyKm: number; // 저온 고속도로
  labelKm: number | null; // 에너지공단 표시연비(제조사·라벨 값). 여러 값이면 최소
  labelKmMax: number | null;
  certDate: string;
  aiNamed: boolean; // 최근 4주 AI가 이 트림을 콕 집어 말함
};
export type OldTrim = { name: string; roomKm: number; lowKm: number; certDate: string; reason: string };
export type Car = {
  key: string;
  name: string;
  group: string;
  origin: "국산" | "수입";
  price: { min: number; max: number } | null;
  trims: Trim[];
  oldTrims: OldTrim[];
  mention: "thisWeek" | "recent"; // 이번 주 / 최근 4주
  lastWeek: string; // 마지막으로 언급된 측정 주
};

type RawTrim = {
  name: string; roomKm: number; lowKm: number; lowCityKm: number; lowHwyKm: number; certDate: string; current: boolean;
  oldReason: string | null; label: { min: number; max: number } | null;
};
type RawCar = { key: string; name: string; group: string; origin: "국산" | "수입"; price: { min: number; max: number } | null; trims: RawTrim[] };
type RawName = { status: string; car?: string; trims?: string[]; weeks: string[] };
const data = raw as unknown as { cars: RawCar[]; names: Record<string, RawName> };

export const GROUPS = ["경·소형", "소형·준중형 SUV", "중형 SUV·CUV", "대형 SUV", "세단", "픽업"] as const;

function build() {
  const names = Object.values(data.names).filter((n) => n.status === "확인됨" && n.car);
  const allWeeks = [...new Set(names.flatMap((n) => n.weeks))].sort();
  const latest = allWeeks.at(-1)!;
  const recent = new Set(allWeeks.slice(-4));
  const cars: Car[] = [];
  for (const c of data.cars) {
    const mine = names.filter((n) => n.car === c.key);
    const weeks = [...new Set(mine.flatMap((n) => n.weeks))].filter((w) => recent.has(w)).sort();
    if (weeks.length === 0) continue; // 최근 4주에 언급 없음 → 고르기 목록에서 뺌(데이터는 유지)
    const named = new Set(mine.filter((n) => n.weeks.some((w) => recent.has(w))).flatMap((n) => n.trims ?? []));
    cars.push({
      key: c.key, name: c.name, group: c.group, origin: c.origin, price: c.price,
      trims: c.trims.filter((t) => t.current).map((t) => ({
        name: t.name, roomKm: t.roomKm, lowKm: t.lowKm, lowCityKm: t.lowCityKm, lowHwyKm: t.lowHwyKm, certDate: t.certDate,
        labelKm: t.label?.min ?? null, labelKmMax: t.label?.max ?? null, aiNamed: named.has(t.name),
      })),
      oldTrims: c.trims.filter((t) => !t.current).map((t) => ({
        name: t.name, roomKm: t.roomKm, lowKm: t.lowKm, lowCityKm: t.lowCityKm, lowHwyKm: t.lowHwyKm, certDate: t.certDate, reason: t.oldReason ?? "이전 버전",
      })),
      mention: weeks.includes(latest) ? "thisWeek" : "recent",
      lastWeek: weeks.at(-1)!,
    });
  }
  cars.sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return { cars, latestWeek: latest, weeks: [...recent].sort() };
}

export const CATALOG = build();

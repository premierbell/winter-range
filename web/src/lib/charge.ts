import type { Car } from "./cars";
import type { Road } from "./share";

export const RESERVE = 0.8; // 배터리를 다 쓰지 않고 20% 남겨 두는 가정
export const ROAD_LABEL: Record<Road, string> = { city: "도심", mix: "복합", hwy: "고속도로" };

/** 고른 트림(없으면 전체)의 영하 7도 인증 주행거리, 길 종류에 맞춰 */
export function winterLows(car: Car, trim: string | null, road: Road) {
  const trims = trim ? car.trims.filter((t) => t.name === trim) : car.trims;
  return trims.map((t) => (road === "city" ? t.lowCityKm : road === "hwy" ? t.lowHwyKm : t.lowKm));
}

/** 그렇게 추운 날 하루 km씩 달리면 며칠에 한 번 충전하나: 인증 × 80% ÷ 하루 거리, 내림 */
export function chargeEvery(lows: number[], km: number) {
  return { lo: Math.floor((Math.min(...lows) * RESERVE) / km), hi: Math.floor((Math.max(...lows) * RESERVE) / km) };
}

export const dayRange = ({ lo, hi }: { lo: number; hi: number }) => (lo === hi ? `${lo}` : `${lo}~${hi}`);

/** 추운 날 충전 주기(가장 짧은 트림 기준, 일)로 정하는 할 일. 기준: 7일 이상 / 3~6일 / 2일 이하 */
export type Plan = { tier: "weekly" | "twice" | "home" | "short"; title: string; todo: string };
export function chargePlan(lo: number): Plan {
  if (lo < 1) return { tier: "short", title: "하루를 다 못 달릴 수 있어요", todo: "하루 중간에 충전할 곳을 먼저 찾아 두세요" };
  if (lo <= 2) return { tier: "home", title: "집이나 회사에서 자주 충전할 수 있는지가 중요해요", todo: "아파트·회사 주차장에 완속충전기가 있는지 먼저 확인해 보세요" };
  if (lo <= 6) return { tier: "twice", title: "주 2회쯤 충전한다고 보면 돼요", todo: "집·회사 완속충전이 있으면 편하고, 없다면 가까운 급속충전소를 확인해 두세요" };
  return { tier: "weekly", title: "주 1회 충전 계획을 세워 볼 수 있어요", todo: "집 충전기가 없다면 자주 갈 동네 급속충전소를 미리 확인해 보세요" };
}

/** AI가 말한 차 목록에서 차마다 쓸 값: 영하 7도 인증(길 종류별)이 가장 긴 트림 */
export function bestTrim(car: Car, road: Road) {
  const lowOf = (t: Car["trims"][number]) => (road === "city" ? t.lowCityKm : road === "hwy" ? t.lowHwyKm : t.lowKm);
  const t = car.trims.reduce((a, b) => (lowOf(b) > lowOf(a) ? b : a));
  return { name: t.name, low: lowOf(t), room: t.roomKm };
}

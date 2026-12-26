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

import { CATALOG } from "./cars";
import { kmRange } from "./format";

export const findCar = (key: string) => CATALOG.cars.find((c) => c.key === key);

/** 차종 페이지·미리보기 이미지가 같이 쓰는 요약: 표시 주행거리, 영하 7도 인증, 겨울에 남는 비율 */
export function carFacts(key: string) {
  const car = findCar(key)!;
  const labels = car.trims.flatMap((t) => (t.labelKm ? [t.labelKm, t.labelKmMax ?? t.labelKm] : [t.roomKm]));
  const lows = car.trims.map((t) => t.lowKm);
  const keeps = car.trims.map((t) => Math.round((t.lowKm / t.roomKm) * 100));
  const keep = Math.min(...keeps) === Math.max(...keeps) ? `${keeps[0]}%` : `${Math.min(...keeps)}~${Math.max(...keeps)}%`;
  return { car, labels: kmRange(labels), lows: kmRange(lows), keep };
}

export const km = (n: number) => `${n.toLocaleString("ko-KR")}km`;

export function kmRange(values: number[]) {
  const lo = Math.min(...values), hi = Math.max(...values);
  return lo === hi ? km(lo) : `${lo.toLocaleString("ko-KR")}~${km(hi)}`;
}

/** 1,000원 단위 반올림 없이 '만 원'으로. 3,725만~4,652만 원 */
export function wonRange(p: { min: number; max: number } | null) {
  if (!p) return "가격 정보 없음";
  const m = (w: number) => `${Math.round(w / 10000).toLocaleString("ko-KR")}만`;
  return p.min === p.max ? `약 ${m(p.min)} 원` : `약 ${m(p.min)}~${m(p.max)} 원`;
}

/** 2026-12-20 → 12/20 */
export const shortWeek = (w: string) => `${Number(w.slice(5, 7))}/${Number(w.slice(8, 10))}`;

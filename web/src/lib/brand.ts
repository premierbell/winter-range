/** 제조사 — 차 이름 첫 단어(예: '기아 EV3' → 기아). 서버·클라이언트 공용 */
export const brandOf = (name: string) => name.split(" ")[0];

const DOMESTIC = ["현대", "기아", "제네시스", "KGM"];

/** 국산 제조사 먼저(고정 순서), 수입은 차종 많은 순 → 가나다 */
export function brandList(names: string[]) {
  const count = new Map<string, number>();
  for (const n of names) count.set(brandOf(n), (count.get(brandOf(n)) ?? 0) + 1);
  return [...count.keys()].sort((a, b) => {
    const da = DOMESTIC.indexOf(a), db = DOMESTIC.indexOf(b);
    if (da >= 0 || db >= 0) return (da < 0 ? 99 : da) - (db < 0 ? 99 : db);
    return count.get(b)! - count.get(a)! || a.localeCompare(b, "ko");
  });
}

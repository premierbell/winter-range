import "server-only";
import { CATALOG, GROUPS } from "./cars";
import { GENRANK_PAGES, QUOTES } from "./quotes";
import { REGIONS } from "./regions";

/** Comparator(차 고르기 → 지역 → 거리 → 결과)에 넘기는 공통 데이터 */
export function comparatorData() {
  const { cars, latestWeek } = CATALOG;
  const quotes = Object.fromEntries(cars.map((c) => [c.key, QUOTES[c.key] ?? []]));
  const pages = Object.fromEntries(cars.flatMap((c) => (GENRANK_PAGES[c.key] ? [[c.key, GENRANK_PAGES[c.key]]] : [])));
  return { cars, groups: GROUPS, latestWeek, regions: REGIONS, quotes, pages };
}

import "server-only";
import { CATALOG, GROUPS } from "./cars";
import { GENRANK_PAGES, QUOTES, type AskLite } from "./quotes";
import { ASKS, QUOTE_WEEKS_RANGE } from "./asks";
import { REGIONS } from "./regions";

/** Comparator(차 고르기 → 지역 → 거리 → 결과)에 넘기는 공통 데이터 */
export function comparatorData() {
  const { cars, latestWeek } = CATALOG;
  const quotes = Object.fromEntries(cars.map((c) => [c.key, QUOTES[c.key] ?? []]));
  const pages = Object.fromEntries(cars.flatMap((c) => (GENRANK_PAGES[c.key] ? [[c.key, GENRANK_PAGES[c.key]]] : [])));
  const asks: AskLite[] = ASKS.map((a) => ({
    slug: a.slug, question: a.question, qUrl: a.qUrl, ais: a.ais, answers: a.answers,
    cars: a.cars.filter((c) => cars.some((x) => x.key === c.key && x.trims.length)).map((c) => ({ key: c.key, answers: c.answers })),
  }));
  const askWeeks = [QUOTE_WEEKS_RANGE[0], QUOTE_WEEKS_RANGE.at(-1)!] as const;
  return { cars, groups: GROUPS, latestWeek, regions: REGIONS, quotes, pages, asks, askWeeks };
}

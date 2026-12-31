import "server-only";
import raw from "@/data/quotes.json";

export type Quote = {
  ai: string; question: string; qUrl: string; week: string; text: string;
  kms: number[]; verdict: "same" | "diff" | null; evidence: string | null; trims: string[];
};
type RawQ = Quote & { entity: string; notes: string[] };
/** GenRank 이름 페이지(/ko-kr/e/slug) — 이 차를 가장 많이 가리킨 이름 */
export type GenPage = { slug: string; name: string; url: string };
/** 결과 화면에 보내는 질문 목록(GenRank 답변에서 모음): 질문마다 AI가 말한 차와 그 차를 말한 답변 수 */
export type AskLite = { slug: string; question: string; qUrl: string; ais: number; answers: number; cars: { key: string; answers: number }[] };
const data = raw as unknown as { weeks: string[]; quotes: Record<string, RawQ[]>; pages: Record<string, GenPage> };

const PER_CAR = 8;

/** 차종마다 화면에 보낼 인용 고르기: 판정 있는 것 → 최신 주 → 숫자 있는 것, 같은 AI·같은 질문은 한 번씩 먼저 */
function pick(qs: RawQ[]): Quote[] {
  const score = (q: RawQ) => [q.verdict ? 1 : 0, q.week, q.kms.length ? 1 : 0] as const;
  const sorted = [...qs].sort((a, b) => {
    const x = score(a), y = score(b);
    return y[0] - x[0] || y[1].localeCompare(x[1]) || y[2] - x[2];
  });
  const first: RawQ[] = [], rest: RawQ[] = [], seen = new Set<string>();
  for (const q of sorted) {
    const k = `${q.ai}|${q.question}`;
    (seen.has(k) ? rest : first).push(q);
    seen.add(k);
  }
  return [...first, ...rest].slice(0, PER_CAR).map(({ ai, question, qUrl, week, text, kms, verdict, evidence, trims }) => ({
    ai, question, qUrl, week, text, kms, verdict, evidence, trims,
  }));
}

export const QUOTES: Record<string, Quote[]> = Object.fromEntries(
  Object.entries(data.quotes).map(([k, v]) => [k, pick(v)]),
);
export const QUOTE_WEEKS = data.weeks;
export const GENRANK_PAGES = data.pages;

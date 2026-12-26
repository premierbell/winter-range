import "server-only";
import raw from "@/data/quotes.json";
import { CATALOG } from "./cars";

/** GenRank가 AI에게 물은 질문 6개 — 질문마다 AI가 말한 차를 모아 영하 7도 인증값과 나란히 본다.
 *  쓰는 것: 최근 4주 AI 답변(quotes.json)의 질문·AI·측정 주·차종. 언급 수는 사실로만 보여 주고 순서에는 쓰지 않는다. */
type RawQ = { ai: string; question: string; qUrl: string; week: string; verdict: "same" | "diff" | null; evidence: string | null };
const data = raw as unknown as { weeks: string[]; quotes: Record<string, RawQ[]> };

// 주소용 이름(질문 문장 → 짧은 영어 이름). 새 질문이 생기면 여기에 더한다.
const SLUG: Record<string, string> = {
  "장거리 주행에 좋은 전기차는?": "long-distance",
  "요즘 살 만한 전기차 추천해 줘": "buy-now",
  "전기 SUV 추천해 줘": "suv",
  "가성비 좋은 전기차는?": "value",
  "수입 전기차 추천해 줘": "imported",
  "도심용 소형 전기차 추천해 줘": "city-small",
};

export type AskCar = {
  key: string;
  answers: number; // 이 질문에 이 차를 말한 답변 수(AI·주 단위)
  ais: string[]; // 말한 AI, 많이 말한 순
  saidKm: number | null; // AI가 말한 숫자 중 공식값과 같다고 사람이 확인한 것(있으면)
};
export type Ask = {
  slug: string;
  question: string;
  qUrl: string;
  answers: number; // 이 질문에서 차를 하나라도 말한 답변 수
  ais: number; // 답한 AI 수
  cars: AskCar[];
};

function build(): Ask[] {
  const known = new Set(CATALOG.cars.map((c) => c.key));
  const byQ = new Map<string, { qUrl: string; all: Set<string>; aiSet: Set<string>; cars: Map<string, { ans: Set<string>; ai: Map<string, number>; said: number[] }> }>();
  for (const [key, qs] of Object.entries(data.quotes)) {
    if (!known.has(key)) continue;
    for (const q of qs) {
      if (!SLUG[q.question]) continue;
      const g = byQ.get(q.question) ?? { qUrl: q.qUrl, all: new Set(), aiSet: new Set(), cars: new Map() };
      byQ.set(q.question, g);
      const ans = `${q.ai}|${q.week}`;
      g.all.add(ans);
      g.aiSet.add(q.ai);
      const c = g.cars.get(key) ?? { ans: new Set(), ai: new Map(), said: [] };
      g.cars.set(key, c);
      if (!c.ans.has(ans)) c.ai.set(q.ai, (c.ai.get(q.ai) ?? 0) + 1);
      c.ans.add(ans);
      const n = q.verdict === "same" ? Number(q.evidence?.match(/원문 (\d+)km/)?.[1]) : NaN;
      if (n > 0) c.said.push(n);
    }
  }
  const asks: Ask[] = [];
  for (const [question, g] of byQ) {
    const cars = [...g.cars.entries()]
      .map(([key, c]) => ({
        key,
        answers: c.ans.size,
        ais: [...c.ai.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a),
        saidKm: c.said.length ? Math.max(...c.said) : null,
      })); // 순서는 화면에서 영하 7도 인증값으로 정한다(언급 수로 줄 세우지 않음)
    asks.push({ slug: SLUG[question], question, qUrl: g.qUrl, answers: g.all.size, ais: g.aiSet.size, cars });
  }
  // 질문 순서: 겨울 주행거리와 가장 가까운 '장거리' 먼저, 나머지는 SLUG 순
  const order = Object.values(SLUG);
  return asks.sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
}

export const ASKS = build();
export const findAsk = (slug: string) => ASKS.find((a) => a.slug === slug);
export const QUOTE_WEEKS_RANGE = data.weeks;

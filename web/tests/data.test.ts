// 저장소에 든 데이터 JSON 점검(매일 자동 갱신 뒤에도 지켜야 할 규칙)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const load = (f: string) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), "utf8"));
const { cars } = load("cars.json");
const { quotes } = load("quotes.json");
const area = load("region_aws.json");

test("모든 트림: 영하 7도 인증값이 있고 상온값보다 작음", () => {
  for (const c of cars) for (const t of c.trims) {
    assert.ok(t.lowKm > 0 && t.lowCityKm > 0 && t.lowHwyKm > 0, `${t.name} 저온값 없음`);
    assert.ok(t.lowKm < t.roomKm, `${t.name}: 저온 ${t.lowKm} ≥ 상온 ${t.roomKm}`);
  }
});

test("AI 답변 인용: 원문 140자 이내(앞뒤 생략표시 … 제외), GenRank 질문 링크·AI·측정 주가 붙어 있음", () => {
  const all = Object.values(quotes).flat() as { text: string; qUrl: string; ai: string; week: string; verdict: string | null }[];
  assert.ok(all.length > 0);
  for (const q of all) {
    const body = q.text.replace(/^…|…$/g, "");
    assert.ok(body.length <= 140, `${body.length}자: ${q.text.slice(0, 30)}…`);
    assert.match(q.qUrl, /^https:\/\/www\.genrank\.com\/ko-kr\/q\//);
    assert.ok(q.ai && /^\d{4}-\d{2}-\d{2}$/.test(q.week));
  }
});

test("인용의 차 키는 모두 차 목록에 있음(처음 보는 이름은 화면에 안 씀)", () => {
  const keys = new Set(cars.map((c: { key: string }) => c.key));
  for (const k of Object.keys(quotes)) assert.ok(keys.has(k), k);
});

test("동네 관측소: 추운 날 수가 0 이상 겨울 날 수(91) 이하", () => {
  let n = 0;
  for (const list of Object.values(area) as { name: string; days: Record<string, number> }[][]) for (const s of list) {
    n++;
    for (const d of Object.values(s.days)) assert.ok(d >= 0 && d <= 91, `${s.name} ${d}일`);
  }
  assert.ok(n > 500, `관측소 ${n}곳`);
});

// 계산 규칙 테스트: node --test (Node 22.18+ 는 TypeScript를 그대로 실행)
import { test } from "node:test";
import assert from "node:assert/strict";
import { chargeEvery, chargePlan, dayRange, winterLows, RESERVE } from "../src/lib/charge.ts";
import { coldDays, hoursMask, DEFAULT_HOURS, type StationWeather } from "../src/lib/weather.ts";

const trim = (name: string, lowKm: number, lowCityKm: number, lowHwyKm: number) => ({ name, lowKm, lowCityKm, lowHwyKm });
const car = { key: "test-ev", trims: [trim("A", 400, 450, 350), trim("B", 300, 330, 260)] } as never;

test("충전 주기 = 영하 7도 인증 × 80% ÷ 하루 거리, 내림", () => {
  assert.equal(RESERVE, 0.8);
  assert.deepEqual(chargeEvery([400], 40), { lo: 8, hi: 8 }); // 400 × 0.8 ÷ 40
  assert.deepEqual(chargeEvery([297], 80), { lo: 2, hi: 2 }); // 2.97 → 2 (반올림하지 않음)
  assert.deepEqual(chargeEvery([300, 400], 40), { lo: 6, hi: 8 }); // 트림이 여럿이면 범위
  assert.equal(dayRange({ lo: 8, hi: 8 }), "8");
  assert.equal(dayRange({ lo: 6, hi: 8 }), "6~8");
});

test("길 종류에 따라 도심·복합·고속도로 저온 인증값을 고름", () => {
  assert.deepEqual(winterLows(car, null, "mix"), [400, 300]);
  assert.deepEqual(winterLows(car, null, "city"), [450, 330]);
  assert.deepEqual(winterLows(car, null, "hwy"), [350, 260]);
  assert.deepEqual(winterLows(car, "B", "mix"), [300]); // 트림을 고르면 그 트림만
});

test("추운 날 세기: 고른 시간대에 한 번이라도 영하 7도 이하였던 날", () => {
  const bit = (...h: number[]) => hoursMask(h);
  const w: StationWeather = {
    stn: 1, name: "t", ht: 0, thresholdC: -7,
    winters: {
      "2025-26": {
        start: "2025-12-01",
        //        출근 8시 추움 | 새벽 3시만 추움 | 추운 시간 없음 | 기록 빠짐
        cold: [bit(8), bit(3), 0, 0],
        miss: [0, 0, 0, bit(7, 8, 9, 18, 19, 20)],
        severe: [0, 0, 0, 0],
      },
    },
  };
  const [commute] = coldDays(w, DEFAULT_HOURS);
  assert.equal(commute.days, 1); // 새벽 3시는 출퇴근 시간이 아님
  assert.equal(commute.missing, 1); // 출퇴근 기록이 빠진 날은 따로 셈
  assert.equal(commute.total, 4);
  const [allDay] = coldDays(w, Array.from({ length: 24 }, (_, h) => h));
  assert.equal(allDay.days, 2);
});

test("chargePlan: 7일 이상 / 3~6일 / 2일 이하 / 1일 미만", () => {
  assert.equal(chargePlan(9).tier, "weekly");
  assert.equal(chargePlan(7).tier, "weekly");
  assert.equal(chargePlan(6).tier, "twice");
  assert.equal(chargePlan(3).tier, "twice");
  assert.equal(chargePlan(2).tier, "home");
  assert.equal(chargePlan(1).tier, "home");
  assert.equal(chargePlan(0).tier, "short");
});

test("기억한 뒤 새로 쌓인 추운 날: seen 다음 날부터 through까지, 고른 시간대만", async () => {
  const { coldSince } = await import("../src/lib/weather.ts");
  const m = hoursMask(DEFAULT_HOURS);
  const now = { stn: 1, winter: "2026-27", start: "2026-12-01", through: "2026-12-05", cold: [m, 0, m, 1 << 12, m], miss: [0, 0, 0, 0, 0], severe: [0, 0, 0, 0, 0] };
  assert.deepEqual(coldSince(now, "2026-12-02", DEFAULT_HOURS), { days: 2, span: 3, from: "2026-12-03", through: "2026-12-05" }); // 12/3 출퇴근 추움, 12/4는 낮 12시만 → 안 셈, 12/5 추움
  assert.equal(coldSince(now, "2026-12-05", DEFAULT_HOURS), null); // 새 기록 없음
  assert.equal(coldSince(now, "2026-11-20", DEFAULT_HOURS)!.span, 5); // 겨울 시작 전에 기억했으면 처음부터
});

test("AI가 말한 차 목록: 차마다 영하 7도 인증이 가장 긴 트림을 씀", async () => {
  const { bestTrim } = await import("../src/lib/charge.ts");
  const c = { key: "t", trims: [{ name: "A", lowKm: 300, lowCityKm: 360, lowHwyKm: 250, roomKm: 420 }, { name: "B", lowKm: 340, lowCityKm: 350, lowHwyKm: 300, roomKm: 450 }] } as never;
  assert.deepEqual(bestTrim(c, "mix"), { name: "B", low: 340, room: 450 });
  assert.deepEqual(bestTrim(c, "city"), { name: "A", low: 360, room: 420 }); // 도심은 A가 더 김
});

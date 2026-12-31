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

test("길 배터리: 고속도로·도시고속화도로는 고속, 막히면(45km/h 미만) 도심", async () => {
  const { isHwy, toSegs, tripUse, makeup } = await import("../src/lib/trip.ts");
  assert.equal(isHwy("서울양양고속도로", 90), true);
  assert.equal(isHwy("올림픽대로", 70), true);
  assert.equal(isHwy("올림픽대로", 25), false); // 정체
  assert.equal(isHwy("삼일대로", 60), false);
  const segs = toSegs([
    { name: "서울양양고속도로", distance: 120000, duration: 3600, traffic_speed: 100, vertexes: [127, 37.6, 128, 37.6] },
    { name: "강릉대로", distance: 8000, duration: 1800, traffic_speed: 40, vertexes: [128.8, 37.7, 128.85, 37.7] },
    { name: "강릉대로", distance: 22000, duration: 0, traffic_speed: 40, vertexes: [128.85, 37.7] },
  ]);
  assert.equal(segs.length, 12 + 1 + 3); // 120km → 10km씩 12조각, 8km → 1, 22km → 3
  assert.equal(segs[6].at, 30); // 고속도로 7번째 조각은 출발 30분 뒤
  assert.equal(segs[12].at, 60); // 강릉대로는 출발 60분 뒤
  assert.ok(segs[0].lng < segs[11].lng); // 조각마다 가운데 점이 길을 따라 이동
  const t = { lowHwyKm: 400, lowCityKm: 300, roomKm: 500 };
  const all = tripUse(segs, t); // 예보 없음: 상온 ~ 영하 7도
  assert.ok(Math.abs(all.hi - (120 / 400 + 30 / 300)) < 1e-12); // 0.4
  assert.ok(Math.abs(all.lo - 150 / 500) < 1e-12); // 0.3
  const part = tripUse(segs, t, (s) => s.hwy); // 고속도로 구간만 영하 7도 이하 예보
  assert.ok(Math.abs(part.coldKm - 120) < 1e-9);
  assert.ok(Math.abs(part.lo - (120 / 400 + 30 / 500)) < 1e-12);
  assert.ok(Math.abs(part.hi - all.hi) < 1e-12);
  const m = makeup(segs);
  assert.ok(Math.abs(m.km - 150) < 1e-9 && Math.abs(m.hwyKm - 120) < 1e-9 && m.slowKm === 0);
});

test("기상청 격자: 서울시청은 (60,127), 바닷가 빈 칸은 옆 칸으로", async () => {
  const { toGrid, sample, NX, NY } = await import("../src/lib/kmaGrid.ts");
  assert.deepEqual(toGrid(37.5665, 126.978), { x: 60, y: 127 });
  const g: (number | null)[] = new Array(NX * NY).fill(null);
  g[(127 - 1) * NX + (61 - 1)] = -9; // 서울시청 바로 동쪽 칸만 값
  assert.equal(sample(g, 37.5665, 126.978), -9);
  g[(127 - 1) * NX + (60 - 1)] = -12;
  assert.equal(sample(g, 37.5665, 126.978), -12);
  assert.equal(sample(new Array(NX * NY).fill(null), 37.5665, 126.978), null);
});

test("단기예보 발표 시각: 20분 지난 가장 최근 발표, 다음 후보는 3시간 전", async () => {
  const { issues } = await import("../src/lib/forecast.ts");
  assert.deepEqual(issues(Date.parse("2026-12-31T08:10:00Z")), ["2026123114", "2026123111"]); // 17:10 KST
  assert.deepEqual(issues(Date.parse("2026-12-31T08:30:00Z")), ["2026123117", "2026123114"]); // 17:30 KST
  assert.deepEqual(issues(Date.parse("2026-12-31T16:30:00Z")), ["2026123123", "2026123120"]); // 1:30 KST 다음날
});

test("줄인 격자: 첫 줄 발표 시각, 칸마다 chr(기온+80), 바다 '!'", async () => {
  const { parsePacked, NX, NY } = await import("../src/lib/kmaGrid.ts");
  const body = "!".repeat(NX * NY - 3) + String.fromCharCode(-12 + 80, 0 + 80, 5 + 80);
  const r = parsePacked(`2026123117\n${body}`);
  assert.equal(r?.tmfc, "2026123117");
  assert.deepEqual(r?.grid.slice(-4), [null, -12, 0, 5]);
  assert.equal(parsePacked("2026123117\n!!!"), null); // 길이가 다르면 버림
  assert.equal(parsePacked("<html>504</html>"), null);
});

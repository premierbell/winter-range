// 결과 공유 주소 테스트
import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, encode } from "../src/lib/share.ts";

const cars = [
  { key: "kia-ev3", trims: [{ name: "EV3 스탠다드" }, { name: "EV3 롱레인지" }] },
  { key: "hyundai-ioniq5", trims: [{ name: "아이오닉5 기본형" }] },
  { key: "tesla-model-y", trims: [] },
  { key: "kia-ev6", trims: [] },
] as never[];
const regions = [{ code: "51150", sido: "강원특별자치도", name: "강릉시" }] as never[];

test("주소로 만들고 다시 읽으면 같은 결과(트림·관측소 포함)", () => {
  const picks = [{ key: "kia-ev3", trim: "EV3 롱레인지" }, { key: "hyundai-ioniq5", trim: null }];
  const qs = encode(picks, cars, regions[0], 80, "hwy", 105);
  assert.equal(qs, "cars=kia-ev3.1,hyundai-ioniq5&region=51150&km=80&road=hwy&stn=105");
  const back = decode(new URLSearchParams(qs), cars, regions);
  assert.deepEqual(back.picks, picks);
  assert.equal(back.km, 80);
  assert.equal(back.road, "hwy");
  assert.equal(back.stn, 105);
});

test("주소에는 위치 좌표가 들어가지 않음", () => {
  const qs = encode([{ key: "kia-ev3", trim: null }], cars, regions[0], 40, "mix", 105);
  assert.deepEqual([...new URLSearchParams(qs).keys()].sort(), ["cars", "km", "region", "stn"]);
});

test("잘못된 주소는 버림: 없는 차·중복·4대째·범위 밖 거리", () => {
  const sp = new URLSearchParams("cars=kia-ev3,nope,kia-ev3,hyundai-ioniq5,tesla-model-y,kia-ev6&km=5000&road=x&stn=-1");
  const s = decode(sp, cars, regions);
  // 앞 3개 토큰(kia-ev3, nope, kia-ev3)만 보고, 없는 차와 중복은 뺌
  assert.deepEqual(s.picks.map((p) => p.key), ["kia-ev3"]);
  assert.equal(s.km, null);
  assert.equal(s.road, "mix");
  assert.equal(s.stn, null);
  assert.equal(s.region, null);
});

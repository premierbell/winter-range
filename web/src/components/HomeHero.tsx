import "server-only";
import Link from "next/link";
import zumunjin from "../../public/weather/aws/523.json";
import gangneung from "../../public/weather/aws/105.json";
import { CATALOG } from "@/lib/cars";
import { GENRANK_PAGES, QUOTES } from "@/lib/quotes";
import { RESERVE, bestTrim, chargeEvery, chargePlan, dayRange, winterLows } from "@/lib/charge";
import { QUOTE_WEEKS_RANGE, findAsk } from "@/lib/asks";
import { DEFAULT_HOURS, hoursMask, type StationWeather } from "@/lib/weather";
import { shortWeek } from "@/lib/format";
import { KMA_AWS } from "@/lib/source";

/** 첫 화면 = 기본값을 넣은 결과(입력 전에도 답이 보이게). 아래 '내 차·동네로 계산하기'로 바꾼다.
 *  기본값: 강원 강릉시 주문진읍 · 현대 아이오닉 6 · 하루 40km (같은 시 안에서 추운 날 차이가 큰 예) */
const EX = { car: "hyundai-ioniq6", region: "51150", km: 40, stn: 523 };
const WINTER = "2025-26";

type Cal = { name: string; days: number; cells: boolean[]; start: string };
function calOf(w: StationWeather, name: string): Cal {
  const v = w.winters[WINTER];
  const m = hoursMask(DEFAULT_HOURS);
  const cells = v.cold.map((c) => (c & m) !== 0);
  return { name, days: cells.filter(Boolean).length, cells, start: v.start };
}

/** 지난겨울 90일을 주(세로 7칸) × 13주로. 칠한 칸 = 출퇴근 시간에 영하 7도 이하 */
function Calendar({ c, strong }: { c: Cal; strong?: boolean }) {
  const lead = (new Date(`${c.start}T00:00:00Z`).getUTCDay() + 6) % 7; // 월요일 = 0
  const slots: (boolean | null)[] = [...Array(lead).fill(null), ...c.cells];
  const cols = Math.ceil(slots.length / 7);
  return (
    <figure className="flex flex-col gap-1.5">
      <figcaption className="flex items-baseline gap-2">
        <span className={`text-[34px] leading-none font-black tabular-nums ${strong ? "text-cold" : "text-ink"}`}>{c.days}일</span>
        <span className="text-[14px] font-medium">{c.name}</span>
      </figcaption>
      <div
        role="img"
        aria-label={`${c.name}: 지난겨울 90일 중 출퇴근 시간 영하 7도 이하 ${c.days}일`}
        className="grid w-fit grid-flow-col grid-rows-7 gap-[2px]"
        style={{ gridTemplateColumns: `repeat(${cols}, 10px)` }}
      >
        {slots.map((x, i) => (
          <span
            key={i}
            className={`size-[10px] ${x === null ? "" : x ? (strong ? "bg-cold" : "bg-ink") : "bg-line"}`}
          />
        ))}
      </div>
      <span className="flex justify-between text-[11px] text-faint" style={{ width: cols * 12 - 2 }}>
        <span>12월</span><span>1월</span><span>2월</span>
      </span>
    </figure>
  );
}

export default function HomeHero() {
  const car = CATALOG.cars.find((c) => c.key === EX.car);
  if (!car) return null;
  const lows = winterLows(car, null, "mix");
  const every = chargeEvery(lows, EX.km);
  const plan = chargePlan(every.lo);
  const said = (QUOTES[EX.car] ?? []).find((q) => q.verdict === "same");
  const gp = GENRANK_PAGES[EX.car];
  const here = calOf(zumunjin as unknown as StationWeather, "주문진읍");
  const city = calOf(gangneung as unknown as StationWeather, "강릉 시내");
  const href = `/?cars=${EX.car}&region=${EX.region}&km=${EX.km}&stn=${EX.stn}#result`;
  const saidKm = said ? (said.kms.includes(562) ? 562 : Math.max(...said.kms)) : null;
  // 같은 계산을 AI가 '장거리' 질문에 말한 차 전부에(GenRank 답변 → 차 목록)
  const ask = findAsk("long-distance");
  const askCars = (ask?.cars ?? []).flatMap((c) => {
    const x = CATALOG.cars.find((y) => y.key === c.key);
    return x && x.trims.length ? [{ key: c.key, every: Math.floor((bestTrim(x, "mix").low * RESERVE) / EX.km) }] : [];
  });
  const weekly = askCars.filter((c) => chargePlan(c.every).tier === "weekly").length;
  const exIn = askCars.some((c) => c.key === EX.car);

  return (
    <section aria-labelledby="hero-title" className="flex flex-col gap-5">
      <div>
        <h1 id="hero-title" className="text-[26px] leading-tight font-bold sm:text-[32px]">우리 동네 겨울엔 며칠에 한 번 충전할까?</h1>
        <p className="mt-1.5 text-[15px] leading-relaxed text-sub">
          전기차 <strong className="text-ink">영하 7도 인증 주행거리</strong>와 우리 동네 <strong className="text-ink">기상청 관측 기록</strong>으로 계산해요. 아래는 예시 조건이에요.
        </p>
      </div>

      {/* 기차표처럼 한 줄: 예시 조건 표시(누르는 곳 아님) */}
      <dl className="grid grid-cols-[1.4fr_1.4fr_0.8fr] border-y-2 border-ink text-[15px]">
        {[
          ["차", car.name],
          ["사는 곳", "강릉시 주문진읍"],
          ["하루", `${EX.km}km`],
        ].map(([k, v], i) => (
          <div key={k} className={`flex min-h-14 flex-col justify-center px-2.5 py-2 ${i ? "border-l border-dashed border-faint/60" : ""}`}>
            <dt className="text-[12px] text-sub">{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
      </dl>

      <div>
        <p className="text-[14px] text-sub">영하 7도인 날, 하루 {EX.km}km면</p>
        <p className="mt-0.5 text-[44px] leading-none font-black tracking-tight text-cold tabular-nums sm:text-[56px]">
          {dayRange(every)}일에 한 번
        </p>
        <p className="mt-2 text-[18px] font-bold">→ {plan.title}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-sub">
          {saidKm && said && (
            <>
              AI가 말한 {saidKm}km는 상온 인증값이에요({said.ai} · {shortWeek(said.week)} 주 ·{" "}
              <a href={said.qUrl} className="underline underline-offset-2">GenRank 원문</a>). 영하 7도 인증은{" "}
            </>
          )}
          <strong className="text-ink">{Math.min(...lows)}~{Math.max(...lows)}km</strong>(국립환경과학원, 트림별)
          {saidKm ? "예요." : "."} 20%를 남긴다고 보고 ÷ 하루 거리.
        </p>
      </div>

      {/* 두 가지 질문으로 들어가는 입구: 평소 충전 주기(계산기) / 갈 곳까지 배터리(따로 열리는 /trip) */}
      <nav aria-label="무엇이 궁금해요?" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <a href="#pick-title" className="flex min-h-[76px] items-center justify-between gap-3 rounded-md bg-ink px-4 py-3 text-white hover:bg-ink/90">
          <span>
            <span className="block text-[16px] font-bold">평소 며칠에 한 번 충전할까?</span>
            <span className="text-[13px] text-white/75">내 차·사는 동네·하루 거리로</span>
          </span>
          <span aria-hidden className="text-[20px]">↓</span>
        </a>
        <Link href={`/trip?car=${EX.car}`} className="flex min-h-[76px] items-center justify-between gap-3 rounded-md border-2 border-ink px-4 py-3 hover:bg-line/40">
          <span>
            <span className="block text-[16px] font-bold">목적지까지 배터리 몇 % 쓸까?</span>
            <span className="text-[13px] text-sub">출발지·도착지·출발 시각 예보 기온으로</span>
          </span>
          <span aria-hidden className="text-[20px]">›</span>
        </Link>
      </nav>

      {ask && askCars.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          <h2 className="text-[17px] font-bold">AI가 추천한 차들로 다시 세면</h2>
          <p className="text-[15px] leading-relaxed">
            AI에게 <a href={ask.qUrl} className="underline underline-offset-2">&ldquo;{ask.question}&rdquo;</a>라고 물었을 때 AI {ask.ais}곳이 말한 전기차 {askCars.length}대 중,
            영하 7도인 날 하루 {EX.km}km에 <strong className="text-cold">주 1회 충전으로 되는 차는 {weekly}대</strong>예요{exIn ? `(${car.name} 포함)` : ""}.
          </p>
          <p className="text-[13px] text-sub">
            차마다 영하 7도 인증이 가장 긴 트림 기준 · AI 답변: GenRank.com {shortWeek(QUOTE_WEEKS_RANGE[0])}~{shortWeek(QUOTE_WEEKS_RANGE.at(-1)!)} 주 측정 ·{" "}
            <Link href="/ask/long-distance" className="underline underline-offset-2">{askCars.length}대 모두 보기</Link>
          </p>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <h2 className="text-[17px] font-bold">같은 강릉시인데, 추운 날은 3배 가까이 달라요</h2>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Calendar c={here} strong />
          <Calendar c={city} />
        </div>
        <p className="text-[13px] leading-relaxed text-sub">
          지난겨울(25.12~26.2) 출퇴근 시간(7–9시, 18–20시)에 한 번이라도 영하 7도 이하였던 날을 칠했어요. 시·군·구 대표 관측소만 보면 7일이지만 바닷가 주문진은 20일이에요. 그래서 읍·면·동 관측소(전국 737곳)까지 골라 계산해요.
        </p>
        <p className="text-[11px] text-faint">{KMA_AWS}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {/* 전체 새로 불러오기: 사이트 안 이동이면 상태째 남은 계산기가 주소를 다시 읽지 않는다 */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href={href} className="inline-flex h-12 items-center border-2 border-ink px-4 text-[15px] font-semibold">
          이 예시 결과 자세히
        </a>
      </div>
      <p className="-mt-2 text-[13px] text-sub">
        따로 열리는 페이지: <Link href={`/car/${EX.car}`} className="underline underline-offset-2">{car.name} 겨울 주행거리</Link> ·{" "}
        <Link href={`/region/${EX.region}`} className="underline underline-offset-2">강릉시 추운 날</Link>
        {gp && <> · <a href={gp.url} className="underline underline-offset-2">GenRank의 {gp.name} 페이지</a></>}
      </p>
    </section>
  );
}

import "server-only";
import Link from "next/link";
import area from "@/data/region_aws.json";
import { CATALOG } from "@/lib/cars";
import { GENRANK_PAGES, QUOTES } from "@/lib/quotes";
import { ASKS } from "@/lib/asks";
import { chargeEvery, chargePlan, dayRange, winterLows } from "@/lib/charge";
import { shortWeek } from "@/lib/format";

/** 첫 화면에 미리 계산해 둔 예시 결과(정적 HTML) — 입력 전에도 '무엇이 나오는지' 보이게.
 *  예: 강릉시 주문진읍 · 현대 아이오닉 6 · 하루 40km (README 휴대폰 화면과 같은 동네) */
const EX = { car: "hyundai-ioniq6", region: "51150", km: 40, stn: 523, city: 105 };

type St = { stn: number; name: string; days: Record<string, number>; full: Record<string, boolean> };

export default function HomeExample() {
  const car = CATALOG.cars.find((c) => c.key === EX.car);
  const list = (area as unknown as Record<string, St[]>)[EX.region] ?? [];
  const here = list.find((s) => s.stn === EX.stn);
  const city = list.find((s) => s.stn === EX.city);
  if (!car || !here || !city) return null;
  const last = Object.keys(here.days).sort().at(-1)!;
  const lows = winterLows(car, null, "mix");
  const every = chargeEvery(lows, EX.km);
  const plan = chargePlan(every.lo);
  const gp = GENRANK_PAGES[EX.car];
  const said = (QUOTES[EX.car] ?? []).find((q) => q.verdict === "same");
  const href = `/?cars=${EX.car}&region=${EX.region}&km=${EX.km}&stn=${EX.stn}#result`;

  const long = ASKS.find((a) => a.slug === "long-distance");
  const best = long?.cars.flatMap((c) => {
    const x = CATALOG.cars.find((k) => k.key === c.key);
    return x && x.trims.length ? [Math.max(...x.trims.map((t) => t.lowKm))] : [];
  }) ?? [];
  const under = best.filter((x) => x < 400).length;

  return (
    <section aria-labelledby="example-title" className="flex flex-col gap-3 rounded-3xl bg-card p-5 sm:p-6">
      <h2 id="example-title" className="text-[17px] font-bold">예를 들면 이렇게 나와요</h2>
      <p className="text-[13px] text-sub">
        {car.name} · 강원 강릉시 주문진읍 · 하루 {EX.km}km
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
        {said && (
          <>
            <dt className="text-sub">AI가 말한 주행거리</dt>
            <dd>
              {said.kms.includes(562) ? "562km" : `${Math.max(...said.kms)}km`}{" "}
              <span className="text-[12px] text-sub">= 상온 인증값</span>{" "}
              <span className="text-[12px] text-sub">
                ({said.ai} · {shortWeek(said.week)} 주 ·{" "}
                <a href={said.qUrl} className="underline underline-offset-2">GenRank 원문</a>)
              </span>
            </dd>
          </>
        )}
        <dt className="text-sub">영하 7도 인증</dt>
        <dd>
          {Math.min(...lows)}~{Math.max(...lows)}km <span className="text-[12px] text-sub">(국립환경과학원, 트림별)</span>
        </dd>
        <dt className="text-sub">추운 날 충전</dt>
        <dd>
          <strong>{dayRange(every)}일에 한 번</strong> → {plan.title}
        </dd>
        <dt className="text-sub">지난겨울 추운 날</dt>
        <dd>
          출퇴근 시간 영하 7도 이하 <strong>주문진읍 {here.days[last]}일</strong> · 같은 시 강릉 시내 {city.days[last]}일
          <span className="block text-[12px] text-sub">기상청 동네 관측소 기록(재가공)</span>
        </dd>
      </dl>
      <p className="text-[13px] text-sub">
        따로 열리는 페이지:{" "}
        <Link href={`/car/${EX.car}`} className="underline underline-offset-2">{car.name} 겨울 주행거리</Link> ·{" "}
        <Link href={`/region/${EX.region}`} className="underline underline-offset-2">강릉시 추운 날</Link>
        {gp && (
          <>
            {" "}· <a href={gp.url} className="underline underline-offset-2">GenRank의 {gp.name} 페이지</a>
          </>
        )}
      </p>
      {/* 전체 새로 불러오기: 사이트 안 이동이면 Next가 상태째 남은 첫 화면 계산기를 다시 써서 주소를 안 읽는다 */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href={href} className="inline-flex h-11 w-fit items-center rounded-xl bg-ink px-4 text-[14px] font-semibold text-white">
        이 예시 결과 열어 보기 ›
      </a>
      {long && under > 0 && (
        <p className="mt-1 border-t border-line pt-3 text-[14px] leading-relaxed">
          AI에게 &ldquo;{long.question}&rdquo;라고 물으면 나온 {best.length}대 중{" "}
          <strong>{under}대는 가장 긴 트림도 영하 7도 인증이 400km가 안 돼요.</strong>{" "}
          <Link href="/ask/long-distance" className="text-brand underline underline-offset-2">질문별로 보기 ›</Link>
          <span className="block text-[12px] text-sub">
            AI 답변: GenRank {shortWeek(CATALOG.weeks[0])}~{shortWeek(CATALOG.latestWeek)} 주 측정 ·{" "}
            <a href={long.qUrl} className="underline underline-offset-2">이 질문의 GenRank 답변</a>
          </span>
        </p>
      )}
    </section>
  );
}

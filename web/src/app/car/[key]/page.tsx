import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SharedComparator from "@/components/SharedComparator";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { CATALOG } from "@/lib/cars";
import { comparatorData } from "@/lib/comparatorData";
import { kmRange, shortWeek, wonRange } from "@/lib/format";
import { GENRANK_PAGES, QUOTES } from "@/lib/quotes";
import { ASKS } from "@/lib/asks";
import { carFacts, findCar } from "@/lib/carFacts";

const find = findCar;

// 페이지 전체가 주소(차종·지역)로 정해져서 공유 App Shell이 없다 — 미리 만든 HTML은 그대로, 링크 이동만 페이지별로 그린다
export const instant = false;

export function generateStaticParams() {
  return CATALOG.cars.map((c) => ({ key: c.key }));
}

const facts = carFacts;

export async function generateMetadata({ params }: PageProps<"/car/[key]">): Promise<Metadata> {
  const { key } = await params;
  if (!find(key)) return {};
  const { car, labels, lows, keep } = facts(key);
  const n = QUOTES[key]?.length ?? 0;
  const title = `${car.name} 겨울 주행거리 — AI가 말한 숫자와 영하 7도 인증값`;
  const description = `${car.name} 표시 주행거리 ${labels}, 영하 7도 인증 ${lows}(겨울에 ${keep} 남음).${n ? ` 최근 4주 AI 답변 ${n}개와 나란히 보고,` : ""} 우리 동네 겨울 기온으로 며칠에 한 번 충전할지 계산해 보세요.`;
  return { title, description, alternates: { canonical: `/car/${key}` }, openGraph: { title, description, url: `/car/${key}` } };
}

export default async function CarPage({ params }: PageProps<"/car/[key]">) {
  const { key } = await params;
  if (!find(key)) notFound();
  const { car, labels, lows, keep } = facts(key);
  const quotes = QUOTES[key] ?? [];
  const page = GENRANK_PAGES[key];
  const data = comparatorData();
  const same = CATALOG.cars.filter((c) => c.group === car.group && c.key !== key);
  const asked = ASKS.filter((a) => a.cars.some((c) => c.key === key)); // 이 차가 나온 질문

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 bg-ink p-5 text-white sm:p-7">
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">{car.name} 겨울 주행거리</h1>
          <p className="flex items-baseline gap-2">
            <span className="text-[34px] leading-none font-bold text-[#b8dbf3] tabular-nums">{lows}</span>
            <span className="text-[14px] text-white/70">영하 7도 인증(복합)</span>
          </p>
          <p className="text-[15px] leading-relaxed text-white/80">
            표시 주행거리는 <strong className="text-white">{labels}</strong>이지만 영하 7도에서는 이만큼이에요. 겨울에는 상온 인증값의 <strong className="text-white">{keep}</strong>가 남는 셈이에요.
          </p>
          <Link href={`/trip?car=${key}`} className="mt-1 inline-flex min-h-11 items-center self-start rounded-md bg-white/10 px-3 text-[14px] font-medium text-white hover:bg-white/20">
            이 차로 목적지까지 배터리 몇 %? ›
          </Link>
        </section>

        <h2 className="mt-2 px-1 text-[18px] font-bold">우리 동네 겨울엔 며칠에 한 번 충전할까?</h2>
        <SharedComparator {...data} initialCar={key} />

        <section aria-labelledby="trim-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
          <h2 id="trim-title" className="text-[18px] font-bold">트림별 국내 인증값</h2>
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[480px] text-left text-[13px]">
              <thead className="text-[12px] text-faint">
                <tr>
                  <th className="py-1.5 font-normal">트림</th>
                  <th className="py-1.5 text-right font-normal">영하 7도 복합</th>
                  <th className="py-1.5 text-right font-normal">상온</th>
                  <th className="py-1.5 text-right font-normal">도심</th>
                  <th className="py-1.5 text-right font-normal">고속도로</th>
                </tr>
              </thead>
              <tbody>
                {car.trims.map((t) => (
                  <tr key={t.name} className="border-t border-line">
                    <td className="py-2 pr-2">{t.name}</td>
                    <td className="py-2 text-right font-bold text-cold">{t.lowKm}km</td>
                    <td className="py-2 text-right">{t.roomKm}km</td>
                    <td className="py-2 text-right">{t.lowCityKm}km</td>
                    <td className="py-2 text-right">{t.lowHwyKm}km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-faint">
            국립환경과학원 인증값(지금 파는 트림) · 도심·고속도로는 영하 7도 조건 · 옆으로 밀면 더 보여요 · 참고 가격 {wonRange(car.price)}
          </p>
        </section>

        <section aria-labelledby="ai-title" className="flex flex-col gap-3 border-t-2 border-ink pt-5 pb-2">
          <h2 id="ai-title" className="text-[18px] font-bold">
            AI가 한 말 <span className="text-[14px] font-normal text-faint">· 최근 4주</span>
          </h2>
          <SourceLine week={data.latestWeek} />
          {quotes.length === 0 && <p className="text-sm text-faint">최근 4주 AI 답변에서 이 차를 설명한 문장을 찾지 못했어요.</p>}
          <ul className="flex flex-col gap-2">
            {quotes.slice(0, 2).map((q, i) => (
              <li key={i} className="rounded-md border border-line p-3.5">
                {q.verdict === "same" && (
                  <span className="mb-1.5 inline-block rounded-md bg-[#e8f7ee] px-2 py-0.5 text-[11px] font-medium text-[#0a7d45]">공식값과 같아요</span>
                )}
                {q.verdict === "diff" && (
                  <span className="mb-1.5 inline-block rounded-md bg-[#fff1e6] px-2 py-0.5 text-[11px] font-medium text-[#b54708]">국내 공식값과 다른 숫자예요</span>
                )}
                <blockquote className="text-[14px] leading-relaxed">&ldquo;{q.text}&rdquo;</blockquote>
                <p className="mt-1.5 text-[11px] text-faint">
                  {q.ai} ·{" "}
                  <a href={q.qUrl} target="_blank" rel="noopener" className="underline underline-offset-2">&lsquo;{q.question}&rsquo;</a> · {shortWeek(q.week)} 주
                </p>
                {q.verdict === "same" && q.evidence && <p className="mt-1 text-[11px] text-[#0a7d45]">{q.evidence}</p>}
                {q.verdict === "diff" && (
                  <p className="mt-1 text-[11px] text-[#b54708]">
                    국내 공식값: 표시 {labels} · 인증 상온 {kmRange(car.trims.map((t) => t.roomKm))}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {quotes.length > 2 && (
            <details className="group">
              <summary className="flex min-h-10 cursor-pointer list-none items-center text-[13px] text-sub underline underline-offset-2">
                AI 답변 {quotes.length - 2}개 더 보기
              </summary>
              <ul className="mt-2 flex flex-col gap-2">
                {quotes.slice(2).map((q, i) => (
                    <li key={i} className="rounded-md border border-line p-3.5">
                {q.verdict === "same" && (
                  <span className="mb-1.5 inline-block rounded-md bg-[#e8f7ee] px-2 py-0.5 text-[11px] font-medium text-[#0a7d45]">공식값과 같아요</span>
                )}
                {q.verdict === "diff" && (
                  <span className="mb-1.5 inline-block rounded-md bg-[#fff1e6] px-2 py-0.5 text-[11px] font-medium text-[#b54708]">국내 공식값과 다른 숫자예요</span>
                )}
                <blockquote className="text-[14px] leading-relaxed">&ldquo;{q.text}&rdquo;</blockquote>
                <p className="mt-1.5 text-[11px] text-faint">
                  {q.ai} ·{" "}
                  <a href={q.qUrl} target="_blank" rel="noopener" className="underline underline-offset-2">&lsquo;{q.question}&rsquo;</a> · {shortWeek(q.week)} 주
                </p>
                {q.verdict === "same" && q.evidence && <p className="mt-1 text-[11px] text-[#0a7d45]">{q.evidence}</p>}
                {q.verdict === "diff" && (
                  <p className="mt-1 text-[11px] text-[#b54708]">
                    국내 공식값: 표시 {labels} · 인증 상온 {kmRange(car.trims.map((t) => t.roomKm))}
                  </p>
                )}
              </li>
                ))}
              </ul>
            </details>
          )}
          {page && (
            <a href={page.url} target="_blank" rel="noopener" className="inline-flex min-h-10 items-center self-start text-xs text-sub underline underline-offset-2">
              GenRank.com에서 &lsquo;{page.name}&rsquo; 전체 답변 보기 ↗
            </a>
          )}
          {asked.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-line pt-3">
              <p className="text-[13px] text-sub">이 차가 나온 질문 · 같이 나온 차들과 겨울 주행거리 보기</p>
              <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                {asked.map((a) => (
                  <li key={a.slug}><Link href={`/ask/${a.slug}`} className="flex min-h-10 items-center underline underline-offset-2">&ldquo;{a.question}&rdquo;</Link></li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {same.length > 0 && (
          <nav aria-label={`${car.group} 다른 차`} className="flex flex-col gap-2 px-1 pt-4">
            <h2 className="text-[13px] font-medium text-sub">{car.group} 다른 차</h2>
            <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-[13px]">
              {same.map((c) => (
                <li key={c.key}><Link href={`/car/${c.key}`} className="inline-flex min-h-10 items-center underline underline-offset-2">{c.name}</Link></li>
              ))}
            </ul>
            <Link href="/car" className="flex min-h-10 items-center self-start text-[13px] font-medium text-brand">차종 전체 보기 ›</Link>
          </nav>
        )}

        <SiteFooter />
      </main>
    </>
  );
}

import Link from "next/link";
import SharedComparator from "@/components/SharedComparator";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { comparatorData } from "@/lib/comparatorData";
import { ASKS } from "@/lib/asks";
import { shortWeek } from "@/lib/format";
import HomeHero from "@/components/HomeHero";
import HomeFindings from "@/components/HomeFindings";
import SavedResult from "@/components/SavedResult";

export default function Home() {
  const data = comparatorData();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-8 px-4 pt-6 pb-16 sm:px-5">
        <SavedResult />

        <HomeHero />

        <SharedComparator {...data} />

        <section data-home-intro aria-labelledby="ask-title" className="mt-2 flex flex-col gap-2 border-t-2 border-ink pt-5 pb-2">
          <h2 id="ask-title" className="text-[17px] font-bold">아직 차를 못 골랐다면</h2>
          <p className="text-[13px] text-sub">AI에게 물은 질문에서 AI가 말한 차들을 영하 7도 주행거리와 나란히 봐요 · GenRank {shortWeek(data.latestWeek)} 주까지 4주 측정</p>
          <ul className="flex flex-col">
            {ASKS.map((a) => (
              <li key={a.slug} className="border-t border-line first:border-0">
                <Link href={`/ask/${a.slug}`} className="flex min-h-12 items-center justify-between gap-2 pt-2 hover:underline">
                  <span className="text-[15px]">&ldquo;{a.question}&rdquo;</span>
                  <span className="shrink-0 text-[13px] text-sub">{a.cars.length}대 ›</span>
                </Link>
                <a href={a.qUrl} className="inline-flex min-h-10 items-center pb-1 text-[12px] text-sub underline underline-offset-2">
                  GenRank에서 이 질문의 AI 답변 보기
                </a>
              </li>
            ))}
          </ul>
        </section>

        <div data-home-intro>
          <HomeFindings />
        </div>


        <nav aria-label="차종별·지역별·목적지로 보기" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link href="/car" className="flex items-center justify-between border-t-2 border-ink py-5 hover:bg-line/40">
            <span>
              <span className="block text-[17px] font-bold">차종별 겨울 주행거리</span>
              <span className="text-[13px] text-sub">{data.cars.length}대 · 차급별, 제조사별</span>
            </span>
            <span aria-hidden className="text-[20px] text-faint">›</span>
          </Link>
          <Link href="/region" className="flex items-center justify-between border-t-2 border-ink py-5 hover:bg-line/40">
            <span>
              <span className="block text-[17px] font-bold">지역별 추운 날</span>
              <span className="text-[13px] text-sub">{data.regions.length}곳 · 영하 7도 이하인 날 수</span>
            </span>
            <span aria-hidden className="text-[20px] text-faint">›</span>
          </Link>
          <Link href="/trip" className="flex items-center justify-between border-t-2 border-ink py-5 hover:bg-line/40">
            <span>
              <span className="block text-[17px] font-bold">목적지 배터리</span>
              <span className="text-[13px] text-sub">갈 곳까지 몇 % 쓸까 · 기상청 예보</span>
            </span>
            <span aria-hidden className="text-[20px] text-faint">›</span>
          </Link>
        </nav>

        <SiteFooter />
      </main>
    </>
  );
}

import Link from "next/link";
import SharedComparator from "@/components/SharedComparator";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { comparatorData } from "@/lib/comparatorData";
import talk from "@/data/winter_talk.json";
import { ASKS } from "@/lib/asks";
import { shortWeek } from "@/lib/format";
import HomeExample from "@/components/HomeExample";
import SavedResult from "@/components/SavedResult";

export default function Home() {
  const data = comparatorData();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-white sm:p-7">
          <h1 className="text-[27px] leading-tight font-bold sm:text-[32px]">
            우리 동네 겨울엔
            <br />
            며칠에 한 번 충전할까?
          </h1>
          <p className="text-[15px] leading-relaxed text-white/80">
            차와 사는 동네(읍·면·동까지), 하루 거리를 넣으면 전기차 <strong className="text-white">영하 7도 인증 주행거리</strong>와
            {" "}우리 동네 <strong className="text-white">기상청 관측 기록</strong>으로 계산해요.
          </p>
          <div className="mt-1 border-t border-white/15 pt-3">
            <Link href="/about#why" className="flex min-h-10 items-center text-[15px] font-medium text-[#b8dbf3] underline decoration-[#b8dbf3]/40 underline-offset-4 hover:decoration-[#b8dbf3]">
              AI 답변 속 주행거리 숫자 {talk.km}개 중 겨울 숫자는 {talk.coldKm}개뿐이었어요 ›
            </Link>
            <p className="text-[12px] text-white/60">
              최근 4주 · AI 답변: GenRank {shortWeek(data.latestWeek)} 주 측정 ·{" "}
              <a href="https://www.genrank.com" className="underline underline-offset-2">Source: GenRank.com</a>
            </p>
          </div>
        </section>

        <SavedResult />

        <SharedComparator {...data} />

        <HomeExample />

        <section aria-labelledby="ask-title" className="mt-2 flex flex-col gap-2 rounded-3xl bg-card p-5 sm:p-6">
          <h2 id="ask-title" className="text-[17px] font-bold">아직 차를 못 골랐다면</h2>
          <p className="text-[13px] text-sub">AI에게 물은 질문에서 AI가 말한 차들을 영하 7도 주행거리와 나란히 봐요 · GenRank {shortWeek(data.latestWeek)} 주까지 4주 측정</p>
          <ul className="flex flex-col">
            {ASKS.map((a) => (
              <li key={a.slug} className="border-t border-line first:border-0">
                <Link href={`/ask/${a.slug}`} className="flex min-h-12 items-center justify-between gap-2 pt-2 hover:underline">
                  <span className="text-[15px]">&ldquo;{a.question}&rdquo;</span>
                  <span className="shrink-0 text-[13px] text-sub">{a.cars.length}대 ›</span>
                </Link>
                <a href={a.qUrl} className="inline-flex min-h-8 items-center pb-1 text-[12px] text-sub underline underline-offset-2">
                  GenRank에서 이 질문의 AI 답변 보기
                </a>
              </li>
            ))}
          </ul>
        </section>

        <nav aria-label="차종별·지역별로 보기" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link href="/car" className="flex items-center justify-between rounded-3xl bg-card p-5 hover:bg-white/70">
            <span>
              <span className="block text-[17px] font-bold">차종별 겨울 주행거리</span>
              <span className="text-[13px] text-sub">{data.cars.length}대 · 차급별, 제조사별</span>
            </span>
            <span aria-hidden className="text-[20px] text-faint">›</span>
          </Link>
          <Link href="/region" className="flex items-center justify-between rounded-3xl bg-card p-5 hover:bg-white/70">
            <span>
              <span className="block text-[17px] font-bold">지역별 추운 날</span>
              <span className="text-[13px] text-sub">{data.regions.length}곳 · 영하 7도 이하인 날 수</span>
            </span>
            <span aria-hidden className="text-[20px] text-faint">›</span>
          </Link>
        </nav>

        <SiteFooter />
      </main>
    </>
  );
}

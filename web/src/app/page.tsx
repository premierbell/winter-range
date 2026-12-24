import Comparator from "@/components/Comparator";
import { CATALOG, GROUPS } from "@/lib/cars";
import { shortWeek } from "@/lib/format";
import { REGIONS } from "@/lib/regions";
import { GENRANK_PAGES, QUOTES } from "@/lib/quotes";

export default function Home() {
  const { cars, latestWeek } = CATALOG;
  const quotes = Object.fromEntries(cars.map((c) => [c.key, QUOTES[c.key] ?? []]));
  const pages = Object.fromEntries(cars.flatMap((c) => (GENRANK_PAGES[c.key] ? [[c.key, GENRANK_PAGES[c.key]]] : [])));
  return (
    <>
      <header className="bg-card">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-5 py-3.5">
          <strong className="text-[17px]">겨울 주행거리</strong>
          <a href="#about" className="text-sm text-sub">방법·출처</a>
        </div>
      </header>

      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <p className="text-[13px] text-faint">
            AI 답변: GenRank {shortWeek(latestWeek)} 주 측정 ·{" "}
            <a href="https://www.genrank.com" className="underline underline-offset-2">Source: GenRank.com</a>
          </p>
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">
            AI가 말한 전기차 주행거리,
            <br />
            우리 동네 겨울에도 맞을까?
          </h1>
        </section>

        <Comparator cars={cars} groups={GROUPS} latestWeek={latestWeek} regions={REGIONS} quotes={quotes} pages={pages} />

        <footer id="about" className="mt-6 flex flex-col gap-1 px-1 text-xs text-faint">
          <span>
            AI 답변: <a href="https://www.genrank.com" className="underline">Source: GenRank.com</a> · 언급 순위로 다시 줄 세우지 않아요.
          </span>
          <span>
            주행거리: 국립환경과학원 인증(상온·저온) · 한국에너지공단 표시연비 · 기온: 기상청 ASOS · 참고 가격: 행정안전부 시가표준액 2026
          </span>
        </footer>
      </main>
    </>
  );
}

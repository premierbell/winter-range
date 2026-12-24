import Link from "next/link";
import Comparator from "@/components/Comparator";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { comparatorData } from "@/lib/comparatorData";

export default function Home() {
  const data = comparatorData();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <SourceLine week={data.latestWeek} />
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">
            AI가 말한 전기차 주행거리,
            <br />
            우리 동네 겨울에도 맞을까?
          </h1>
        </section>

        <Comparator {...data} />

        <nav aria-label="차종별·지역별로 보기" className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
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

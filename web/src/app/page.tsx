import Link from "next/link";
import Comparator from "@/components/Comparator";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { comparatorData } from "@/lib/comparatorData";
import { shortSido } from "@/lib/place";

export default function Home() {
  const data = comparatorData();
  const sidos = [...new Set(data.regions.map((r) => r.sido))];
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

        <nav aria-label="차종별·지역별로 보기" className="mt-6 flex flex-col gap-4 px-1 text-[13px]">
          <details>
            <summary className="cursor-pointer font-medium text-sub">차종별로 보기 ({data.cars.length}대)</summary>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5">
              {data.cars.map((c) => (
                <li key={c.key}><Link href={`/car/${c.key}`} className="underline underline-offset-2">{c.name}</Link></li>
              ))}
            </ul>
          </details>
          <details>
            <summary className="cursor-pointer font-medium text-sub">지역별로 보기 ({data.regions.length}곳)</summary>
            <div className="mt-2 flex flex-col gap-2">
              {sidos.map((s) => (
                <div key={s}>
                  <span className="text-faint">{shortSido(s)}</span>{" "}
                  {data.regions.filter((r) => r.sido === s).map((r, i) => (
                    <span key={r.code}>
                      {i > 0 && " · "}
                      <Link href={`/region/${r.code}`} className="underline underline-offset-2">{r.name}</Link>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </details>
        </nav>

        <SiteFooter />
      </main>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AskRanking, { type AskRow } from "@/components/AskRanking";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ASKS, QUOTE_WEEKS_RANGE, findAsk } from "@/lib/asks";
import { CATALOG } from "@/lib/cars";
import { shortWeek } from "@/lib/format";
import { GENRANK_PAGES } from "@/lib/quotes";

export const instant = false;

export function generateStaticParams() {
  return ASKS.map((a) => ({ slug: a.slug }));
}

const weeks = `${shortWeek(QUOTE_WEEKS_RANGE[0])}~${shortWeek(QUOTE_WEEKS_RANGE.at(-1)!)}`;

/** 화면에 넘길 줄: 영하 7도 인증값(지금 파는 트림)과 AI 답변 사실 */
function rowsOf(slug: string) {
  const a = findAsk(slug)!;
  const rows: AskRow[] = a.cars.flatMap((c) => {
    const car = CATALOG.cars.find((x) => x.key === c.key);
    return car && car.trims.length ? [{ key: c.key, name: car.name, lows: car.trims.map((t) => t.lowKm), answers: c.answers, ais: c.ais, saidKm: c.saidKm, gUrl: GENRANK_PAGES[c.key]?.url }] : [];
  });
  const best = rows.map((r) => Math.max(...r.lows));
  return { a, rows, over400: best.filter((x) => x >= 400).length, under300: best.filter((x) => x < 300).length, max: Math.max(...best), min: Math.min(...best) };
}

export async function generateMetadata({ params }: PageProps<"/ask/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  if (!findAsk(slug)) return {};
  const { a, rows, over400 } = rowsOf(slug);
  const title = `AI에게 "${a.question}" — 말한 전기차 ${rows.length}대의 겨울 주행거리`;
  const description = `최근 4주 AI ${a.ais}곳의 답변에 나온 전기차 ${rows.length}대를 영하 7도 인증 주행거리로 놓고 보면, 400km를 넘는 트림이 있는 차는 ${over400}대예요. 하루 거리로 며칠에 한 번 충전할지도 계산해요.`;
  return { title, description, alternates: { canonical: `/ask/${slug}` }, openGraph: { title, description, url: `/ask/${slug}` } };
}

export default async function AskPage({ params }: PageProps<"/ask/[slug]">) {
  const { slug } = await params;
  if (!findAsk(slug)) notFound();
  const { a, rows, over400, under300, max, min } = rowsOf(slug);
  const others = ASKS.filter((x) => x.slug !== slug);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-3 bg-ink p-5 text-white sm:p-7">
          <p className="text-[13px] text-white/70">AI에게 물었어요</p>
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">&ldquo;{a.question}&rdquo;</h1>
          <p className="text-[15px] leading-relaxed text-white/80">
            최근 4주 AI {a.ais}곳의 답변 {a.answers}개에 전기차 <strong className="text-white">{rows.length}대</strong>가 나왔어요. 이 차들을 영하 7도 인증 주행거리로 놓고 보면,
          </p>
          <ul className="flex flex-col gap-1.5 border-t border-white/15 pt-3 text-[15px]">
            <li>영하 7도 인증 <strong className="text-[#b8dbf3]">400km를 넘는 트림이 있는 차는 {over400}대</strong></li>
            {under300 > 0 && <li>가장 긴 트림도 300km가 안 되는 차는 {under300}대</li>}
            <li className="text-white/80">차마다 가장 긴 트림 기준, 가장 긴 차 {max}km · 가장 짧은 차 {min}km</li>
          </ul>
          <p className="text-[12px] text-white/60">
            AI 답변: GenRank {weeks} 측정 ·{" "}
            <a href={a.qUrl} className="underline underline-offset-2">Source: GenRank.com — 이 질문의 AI 답변 보기</a>
          </p>
        </section>

        <AskRanking rows={rows} totalAnswers={a.answers} />

        <nav aria-labelledby="other-asks" className="flex flex-col gap-2 border-t-2 border-ink pt-5 pb-2">
          <h2 id="other-asks" className="text-[16px] font-bold">AI에게 물은 다른 질문</h2>
          <ul className="flex flex-col">
            {others.map((x) => (
              <li key={x.slug} className="border-t border-line first:border-0">
                <Link href={`/ask/${x.slug}`} className="flex min-h-12 items-center justify-between gap-2 py-2 hover:underline">
                  <span className="text-[15px]">&ldquo;{x.question}&rdquo;</span>
                  <span className="shrink-0 text-[13px] text-sub">{x.cars.length}대 ›</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <SiteFooter />
      </main>
    </>
  );
}

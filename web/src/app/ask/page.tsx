import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { ASKS, QUOTE_WEEKS_RANGE } from "@/lib/asks";
import { shortWeek } from "@/lib/format";

const title = "AI에게 물은 전기차 질문 6개 — 말한 차들의 겨울 주행거리";
const description = "\"장거리 주행에 좋은 전기차는?\" 같은 질문에 AI가 말한 전기차들을 영하 7도 인증 주행거리와 나란히 보고, 하루 거리로 며칠에 한 번 충전할지 계산해요.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/ask" }, openGraph: { title, description, url: "/ask" } };

export default function AskList() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <p className="text-[13px] text-faint">
            AI 답변: GenRank {shortWeek(QUOTE_WEEKS_RANGE[0])}~{shortWeek(QUOTE_WEEKS_RANGE.at(-1)!)} 측정 ·{" "}
            <a href="https://www.genrank.com" className="underline underline-offset-2">Source: GenRank.com</a>
          </p>
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">AI에게 물은 전기차 질문</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            GenRank가 매주 AI들에게 묻는 질문이에요. 질문을 누르면 AI가 말한 차들을 영하 7도 인증 주행거리와 나란히 보고, 며칠에 한 번 충전할지 계산할 수 있어요.
          </p>
        </section>
        <ul className="flex flex-col gap-3">
          {ASKS.map((a) => (
            <li key={a.slug}>
              <Link href={`/ask/${a.slug}`} className="flex items-center justify-between gap-3 border-t-2 border-ink py-5 hover:bg-line/40">
                <span>
                  <span className="block text-[17px] font-bold">&ldquo;{a.question}&rdquo;</span>
                  <span className="text-[13px] text-sub">AI {a.ais}곳 · 답변 {a.answers}개 · 전기차 {a.cars.length}대</span>
                </span>
                <span aria-hidden className="text-[20px] text-faint">›</span>
              </Link>
            </li>
          ))}
        </ul>
        <SiteFooter />
      </main>
    </>
  );
}

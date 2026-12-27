import "server-only";
import Link from "next/link";
import talk from "@/data/winter_talk.json";
import { CATALOG } from "@/lib/cars";
import { ASKS } from "@/lib/asks";
import { shortWeek } from "@/lib/format";

/** 데이터에서 찾은 것: 제목이 곧 발견, 아래에 근거(AI 원문 · 측정 주 · GenRank 링크) */
type Ex = { ai: string; week: string; question: string; qUrl: string; text: string; note: string };

export default function HomeFindings() {
  const t = talk as unknown as { km: number; coldKm: number; answers: number; weeks: string[]; examples: Ex[] };
  const long = ASKS.find((a) => a.slug === "long-distance");
  const best = long?.cars.flatMap((c) => {
    const x = CATALOG.cars.find((k) => k.key === c.key);
    return x && x.trims.length ? [{ name: x.name, km: Math.max(...x.trims.map((tr) => tr.lowKm)) }] : [];
  }) ?? [];
  const under = best.filter((x) => x.km < 400);
  const range = `${shortWeek(t.weeks[0])}~${shortWeek(t.weeks.at(-1)!)} 주`;

  return (
    <section aria-labelledby="found-title" className="flex flex-col gap-6 border-t-2 border-ink pt-5">
      <h2 id="found-title" className="text-[13px] font-bold tracking-wide text-sub">AI 답변에서 찾은 것</h2>

      <div className="flex flex-col gap-3">
        <h3 className="text-[22px] leading-snug font-bold">
          AI 답변 속 주행거리 숫자 <span className="tabular-nums">{t.km}</span>개, 겨울 숫자라고 밝힌 건{" "}
          <span className="text-cold">{t.coldKm}개</span>
        </h3>
        {/* 426칸 중 2칸: 숫자 하나 = 점 하나 */}
        <div role="img" aria-label={`숫자 ${t.km}개 중 겨울 숫자 ${t.coldKm}개`} className="flex flex-wrap gap-[2px]">
          {Array.from({ length: t.km }, (_, i) => (
            <span key={i} className={`size-[7px] rounded-full ${i < t.coldKm ? "bg-cold" : "bg-line"}`} />
          ))}
        </div>
        <p className="text-[14px] leading-relaxed text-sub">
          AI 6곳의 전기차 답변 {t.answers}편({range}). 나머지가 모두 상온값이라는 뜻은 아니고, 겨울에 얼마나 줄어드는지 말해 주지 않는다는 뜻이에요.
        </p>
        <ul className="flex flex-col">
          {t.examples.map((e) => (
            <li key={e.text} className="border-t border-line py-3 text-[14px] leading-relaxed">
              <q className="text-ink">{e.text.replace(/^…|…$/g, "")}</q>
              <span className="mt-1 block text-[13px] text-cold">→ {e.note}</span>
              <span className="mt-0.5 block text-[12px] text-faint">
                {e.ai} · {shortWeek(e.week)} 주 · &ldquo;{e.question}&rdquo; ·{" "}
                <a href={e.qUrl} className="underline underline-offset-2">GenRank.com 원문</a>
              </span>
            </li>
          ))}
        </ul>
        <Link href="/about#why" className="inline-flex min-h-10 items-center self-start text-[14px] font-medium text-brand underline underline-offset-4">어떻게 셌는지 ›</Link>
      </div>

      {long && under.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          <h3 className="text-[22px] leading-snug font-bold">
            &ldquo;{long.question}&rdquo;에 AI가 말한 {best.length}대 중 <span className="text-cold">{under.length}대</span>는 영하 7도에서 400km를 못 가요
          </h3>
          <ul className="flex flex-col gap-1" aria-label="차마다 영하 7도 인증이 가장 긴 트림">
            {[...best].sort((a, b) => b.km - a.km).map((x) => (
              <li key={x.name} className="grid grid-cols-[7.5rem_1fr_3.2rem] items-center gap-2 text-[12px]">
                <span className="truncate">{x.name}</span>
                <span className="relative h-2 bg-line">
                  <span className={`absolute inset-y-0 left-0 ${x.km < 400 ? "bg-faint" : "bg-cold"}`} style={{ width: `${Math.min(100, (x.km / 600) * 100)}%` }} />
                  <span className="absolute inset-y-[-3px] w-px bg-ink" style={{ left: `${(400 / 600) * 100}%` }} aria-hidden />
                </span>
                <span className="text-right tabular-nums">{x.km}km</span>
              </li>
            ))}
          </ul>
          <p className="text-[12px] text-faint">
            세로줄 = 400km · 가장 긴 트림의 영하 7도 인증(국립환경과학원) · AI 답변: GenRank {range} 측정 ·{" "}
            <a href={long.qUrl} className="underline underline-offset-2">이 질문의 GenRank 답변</a> ·{" "}
            <Link href="/ask/long-distance" className="underline underline-offset-2">질문별 페이지</Link>
          </p>
        </div>
      )}
    </section>
  );
}

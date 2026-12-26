import { notFound } from "next/navigation";
import { C, OG_SIZE, ogImage } from "@/lib/og";
import { ASKS, findAsk } from "@/lib/asks";
import { CATALOG } from "@/lib/cars";

export const alt = "AI에게 물은 질문에 나온 전기차들의 영하 7도 주행거리";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return ASKS.map((a) => ({ slug: a.slug }));
}

// 질문 + 'AI가 말한 N대 중 영하 7도에서 400km 넘는 차 n대' (공공 인증값 기준 사실, 언급 순위 아님)
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = findAsk(slug);
  if (!a) notFound();
  const best = a.cars.flatMap((c) => {
    const car = CATALOG.cars.find((x) => x.key === c.key);
    return car?.trims.length ? [Math.max(...car.trims.map((t) => t.lowKm))] : [];
  });
  const over = best.filter((x) => x >= 400).length;
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 28, color: "rgba(255,255,255,0.7)" }}>AI에게 물었어요</div>
        <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.2 }}>{`“${a.question}”`}</div>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16, borderTop: "2px solid rgba(255,255,255,0.15)", paddingTop: 26, fontSize: 36 }}>
        <span style={{ color: "rgba(255,255,255,0.8)" }}>{`AI가 말한 ${best.length}대 중 영하 7도 400km 넘는 트림이 있는 차`}</span>
        <span style={{ fontWeight: 700, color: C.ice }}>{`${over}대`}</span>
      </div>
    </div>,
    "AI 답변: Source: GenRank.com · 최근 4주 · 주행거리: 국립환경과학원 영하 7도 인증(복합)",
    true,
  );
}

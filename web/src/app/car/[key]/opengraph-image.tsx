import { C, OG_SIZE, ogImage } from "@/lib/og";
import { notFound } from "next/navigation";
import { carFacts, findCar } from "@/lib/carFacts";
import { CATALOG } from "@/lib/cars";

export const alt = "차종별 표시 주행거리와 영하 7도 인증 주행거리 비교";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return CATALOG.cars.map((c) => ({ key: c.key }));
}

export default async function Image({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!findCar(key)) notFound();
  const { car, labels, lows, keep } = carFacts(key);
  const box = (t: string, v: string, color: string, bg: string) => (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, background: bg, borderRadius: 26, padding: "26px 32px" }}>
      <div style={{ fontSize: 28, color: C.sub }}>{t}</div>
      <div style={{ fontSize: 64, fontWeight: 700, color }}>{v}</div>
    </div>
  );
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      <div style={{ display: "flex", fontSize: car.name.length <= 12 ? 66 : car.name.length <= 18 ? 56 : 48, fontWeight: 700 }}>{car.name}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        {box("표시 주행거리(상온)", labels, C.ink, C.card)}
        <div style={{ fontSize: 40, color: C.faint }}>→</div>
        {box("영하 7도 인증", lows, C.cold, C.soft)}
      </div>
      <div style={{ display: "flex", fontSize: 32, color: C.sub }}>겨울에는 상온 인증값의&nbsp;<span style={{ color: C.ink, fontWeight: 700 }}>{keep}</span>&nbsp;남아요 · 우리 동네 기온으로 충전 주기 계산</div>
    </div>,
    "주행거리: 국립환경과학원 자동차 인증(상온·영하 7도) · 한국에너지공단 표시연비",
  );
}

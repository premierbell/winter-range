import { C, OG_SIZE, ogImage } from "@/lib/og";
import { CATALOG } from "@/lib/cars";
import { shortWeek } from "@/lib/format";

export const alt = "겨울 주행거리 — AI가 말한 전기차 주행거리, 우리 동네 겨울에도 맞을까?";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const steps: [string, string][] = [["AI가 말한 주행거리", "GenRank.com"], ["영하 7도 인증값", "국립환경과학원"], ["우리 동네 추운 날", "기상청"]];
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 40 }}>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 66, fontWeight: 700, lineHeight: 1.25 }}>
        <div>AI가 말한 전기차 주행거리,</div>
        <div style={{ color: C.cold }}>우리 동네 겨울에도 맞을까?</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        {steps.map(([t, s], i) => (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {i > 0 && <div style={{ fontSize: 34, color: C.faint }}>→</div>}
            <div style={{ display: "flex", flexDirection: "column", background: C.card, borderRadius: 22, padding: "18px 26px" }}>
              <div style={{ fontSize: 30, fontWeight: 700 }}>{t}</div>
              <div style={{ fontSize: 21, color: C.sub }}>{s}</div>
            </div>
          </div>
        ))}
      </div>
    </div>,
    `AI 답변: Source: GenRank.com · ${shortWeek(CATALOG.latestWeek)} 주 측정 · 차 ${CATALOG.cars.length}대 · 시군구 230곳`,
  );
}

import { C, OG_SIZE, ogImage } from "@/lib/og";
import { CATALOG } from "@/lib/cars";
import { shortWeek } from "@/lib/format";
import talk from "@/data/winter_talk.json";

export const alt = "겨울 주행거리 — 우리 동네 겨울엔 며칠에 한 번 충전할까?";
export const size = OG_SIZE;
export const contentType = "image/png";

// 첫 화면과 같은 어두운 겨울 상자 + 이 서비스에서만 나온 발견(AI 답변 속 겨울 숫자)
export default async function Image() {
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 70, fontWeight: 700, lineHeight: 1.22 }}>
        <div>우리 동네 겨울엔</div>
        <div style={{ color: C.ice }}>며칠에 한 번 충전할까?</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "2px solid rgba(255,255,255,0.15)", paddingTop: 28 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 14, fontSize: 34 }}>
          <span style={{ color: "rgba(255,255,255,0.8)" }}>AI 답변 속 전기차 주행거리 숫자</span>
          <span style={{ fontWeight: 700 }}>{`${talk.km}개 중 겨울 숫자는 ${talk.coldKm}개`}</span>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.65)" }}>그래서 영하 7도 인증값과 기상청 동네 관측 기록으로 다시 계산해요</div>
      </div>
    </div>,
    `AI 답변: Source: GenRank.com · 최근 4주(${shortWeek(CATALOG.latestWeek)} 주 측정) · 차 ${CATALOG.cars.length}대 · 시군구 230곳`,
    true,
  );
}

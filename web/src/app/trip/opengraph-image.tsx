import { C, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "목적지까지 배터리 몇 % 쓸까? — 출발 시각 기상청 예보 기온으로";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 70, fontWeight: 700, lineHeight: 1.22 }}>
        <div>목적지까지</div>
        <div style={{ color: C.ice }}>배터리 몇 % 쓸까?</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "2px solid rgba(255,255,255,0.15)", paddingTop: 28 }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>서울 종로 → 강릉역, 아침 7시 출발: 222km가 영하 7도 이하 예보</div>
        <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.65)" }}>길을 10km씩 나눠 지나는 시각의 기상청 예보 기온 · 영하 7도 인증 주행거리</div>
      </div>
    </div>,
    "경로: 카카오모빌리티 · 기온: 기상청 단기예보(재가공) · 12월 31일 계산 예",
    true,
  );
}

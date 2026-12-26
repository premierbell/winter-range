import { notFound } from "next/navigation";
import { C, OG_SIZE, ogImage } from "@/lib/og";
import { regionLabel, winterLabel } from "@/lib/place";
import { REGIONS } from "@/lib/regions";
import { regionWinters } from "@/lib/staticData";

export const alt = "지역별 겨울 출퇴근 시간에 영하 7도 이하였던 날 수";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return REGIONS.map((r) => ({ code: r.code }));
}

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = REGIONS.find((x) => x.code === code);
  if (!r) notFound();
  const w = regionWinters(r.stn);
  const cols = w ? w.past.map((x) => ({ t: winterLabel(x.label), v: x.days, total: x.total })) : []; // 막대 = 겨울 전체 날 중 비율(화면과 같게)
  return ogImage(
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 62, fontWeight: 700 }}>{regionLabel(r)}</div>
        <div style={{ fontSize: 32, color: C.sub }}>출퇴근 시간(7–9시, 18–20시)에 영하 7도 이하였던 날</div>
      </div>
      <div style={{ display: "flex", gap: 22, background: C.night, borderRadius: 28, padding: "28px 36px" }}>
        {cols.map((c) => (
          <div key={c.t} style={{ display: "flex", flexDirection: "column", flex: 1, gap: 10 }}>
            <div style={{ fontSize: 26, color: "#b0b8c1" }}>{c.t}</div>
            <div style={{ fontSize: 64, fontWeight: 700, color: "#fff" }}>{`${c.v}일`}</div>
            <div style={{ display: "flex", height: 12, borderRadius: 6, background: "rgba(255,255,255,0.12)" }}>
              <div style={{ width: `${Math.max(2, (c.v / c.total) * 100)}%`, borderRadius: 6, background: "#7fb6dc" }} />
            </div>
          </div>
        ))}
      </div>
    </div>,
    w ? `자료: 기상청 「종관기상관측(ASOS) 시간자료」(${w.name} 관측소)를 겨울 주행거리가 재가공` : "자료: 기상청",
  );
}

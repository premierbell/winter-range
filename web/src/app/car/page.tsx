import type { Metadata } from "next";
import CarIndex, { type CarRow } from "@/components/CarIndex";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { CATALOG, GROUPS } from "@/lib/cars";
import { kmRange } from "@/lib/format";

const title = "전기차 차종별 겨울 주행거리 — 영하 7도 인증값과 겨울에 남는 비율";
const description = `최근 4주 AI가 말한 전기차 ${CATALOG.cars.length}대의 영하 7도 인증 주행거리와 겨울에 남는 비율. 차급별·제조사별로 보고, 차를 누르면 AI가 한 말과 트림별 인증값을 볼 수 있어요.`;
export const metadata: Metadata = { title, description, alternates: { canonical: "/car" }, openGraph: { title, description, url: "/car" } };

const pct = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}%` : `${Math.min(...xs)}~${Math.max(...xs)}%`);

export default function CarList() {
  const order = (a: CarRow, b: CarRow) => (a.origin === b.origin ? a.name.localeCompare(b.name, "ko") : a.origin === "국산" ? -1 : 1);
  const rows: CarRow[] = CATALOG.cars
    .map((c) => ({
      key: c.key, name: c.name, group: c.group, origin: c.origin,
      winter: kmRange(c.trims.map((t) => t.lowKm)),
      keep: pct(c.trims.map((t) => Math.round((t.lowKm / t.roomKm) * 100))),
    }))
    .sort(order);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <SourceLine week={CATALOG.latestWeek} />
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">차종별 겨울 주행거리</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            최근 4주 AI 답변에 나온 전기차 {rows.length}대예요. 겨울 = 영하 7도 인증 주행거리(지금 파는 트림 범위), 남는 비율 = 상온 인증값 대비.
          </p>
        </section>
        <CarIndex rows={rows} groups={GROUPS} />
        <SiteFooter />
      </main>
    </>
  );
}

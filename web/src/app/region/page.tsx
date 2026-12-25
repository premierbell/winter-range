import type { Metadata } from "next";
import RegionIndex, { type RegionRow } from "@/components/RegionIndex";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { CATALOG } from "@/lib/cars";
import { winterLabel } from "@/lib/place";
import { REGIONS } from "@/lib/regions";
import { regionWinters } from "@/lib/staticData";
import { KMA_ASOS } from "@/lib/source";

const title = "지역별 겨울 추운 날 — 우리 동네는 영하 7도 이하가 며칠?";
const description = `전국 ${REGIONS.length}개 시·군·구에서 출퇴근 시간에 영하 7도(전기차 겨울 인증 조건) 이하였던 날 수. 지역을 누르면 전기차를 골라 며칠에 한 번 충전할지 계산할 수 있어요.`;
export const metadata: Metadata = { title, description, alternates: { canonical: "/region" }, openGraph: { title, description, url: "/region" } };

export default function RegionList() {
  const byStn = new Map<number, ReturnType<typeof regionWinters>>();
  const get = (stn: number) => {
    if (!byStn.has(stn)) byStn.set(stn, regionWinters(stn));
    return byStn.get(stn)!;
  };
  const data = REGIONS.map((r) => ({ r, w: get(r.stn) }));
  const sample = data.find((d) => d.w?.past.length)?.w;
  const lastLabel = sample ? winterLabel(sample.past.at(-1)!.label) : "지난겨울";
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  const through = sample?.now ? md(sample.now.through) : null;
  const rows: RegionRow[] = data.map(({ r, w }) => ({
    code: r.code, sido: r.sido, name: r.name, full: r.full,
    last: w?.past.at(-1)?.days ?? null, now: w?.now?.days ?? null,
  }));
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <SourceLine week={CATALOG.latestWeek} />
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">지역별 겨울 추운 날</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            전기차 겨울 주행거리는 영하 7도에서 잰 인증값이에요. 우리 동네에서 그만큼 추운 날이 며칠인지, 기상청 가까운 관측소 기록으로 셌어요.
          </p>
        </section>
        <RegionIndex rows={rows} lastLabel={lastLabel} through={through} />
        <p className="px-1 text-[11px] text-faint">{KMA_ASOS} · 지역마다 가장 가까운 관측소 기준</p>
        <SiteFooter />
      </main>
    </>
  );
}

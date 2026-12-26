import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SharedComparator from "@/components/SharedComparator";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { comparatorData } from "@/lib/comparatorData";
import { regionLabel, winterLabel } from "@/lib/place";
import { REGIONS } from "@/lib/regions";
import { KMA_ASOS, KMA_AWS } from "@/lib/source";
import { areaStations, chargerSummary, regionWinters } from "@/lib/staticData";

const find = (code: string) => REGIONS.find((r) => r.code === code);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

// 페이지 전체가 주소(차종·지역)로 정해져서 공유 App Shell이 없다 — 미리 만든 HTML은 그대로, 링크 이동만 페이지별로 그린다
export const instant = false;

export function generateStaticParams() {
  return REGIONS.map((r) => ({ code: r.code }));
}

export async function generateMetadata({ params }: PageProps<"/region/[code]">): Promise<Metadata> {
  const { code } = await params;
  const r = find(code);
  if (!r) return {};
  const w = regionWinters(r.stn);
  const c = chargerSummary(code);
  const label = regionLabel(r);
  const title = `${label} 겨울 전기차 주행거리 — 영하 7도 이하인 날은 며칠?`;
  const a = areaStations(code);
  const days = w ? w.past.map((x) => `${winterLabel(x.label)} ${x.days}일`).join(", ") : null;
  const description = [
    days && `${r.full}에서 출퇴근 시간에 영하 7도 이하였던 날은 ${days}(기상청 ${w!.name} 관측소).`,
    a.spread && a.spread[0] !== a.spread[1] && `같은 ${r.name} 안에서도 동네 관측소 ${a.list.length}곳 기준 ${winterLabel(a.last!)} ${a.spread[0]}~${a.spread[1]}일로 차이 나요.`,
    w?.now && `올겨울 12/1~${md(w.now.through)} ${w.now.days}일.`,
    c && `공용 충전소 ${c.total}곳.`,
    "차를 고르면 그런 날 며칠에 한 번 충전할지 계산해요.",
  ].filter(Boolean).join(" ");
  return { title, description, alternates: { canonical: `/region/${code}` }, openGraph: { title, description, url: `/region/${code}` } };
}

export default async function RegionPage({ params }: PageProps<"/region/[code]">) {
  const { code } = await params;
  const r = find(code);
  if (!r) notFound();
  const label = regionLabel(r);
  const w = regionWinters(r.stn);
  const c = chargerSummary(code);
  const data = comparatorData();
  const anySevere = w?.past.some((x) => x.severe > 0) ?? false;
  const near = REGIONS.filter((x) => x.sido === r.sido && x.code !== code);
  const a = areaStations(code);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <SourceLine week={data.latestWeek} />
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">{label} 겨울, 전기차 주행거리는?</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            전기차 겨울 주행거리는 영하 7도에서 잰 인증값으로 나와요. {r.full}에서 그만큼 추운 날이 얼마나 되는지, 출퇴근 시간(7–9시, 18–20시) 기온으로 셌어요.
          </p>
        </section>

        <section aria-labelledby="cold-title" className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-white sm:p-6">
          <h2 id="cold-title" className="text-[13px] font-normal text-white/70">
            출퇴근 시간 기온이 <strong className="text-white">영하 7도 이하</strong>였던 날
          </h2>
          {!w && <p className="text-sm">기온 자료를 불러오지 못했어요.</p>}
          {w?.now && (
            <p className="text-[15px]">
              올겨울 지금까지(12/1–{md(w.now.through)}) <strong className="text-[22px]">{w.now.days}일</strong>
              {w.now.prevDays !== null && <span className="text-white/80"> · 지난겨울 같은 기간 {w.now.prevDays}일</span>}
              {w.now.severe > 0 && <span className="text-[#b8dbf3]"> · 그중 영하 15도 이하 {w.now.severe}일</span>}
            </p>
          )}
          {w && (
            <>
            <ul className="flex flex-col gap-2" aria-label="지난 세 겨울">
              {w.past.map((x) => (
                <li key={x.label} className="grid grid-cols-[76px_1fr_auto] items-center gap-x-3">
                  <span className="text-[13px] text-white/70">{winterLabel(x.label)}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full bg-[#7fb6dc]" style={{ width: `${Math.max(2, (x.days / x.total) * 100)}%` }} />
                  </span>
                  <span className="min-w-12 text-right text-[20px] leading-tight font-bold tabular-nums">{x.days}일</span>
                  {(anySevere || x.missing > 0) && (
                    <span className="col-start-2 col-end-4 text-[12px] text-white/60">
                      {anySevere && <span className="text-[#b8dbf3]">그중 영하 15도 이하 {x.severe}일</span>}
                      {anySevere && x.missing > 0 && " · "}
                      {x.missing > 0 && <>기록 빠진 날 {x.missing}일</>}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <p className="-mt-1 text-[11px] text-white/50">막대 = 겨울(12월~2월) {w.past[0]?.total ?? 90}일 중 그런 날의 비율</p>
            </>
          )}
          <p className="text-xs leading-relaxed text-white/60">
            {anySevere && <span className="block">영하 15도 이하는 인증 조건(영하 7도)보다 훨씬 추운 날이라, 주행거리가 인증값보다 더 줄 수 있어요.</span>}
            기온 기준: 기상청 {w?.name ?? r.stnName} 관측소 · {r.km}km 거리{w ? ` · 해발 ${Math.round(w.ht)}m` : ""} · 겨울 = 12월~2월 · 올겨울은 매일 새벽 전날까지 기록으로 갱신 <span className="block">{KMA_ASOS}</span>
          </p>
        </section>

        {a.list.length > 0 && (
          <section aria-labelledby="area-title" className="flex flex-col gap-3 rounded-3xl bg-card p-5 sm:p-6">
            <h2 id="area-title" className="text-[18px] font-bold">
              {r.name} 안 동네 관측소 {a.list.length}곳
              {a.spread && a.spread[0] !== a.spread[1] && (
                <span className="block text-[14px] font-normal text-sub">
                  같은 {r.name}이어도 {winterLabel(a.last!)}에 {a.spread[0]}일에서 {a.spread[1]}일까지 차이 나요.
                </span>
              )}
            </h2>
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[460px] text-left text-[13px]">
                <thead className="text-[12px] text-faint">
                  <tr>
                    <th className="py-1.5 font-normal">관측소</th>
                    {a.keys.map((k) => <th key={k} className="py-1.5 text-right font-normal">{winterLabel(k)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {a.list.map((x) => (
                    <tr key={x.stn} className="border-t border-line">
                      <td className="py-2 pr-2">
                        {x.name}
                        <span className="block text-[11px] text-faint">{x.addr} · 해발 {Math.round(x.ht)}m</span>
                      </td>
                      {a.keys.map((k) => (
                        <td key={k} className="py-2 text-right">{x.full[k] ? `${x.days[k]}일` : <span className="text-faint">기록 빠짐</span>}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-faint">
              출퇴근 시간(7–9시, 18–20시)에 영하 7도 이하였던 날 · {KMA_AWS} · 그 시간 기록이 3일 넘게 빠진 겨울은 &lsquo;기록 빠짐&rsquo;
            </p>
          </section>
        )}

        {c && (
          <p className="px-1 text-[14px] leading-relaxed text-sub">
            {label}에는 누구나 쓸 수 있는 공용 충전소가 <strong className="text-ink">{c.total}곳</strong> 있어요. 그중 급속({c.fastKw}kW 이상)이 있는 곳이{" "}
            {c.fast}곳, 지하 주차장에 있는 곳이 {c.under}곳이에요. 아파트와 이용 제한이 적힌 곳은 뺐어요.{" "}
            <span className="text-[12px] text-faint">(한국환경공단 {c.date} 기준)</span>
          </p>
        )}

        <h2 className="mt-2 px-1 text-[18px] font-bold">내 차라면 며칠에 한 번 충전할까?</h2>
        <SharedComparator {...data} initialRegion={r} />

        {near.length > 0 && (
          <nav aria-label={`${r.sido} 다른 지역`} className="flex flex-col gap-2 px-1 pt-4">
            <h2 className="text-[13px] font-medium text-sub">{r.sido} 다른 지역</h2>
            <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-[13px]">
              {near.map((x) => (
                <li key={x.code}><Link href={`/region/${x.code}`} className="underline underline-offset-2">{x.name}</Link></li>
              ))}
            </ul>
            <Link href="/region" className="flex min-h-10 items-center self-start text-[13px] font-medium text-brand">지역 전체 보기 ›</Link>
          </nav>
        )}

        <SiteFooter />
      </main>
    </>
  );
}

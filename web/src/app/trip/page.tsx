import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import TripPlanner from "@/components/TripPlanner";
import { CATALOG, GROUPS } from "@/lib/cars";

const title = "목적지까지 배터리 몇 % 쓸까? — 출발 시각 기상청 예보 기온으로";
const description =
  "차, 출발지, 도착지, 출발 시각만 고르면 길을 10km씩 나눠 지나는 시각의 기상청 단기예보 기온과 고속도로·도심 거리로 전기차 배터리를 몇 % 쓰는지 계산해요. 사는 곳·하루 거리는 묻지 않아요.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/trip" }, openGraph: { title, description, url: "/trip" } };

export default function TripPage() {
  const { cars, latestWeek } = CATALOG;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-6 px-4 pt-6 pb-16 sm:px-5">
        <section aria-labelledby="trip-h1" className="flex flex-col gap-3">
          <h1 id="trip-h1" className="text-[26px] leading-tight font-bold sm:text-[32px]">목적지까지 배터리 몇 % 쓸까?</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            차와 <strong className="text-ink">출발지·도착지·출발 시각</strong>만 고르면 돼요. 길을 10km씩 나눠 그 구간을 지날 시각의{" "}
            <strong className="text-ink">기상청 단기예보 기온</strong>을 붙이고, 영하 7도 이하 구간은 영하 7도 인증 주행거리(고속도로·도심 따로)로 셉니다.
          </p>
          {/* 입력 전에도 어떤 답이 나오는지 보이게: 실제로 계산해 본 한 번 */}
          <figure className="flex flex-col gap-1 border-y-2 border-ink py-3">
            <figcaption className="text-[12px] text-sub">예: 12월 31일에 계산해 본 길(예보는 날마다 바뀌어요)</figcaption>
            <p className="text-[15px] font-bold">서울 종로 → 강릉역 · 1월 1일 아침 7시 출발 · 현대 아이오닉 6</p>
            <p className="text-[14px] leading-relaxed">
              223km 중 <strong className="text-cold">222km가 영하 7도 이하 예보</strong>(가장 추운 곳 영동고속도로 −19°) → 편도{" "}
              <strong className="text-cold">49%</strong>, 왕복 99% → <strong>가서 한 번 충전하고 와야 해요</strong>
            </p>
          </figure>
          <p className="text-[13px] text-sub">
            평소 며칠에 한 번 충전할지는 <Link href="/#pick-title" className="underline underline-offset-2">첫 화면 계산기</Link>에서 봐요(차·사는 곳·하루 거리).
          </p>
        </section>

        <TripPlanner cars={cars} groups={GROUPS} latestWeek={latestWeek} />

        <SiteFooter>
          <span>경로: 카카오모빌리티 길찾기·미래 운행 정보 길찾기 · 장소 검색: 카카오 로컬 · 기온: 기상청 단기예보 격자(재가공)</span>
        </SiteFooter>
      </main>
    </>
  );
}

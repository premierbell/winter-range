import Link from "next/link";
import { shortWeek } from "@/lib/format";
import { KMA_BOTH } from "@/lib/source";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[760px] items-center justify-between px-5 py-3.5">
        <Link href="/" className="flex min-h-11 items-center text-[17px] font-bold">겨울 주행거리</Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          {/* 첫 화면의 차 고르기로 바로(다른 페이지에서도). 좁은 폰에서는 짧은 이름 */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/#pick-title" className="flex min-h-11 items-center px-1 text-sm text-sub">충전 주기</a>
          <Link href="/trip" className="flex min-h-11 items-center px-1 text-sm text-sub"><span className="min-[380px]:hidden">목적지</span><span className="max-[379px]:hidden">목적지 배터리</span></Link>
          <Link href="/about" className="flex min-h-11 items-center px-1 text-sm text-sub"><span className="min-[380px]:hidden">소개</span><span className="max-[379px]:hidden">소개·방법</span></Link>
        </nav>
      </div>
    </header>
  );
}

export function SourceLine({ week }: { week: string }) {
  return (
    <p className="text-[13px] text-faint">
      AI 답변: GenRank {shortWeek(week)} 주 측정 ·{" "}
      <a href="https://www.genrank.com" className="underline underline-offset-2">Source: GenRank.com</a>
    </p>
  );
}

export function SiteFooter({ children }: { children?: React.ReactNode }) {
  return (
    <footer id="about" className="mt-6 flex flex-col gap-1 px-1 text-xs text-faint">
      {children}
      <span>
        AI 답변: <a href="https://www.genrank.com" className="underline">Source: GenRank.com</a> · 언급 순위로 다시 줄 세우지 않아요.
      </span>
      <span>
        주행거리: 국립환경과학원 인증(상온·저온) · 한국에너지공단 표시연비 · 참고 가격: 행정안전부 시가표준액 2026
      </span>
      <span>{KMA_BOTH}</span>
    </footer>
  );
}

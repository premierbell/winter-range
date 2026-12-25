import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-10 pb-16 sm:px-5">
        <h1 className="text-[24px] font-bold">찾는 페이지가 없어요</h1>
        <p className="text-[15px] text-sub">주소가 바뀌었거나 없는 차종·지역일 수 있어요.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/" className="flex h-11 items-center rounded-xl bg-brand px-4 text-[15px] font-bold text-white">계산하러 가기</Link>
          <Link href="/car" className="flex h-11 items-center rounded-xl bg-card px-4 text-[15px] font-medium">차종 전체 보기</Link>
          <Link href="/region" className="flex h-11 items-center rounded-xl bg-card px-4 text-[15px] font-medium">지역 전체 보기</Link>
        </div>
        <SiteFooter />
      </main>
    </>
  );
}

import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const noto = Noto_Sans_KR({ variable: "--font-noto", subsets: ["latin"], weight: ["400", "500", "700"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: { siteName: "겨울 주행거리", locale: "ko_KR", type: "website" },
  twitter: { card: "summary_large_image" },
  title: "겨울 주행거리 — 우리 동네 겨울엔 며칠에 한 번 충전할까?",
  description:
    "전기차와 사는 시·군·구, 하루 거리를 넣으면 영하 7도 인증 주행거리와 우리 동네 기상청 관측 기록(지난 세 겨울·올겨울)으로 추운 날 며칠에 한 번 충전할지 계산해요. AI가 말한 주행거리(Source: GenRank.com)와도 나란히 봅니다.",
};

export const viewport: Viewport = { themeColor: "#f2f4f6" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={noto.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

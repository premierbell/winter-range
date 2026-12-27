import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const noto = Noto_Sans_KR({ variable: "--font-noto", subsets: ["latin"], weight: ["400", "500", "700", "900"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: { siteName: "겨울 주행거리", locale: "ko_KR", type: "website" },
  twitter: { card: "summary_large_image" },
  title: "겨울 주행거리 — 우리 동네 겨울엔 며칠에 한 번 충전할까?",
  description:
    "차와 사는 동네만 고르면, 영하 7도인 날 며칠에 한 번 충전할지 알려 줘요. 영하 7도 인증 주행거리와 기상청 동네 관측 기록(지난 세 겨울·올겨울)으로 계산하고, AI가 말한 주행거리(Source: GenRank.com)와 나란히 봅니다.",
};

export const viewport: Viewport = { themeColor: "#f2f5f7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={noto.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

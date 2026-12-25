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
  title: "겨울 주행거리 — AI가 말한 전기차 주행거리, 우리 동네 겨울에도 맞을까?",
  description:
    "ChatGPT·네이버·구글 AI가 말한 전기차 주행거리를 국내 공식 저온(−7°C) 인증값과 우리 동네 지난 겨울 기온으로 다시 봅니다. AI 답변: Source GenRank.com",
};

export const viewport: Viewport = { themeColor: "#f2f4f6" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={noto.variable}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

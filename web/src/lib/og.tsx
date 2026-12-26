// 링크 미리보기 이미지(og:image) 공통 틀. 빌드할 때 차종·지역마다 미리 그린다.
// 글꼴: Noto Sans KR(SIL OFL 1.1)을 scripts/build_og_font.py로 자주 쓰는 한글 2,350자 등만 남겨 줄인 것
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

export const OG_SIZE = { width: 1200, height: 630 };
export const C = { bg: "#f2f5f7", card: "#ffffff", ink: "#18232e", sub: "#4a5867", faint: "#627080", line: "#e2e7eb", brand: "#2b6a94", soft: "#e7f0f6", cold: "#1f5f8a", night: "#18232e", ice: "#b8dbf3" };

const fonts = Promise.all(
  (["Bold", "Regular"] as const).map(async (w) => ({
    name: "Noto Sans KR",
    data: await readFile(join(process.cwd(), `assets/og/NotoSansKR-${w}-og.otf`)),
    weight: (w === "Bold" ? 700 : 400) as 700 | 400,
    style: "normal" as const,
  })),
);

/** 위: 사이트 이름 / 가운데: 내용 / 아래: 출처 한 줄 */
export async function ogImage(body: ReactNode, source: string, dark = false) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: dark ? C.night : C.bg, padding: "56px 64px", fontFamily: "Noto Sans KR", color: dark ? "#ffffff" : C.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: dark ? C.ice : C.brand }} />
          겨울 주행거리
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>{body}</div>
        <div style={{ display: "flex", fontSize: 21, color: dark ? "rgba(255,255,255,0.6)" : C.faint }}>{source}</div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts },
  );
}

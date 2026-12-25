// 링크 미리보기 이미지(og:image) 공통 틀. 빌드할 때 차종·지역마다 미리 그린다.
// 글꼴: Noto Sans KR(SIL OFL 1.1)을 scripts/build_og_font.py로 자주 쓰는 한글 2,350자 등만 남겨 줄인 것
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { ReactNode } from "react";

export const OG_SIZE = { width: 1200, height: 630 };
export const C = { bg: "#f2f4f6", card: "#ffffff", ink: "#191f28", sub: "#4e5968", faint: "#8b95a1", line: "#e5e8eb", brand: "#3182f6", soft: "#e8f3ff", cold: "#1b64da", night: "#191f28" };

const fonts = Promise.all(
  (["Bold", "Regular"] as const).map(async (w) => ({
    name: "Noto Sans KR",
    data: await readFile(join(process.cwd(), `assets/og/NotoSansKR-${w}-og.otf`)),
    weight: (w === "Bold" ? 700 : 400) as 700 | 400,
    style: "normal" as const,
  })),
);

/** 위: 사이트 이름 / 가운데: 내용 / 아래: 출처 한 줄 */
export async function ogImage(body: ReactNode, source: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, padding: "56px 64px", fontFamily: "Noto Sans KR", color: C.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: C.brand }} />
          겨울 주행거리
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>{body}</div>
        <div style={{ display: "flex", fontSize: 21, color: C.faint }}>{source}</div>
      </div>
    ),
    { ...OG_SIZE, fonts: await fonts },
  );
}

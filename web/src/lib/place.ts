/** 지역 이름 줄이기 — 서버·클라이언트 공용 */
import type { Region } from "./regions";

const SHORT: Record<string, string> = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천", 대전광역시: "대전", 울산광역시: "울산",
  세종특별자치시: "세종", 경기도: "경기", 강원특별자치도: "강원", 충청북도: "충북", 충청남도: "충남", 전북특별자치도: "전북",
  전남광주통합특별시: "전남·광주", 경상북도: "경북", 경상남도: "경남", 제주특별자치도: "제주",
};
/** 시도 순서(SHORT에 적은 순서: 특별·광역시 → 도) */
export const sidoOrder = (a: string, b: string) => {
  const k = Object.keys(SHORT);
  return (k.indexOf(a) + 1 || 99) - (k.indexOf(b) + 1 || 99);
};
/** "강릉시 주문진읍 주문리" → "주문진읍" (동네 관측소 주소에서 읍·면·동) */
export const dongOf = (addr: string) =>
  addr.split(/\s+/).filter((w) => /(읍|면|동|가|로)$/.test(w) && !/(시|군|구)$/.test(w)).at(0) ?? addr.split(/\s+/).at(-1) ?? addr;

export const shortSido = (s: string) => SHORT[s] ?? s;
export const regionLabel = (r: Region) => (r.sido === r.name ? shortSido(r.sido) : `${shortSido(r.sido)} ${r.name}`);

/** 2024-25 → 24–25 겨울 */
export const winterLabel = (l: string) => `${l.slice(2, 4)}–${l.slice(5)} 겨울`;

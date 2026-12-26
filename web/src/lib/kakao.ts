"use client";

// 카카오 지도 SDK(JS 키, 도메인 제한). 지도(clusterer)와 동네 검색(services)을 한 번에 불러 둘이 같이 씀
const JS_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
let sdk: Promise<unknown> | null = null;

export function loadKakao<T>(): Promise<T> {
  if (sdk) return sdk as Promise<T>;
  sdk = new Promise((resolve, reject) => {
    if (!JS_KEY) return reject(new Error("no key"));
    const s = document.createElement("script");
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${JS_KEY}&autoload=false&libraries=clusterer,services`;
    s.async = true;
    s.onload = () => {
      const k = (window as unknown as { kakao?: { maps: { load(cb: () => void): void } } }).kakao;
      if (!k) return reject(new Error("sdk"));
      k.maps.load(() => resolve(k));
    };
    s.onerror = () => reject(new Error("sdk"));
    document.head.appendChild(s);
  });
  sdk.catch(() => { sdk = null; });
  return sdk as Promise<T>;
}

export type Place = { name: string; addr: string; lat: number; lng: number };
type Doc = { address_name: string; place_name?: string; road_address_name?: string; x: string; y: string };
type Services = {
  maps: { services: {
    Geocoder: new () => { addressSearch(q: string, cb: (r: Doc[], s: string) => void): void };
    Places: new () => { keywordSearch(q: string, cb: (r: Doc[], s: string) => void, o?: { size?: number }): void };
    Status: { OK: string; ZERO_RESULT: string };
  } };
};

/** 동·읍·면, 주소, 아파트·역 이름 → 좌표 후보(최대 5). 검색어만 카카오로 가고 결과는 저장하지 않음 */
export async function searchPlace(q: string): Promise<Place[]> {
  const k = await loadKakao<Services>();
  const S = k.maps.services;
  const run = (f: (cb: (r: Doc[], s: string) => void) => void) =>
    new Promise<Doc[]>((res, rej) => f((r, s) => (s === S.Status.OK ? res(r) : s === S.Status.ZERO_RESULT ? res([]) : rej(new Error(s)))));
  let docs = await run((cb) => new S.Geocoder().addressSearch(q, cb));
  if (!docs.length) docs = await run((cb) => new S.Places().keywordSearch(q, cb, { size: 5 }));
  return docs.slice(0, 5).map((d) => ({
    name: d.place_name || d.address_name,
    addr: d.address_name || d.road_address_name || "",
    lat: Number(d.y), lng: Number(d.x),
  }));
}

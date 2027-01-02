import { fromThisSite } from "@/lib/trip";

/** 길 검사용 장소 찾기: 카카오 로컬 주소 검색 + 키워드 검색을 함께(REST 키는 서버에만).
 *  도로명·지번 주소로 맞으면 그 주소를 먼저, 그다음 장소 이름 결과(종류 붙임, 10개까지). 저장하지 않는다.
 *  GET /api/place?q=강릉역 · ?q=안암로 145 */

const KEY = process.env.KAKAO_REST_KEY;
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

type Doc = { place_name: string; address_name: string; road_address_name?: string; category_group_name?: string; category_name?: string; x: string; y: string };
type Addr = { address_name: string; road_address?: { address_name: string; building_name?: string } | null; x: string; y: string };
const SIZE = 10;

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  if (!q) return fail(400, "찾을 곳을 적어 주세요.");
  if (!fromThisSite(req)) return fail(403, "이 사이트에서만 쓸 수 있어요.");
  if (!KEY) return fail(503, "장소 검색을 지금 쓸 수 없어요.");
  try {
    const get = (kind: "keyword" | "address", size: number, query = q) =>
      fetch(`https://dapi.kakao.com/v2/local/search/${kind}.json?size=${size}&query=${encodeURIComponent(query)}`, {
        headers: { Authorization: `KakaoAK ${KEY}` }, signal: AbortSignal.timeout(8000), cache: "no-store",
      });
    const [kr, ar] = await Promise.all([get("keyword", SIZE), get("address", 3)]);
    if (!kr.ok && !ar.ok) return fail(502, "장소 검색 서버가 답하지 않아요. 잠시 뒤 다시 찾아 주세요.");
    let kw = kr.ok ? (((await kr.json()) as { documents?: Doc[] }).documents ?? []) : [];
    // '고려대 정문'처럼 약칭 + 세부 이름이면 카카오가 약칭에만 맞춰 '정문'이 빠진다(1/2 실제).
    // 마지막 단어가 든 결과가 하나도 없고 '○○대'가 있으면 '○○대학교'로 한 번 더 찾아 그 결과를 앞에 둔다.
    const words = q.split(/\s+/);
    const last = words.at(-1)!;
    const alt = words.length > 1 && !kw.some((d) => d.place_name.includes(last))
      ? words.map((w) => (/^[가-힣]{1,6}대$/.test(w) ? `${w}학교` : w)).join(" ") : null;
    if (alt && alt !== q) {
      const r2 = await get("keyword", SIZE, alt).catch(() => null);
      const more = r2?.ok ? (((await r2.json()) as { documents?: Doc[] }).documents ?? []) : [];
      const hit = more.filter((d) => d.place_name.includes(last));
      if (hit.length) kw = [...hit, ...kw];
    }
    const ad = ar.ok ? (((await ar.json()) as { documents?: Addr[] }).documents ?? []) : [];
    const places = [
      ...ad.map((d) => ({ name: d.road_address?.address_name || d.address_name, addr: d.road_address?.building_name || d.address_name, kind: "주소", lat: Number(d.y), lng: Number(d.x) })),
      ...kw.map((d) => ({ name: d.place_name, addr: d.road_address_name || d.address_name, kind: d.category_group_name || d.category_name?.split(" > ").at(-1) || "", lat: Number(d.y), lng: Number(d.x) })),
    ].slice(0, SIZE);
    return Response.json({ places }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail(504, "장소 검색이 오래 걸려 멈췄어요. 다시 찾아 주세요.");
  }
}

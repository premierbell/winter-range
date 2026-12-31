import { fromThisSite } from "@/lib/trip";

/** 길 검사용 장소 찾기: 카카오 로컬 키워드 검색(REST 키는 서버에만). 이름·주소·좌표 5개만 돌려주고 저장하지 않는다.
 *  GET /api/place?q=강릉역 */

const KEY = process.env.KAKAO_REST_KEY;
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

type Doc = { place_name: string; address_name: string; road_address_name?: string; x: string; y: string };

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  if (!q) return fail(400, "찾을 곳을 적어 주세요.");
  if (!fromThisSite(req)) return fail(403, "이 사이트에서만 쓸 수 있어요.");
  if (!KEY) return fail(503, "장소 검색을 지금 쓸 수 없어요.");
  try {
    const r = await fetch(`https://dapi.kakao.com/v2/local/search/keyword.json?size=5&query=${encodeURIComponent(q)}`, {
      headers: { Authorization: `KakaoAK ${KEY}` }, signal: AbortSignal.timeout(8000), cache: "no-store",
    });
    if (!r.ok) return fail(502, "장소 검색 서버가 답하지 않아요. 잠시 뒤 다시 찾아 주세요.");
    const j = (await r.json()) as { documents?: Doc[] };
    const places = (j.documents ?? []).map((d) => ({ name: d.place_name, addr: d.road_address_name || d.address_name, lat: Number(d.y), lng: Number(d.x) }));
    return Response.json({ places }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail(504, "장소 검색이 오래 걸려 멈췄어요. 다시 찾아 주세요.");
  }
}

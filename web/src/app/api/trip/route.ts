import { forecastGrids } from "@/lib/forecast";
import { sample } from "@/lib/kmaGrid";
import { fromThisSite, toSegs, type RoadIn, type Seg } from "@/lib/trip";

/** 길찾기 중계: 카카오모빌리티 자동차 길찾기(지금 출발) / 미래 운행 정보 길찾기(출발 시각 지정).
 *  REST 키는 서버에만 있고, 응답은 화면 계산에 필요한 구간 값만 돌려준다. 결과는 저장하지 않는다.
 *  GET /api/trip?o=경도,위도&d=경도,위도[&t=YYYYMMDDHHmm] */

const KEY = process.env.KAKAO_REST_KEY;
// 하루 무료 제공량(길찾기 10,000건, 미래 길찾기 5,000건)을 넘지 않게 인스턴스마다 상한. 넘으면 내일 다시.
const DAILY_CAP = 2000;
let day = "", used = 0;

const inKorea = (lng: number, lat: number) => lng > 124 && lng < 132 && lat > 33 && lat < 39.5;
function point(v: string | null) {
  const [lng, lat] = (v ?? "").split(",").map(Number);
  return Number.isFinite(lng) && Number.isFinite(lat) && inKorea(lng, lat) ? `${lng.toFixed(6)},${lat.toFixed(6)}` : null;
}
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const o = point(sp.get("o")), d = point(sp.get("d"));
  const t = sp.get("t");
  if (!o || !d) return fail(400, "출발지와 도착지를 다시 골라 주세요.");
  if (t && !/^\d{12}$/.test(t)) return fail(400, "출발 시각을 다시 골라 주세요.");
  // 출발 시각은 오늘·내일(한국 시각) 중만: 화면의 버튼(내일 저녁 6시)·직접 고르기(내일 23시까지)와 같은 범위.
  // (1/2 처음엔 '지금부터 24시간'이라 '내일 저녁 6시' 버튼이 하루 대부분 400이었다)
  if (t) {
    const ms = Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10), +t.slice(10, 12)) - 9 * 3600e3;
    const k = new Date(Date.now() + 9 * 3600e3);
    const end = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 2) - 9 * 3600e3; // 모레 0시(한국)
    if (!(ms > Date.now() - 3600e3 && ms < end)) return fail(400, "출발 시각은 오늘이나 내일 중으로 골라 주세요.");
  }
  if (!fromThisSite(req)) return fail(403, "이 사이트에서만 쓸 수 있어요.");
  if (!KEY) return fail(503, "길찾기를 지금 쓸 수 없어요.");

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  if (today !== day) { day = today; used = 0; }
  if (++used > DAILY_CAP) return fail(429, "오늘 길찾기를 많이 써서 내일 다시 열려요.");

  const base = "https://apis-navi.kakaomobility.com/v1";
  const url = t
    ? `${base}/future/directions?origin=${o}&destination=${d}&departure_time=${t}&summary=false`
    : `${base}/directions?origin=${o}&destination=${d}&summary=false`;
  const t0 = Date.now();
  let body: { routes?: { result_code: number; result_msg: string; summary?: { distance: number; duration: number }; sections?: { roads: RoadIn[] }[] }[] };
  try {
    const r = await fetch(url, { headers: { Authorization: `KakaoAK ${KEY}` }, signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!r.ok) return fail(502, "길찾기 서버가 답하지 않아요. 잠시 뒤 다시 해 주세요.");
    body = await r.json();
  } catch {
    return fail(504, "길찾기가 오래 걸려 멈췄어요. 다시 해 주세요.");
  }
  const route = body.routes?.[0];
  if (!route || route.result_code !== 0 || !route.sections) {
    // 예: 출발지와 도착지가 너무 가까움, 길이 없음
    return fail(422, route?.result_msg ? `길을 찾지 못했어요: ${route.result_msg}` : "길을 찾지 못했어요.");
  }
  const t1 = Date.now();
  const segs: Seg[] = toSegs(route.sections.flatMap((s) => s.roads));

  // 구간마다 지나는 시각(정시로 반올림)의 기상청 단기예보 기온. 예보를 못 받아도 길 결과는 그대로 돌려준다(temp = null)
  const departMs = t ? Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10) - 9, +t.slice(10, 12)) : Date.now();
  const hourOf = (s: Seg) => Math.round((departMs + (s.at + s.min / 2) * 60e3) / 3600e3) * 3600e3;
  const hours = [...new Set(segs.map(hourOf))].slice(0, 12);
  const fc = await forecastGrids(hours);
  const t2 = Date.now();
  for (const s of segs) {
    const g = fc.grids.get(hourOf(s));
    s.temp = g ? sample(g, s.lat, s.lng) : null;
  }
  return Response.json(
    { km: (route.summary?.distance ?? 0) / 1000, min: (route.summary?.duration ?? 0) / 60, depart: t ?? null, forecast: fc.tmfc, segs },
    // 걸린 시간(길찾기 / 예보): 브라우저 개발자 도구 Network → Timing에서 보임
    { headers: { "Cache-Control": "no-store", "Server-Timing": `route;dur=${t1 - t0}, forecast;dur=${t2 - t1};desc="${hours.length}"` } },
  );
}

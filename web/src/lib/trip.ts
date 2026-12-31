/** 길 하나를 달릴 때 배터리를 몇 % 쓰나 — 카카오 길찾기 구간(도로 이름·거리·통행 속도) × 영하 7도 도심·고속도로 인증.
 *  서버(api/trip)와 화면이 같이 쓰는 순수 계산. 결과는 저장하지 않는다. */

/** 신호 없이 이어 달리는 도시고속화도로: 고속도로 모드(멈춤 없이 일정하게)에 가까워 고속으로 센다 */
export const URBAN_EXPRESS = [
  "올림픽대로", "강변북로", "내부순환로", "동부간선도로", "서부간선도로", "북부간선도로", "분당수서로", "자유로", "제2자유로",
];
/** 고속 그룹이라도 이보다 느리게 흐르면(막힘) 가다 서다라 도심으로 센다 */
export const SLOW_KMH = 45;

export type RoadIn = { name: string; distance: number; duration: number; traffic_speed: number; vertexes: number[] };
/** km: 거리, min: 걸리는 분, at: 출발 뒤 이 구간에 들어서는 분, hwy: 고속으로 셀지, lat/lng: 구간 가운데 점,
 *  temp: 이 구간을 지날 시각의 예보 기온(없으면 null) */
export type Seg = { name: string; km: number; min: number; at: number; speed: number; hwy: boolean; lat: number; lng: number; temp: number | null };

export function isHwy(name: string, speed: number) {
  const fast = name.includes("고속도로") || name.endsWith("고속화도로") || URBAN_EXPRESS.includes(name);
  return fast && speed >= SLOW_KMH;
}

/** 예보 기온을 붙일 단위: 긴 도로(고속도로 150km 등)는 이 길이 안쪽으로 잘라 지나는 곳·시각을 따로 본다 */
export const PIECE_KM = 10;

function hav(lat1: number, lng1: number, lat2: number, lng2: number) {
  const D = Math.PI / 180, a = Math.sin(((lat2 - lat1) * D) / 2) ** 2 + Math.cos(lat1 * D) * Math.cos(lat2 * D) * Math.sin(((lng2 - lng1) * D) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

export function toSegs(roads: RoadIn[]): Seg[] {
  const out: Seg[] = [];
  let at = 0;
  for (const r of roads) {
    const name = r.name || "";
    const hwy = isHwy(name, r.traffic_speed);
    const km = r.distance / 1000, min = r.duration / 60;
    const pts: [number, number][] = [];
    for (let i = 0; i + 1 < r.vertexes.length; i += 2) pts.push([r.vertexes[i + 1], r.vertexes[i]]);
    // 선 위 누적 거리(지도상) → 카카오 거리 비율로 맞춰 자름
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    const geo = cum.at(-1) ?? 0;
    const n = Math.max(1, Math.ceil(km / PIECE_KM));
    const at0 = at;
    for (let k = 0; k < n; k++) {
      const mid = geo * ((k + 0.5) / n);
      const j = Math.max(1, cum.findIndex((c) => c >= mid));
      let lat = pts[0]?.[0] ?? 0, lng = pts[0]?.[1] ?? 0;
      if (pts.length > 1) {
        const a = pts[Math.min(j, pts.length - 1) - 1], b = pts[Math.min(j, pts.length - 1)];
        const len = cum[Math.min(j, pts.length - 1)] - cum[Math.min(j, pts.length - 1) - 1];
        const f = len > 0 ? Math.min(1, Math.max(0, (mid - cum[Math.min(j, pts.length - 1) - 1]) / len)) : 0;
        lat = a[0] + (b[0] - a[0]) * f; lng = a[1] + (b[1] - a[1]) * f;
      }
      out.push({ name, km: km / n, min: min / n, at: at0 + (min * k) / n, speed: r.traffic_speed, hwy, lat, lng, temp: null });
    }
    at += min;
  }
  return out;
}

export type TrimKm = { lowCityKm: number; lowHwyKm: number; roomKm: number };

/** 배터리 사용 비율(1 = 100%).
 *  cold: 모든 구간이 영하 7도라면 = 고속 km ÷ 영하 7도 고속 인증 + 도심 km ÷ 영하 7도 도심 인증
 *  warm: 상온이라면 = 전체 km ÷ 상온 인증(복합 — 상온 도심·고속 값은 공개 인증에 없음)
 *  isCold(seg)를 주면 영하 7도 이하 예보 구간만 cold로, 나머지는 warm~cold 사이(범위)로 센다. */
export function tripUse(segs: Seg[], t: TrimKm, isCold?: (s: Seg) => boolean) {
  let lo = 0, hi = 0, coldKm = 0;
  for (const s of segs) {
    const c = s.km / (s.hwy ? t.lowHwyKm : t.lowCityKm);
    const w = s.km / t.roomKm;
    const cold = isCold ? isCold(s) : true;
    if (cold) coldKm += s.km;
    hi += Math.max(c, w);
    lo += cold && isCold ? Math.max(c, w) : w;
  }
  return { lo, hi, coldKm };
}

export function makeup(segs: Seg[]) {
  const hwyKm = segs.filter((s) => s.hwy).reduce((a, s) => a + s.km, 0);
  const km = segs.reduce((a, s) => a + s.km, 0);
  const slowKm = segs.filter((s) => !s.hwy && (s.name.includes("고속도로") || URBAN_EXPRESS.includes(s.name))).reduce((a, s) => a + s.km, 0);
  return { km, hwyKm, cityKm: km - hwyKm, slowKm };
}

/** 다른 사이트가 이 주소로 무료 제공량을 쓰지 않게: 브라우저가 보낸 Referer가 있으면 이 사이트에서 온 것만 */
export function fromThisSite(req: Request) {
  const ref = req.headers.get("referer");
  if (!ref) return true; // 주소창에서 바로 연 경우 등(브라우저 fetch는 보통 붙임)
  try {
    const h = new URL(ref).hostname;
    return h === "winter-range.vercel.app" || h === "localhost" || h === "127.0.0.1" || h.endsWith("-pjw319s-projects.vercel.app");
  } catch { return false; }
}

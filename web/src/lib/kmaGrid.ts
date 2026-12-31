/** 기상청 단기예보 격자(5km, 149×253) ↔ 위경도. 기상청이 공개한 람베르트 정각원추도법 변환 그대로 */
export const NX = 149, NY = 253;

export function toGrid(lat: number, lng: number) {
  const RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
  const D = Math.PI / 180;
  const re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, ol = OLON * D, oa = OLAT * D;
  const sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5));
  const sf = (Math.tan(Math.PI * 0.25 + s1 * 0.5) ** sn * Math.cos(s1)) / sn;
  const ro = (re * sf) / Math.tan(Math.PI * 0.25 + oa * 0.5) ** sn;
  const ra = (re * sf) / Math.tan(Math.PI * 0.25 + lat * D * 0.5) ** sn;
  let th = lng * D - ol;
  if (th > Math.PI) th -= 2 * Math.PI;
  if (th < -Math.PI) th += 2 * Math.PI;
  th *= sn;
  return { x: Math.floor(ra * Math.sin(th) + XO + 0.5), y: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
}

/** 격자 한 장(값 배열, 바다·자료 없음 = null)에서 한 지점 기온. 바닷가라 칸이 비면 바로 옆 칸(최대 2칸)에서 */
export function sample(grid: (number | null)[], lat: number, lng: number): number | null {
  const { x, y } = toGrid(lat, lng);
  for (let r = 0; r <= 2; r++) {
    let best: number | null = null, n = 0, sum = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const gx = x + dx, gy = y + dy;
      if (gx < 1 || gx > NX || gy < 1 || gy > NY) continue;
      const v = grid[(gy - 1) * NX + (gx - 1)];
      if (v != null) { sum += v; n++; }
    }
    if (n) { best = Math.round((sum / n) * 10) / 10; return best; }
  }
  return null;
}

/** API허브 nph-dfs_shrt_grd 응답(쉼표로 이은 숫자, 자료 없음 -99) → 값 배열 */
export function parseGrid(text: string): (number | null)[] | null {
  const vals = text.split(/[\s,]+/).filter(Boolean).map(Number);
  if (vals.length !== NX * NY || vals.some((v) => !Number.isFinite(v))) return null;
  return vals.map((v) => (v <= -90 ? null : v));
}

/** GitHub Actions가 줄여 둔 격자(web/scripts/warm_forecast.py): 첫 줄 발표 시각, 둘째 줄 칸마다 chr(기온 + 80), 자료 없음 '!' */
export function parsePacked(text: string): { tmfc: string; grid: (number | null)[] } | null {
  const nl = text.indexOf("\n");
  const tmfc = text.slice(0, nl), body = text.slice(nl + 1);
  if (nl < 0 || !/^\d{10}$/.test(tmfc) || body.length !== NX * NY) return null;
  const grid: (number | null)[] = new Array(body.length);
  for (let i = 0; i < body.length; i++) {
    const c = body.charCodeAt(i);
    if (c !== 33 && (c < 35 || c > 126)) return null;
    grid[i] = c === 33 ? null : c - 80;
  }
  return { tmfc, grid };
}

import { get } from "node:https";
import { parseGrid, parsePacked } from "./kmaGrid.ts";

/** Next가 감싼 fetch로는 이 응답(340KB, 쉼표 텍스트)이 멈추는 일이 있어 node https로 직접 받음 */
function getText(url: string, ms: number) {
  return new Promise<{ status: number; text: string }>((resolve, reject) => {
    const req = get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.setTimeout(ms, () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

/** 기상청 단기예보 기온 격자(API허브 nph-dfs_shrt_grd, 전국 한 장 = 한 시각). 서버에서만 부름(키).
 *  발표: 02·05·08·11·14·17·20·23시, 10분쯤 뒤부터 받을 수 있음 → 20분 지난 가장 최근 발표를 쓰고, 안 되면 그 전 발표.
 *  한 장 340KB라 같은 발표·같은 시각은 인스턴스 안에서 1시간 다시 씀. 결과는 저장하지 않음. */

const KEY = process.env.KMA_APIHUB_KEY;
const URL = "https://apihub.kma.go.kr/api/typ01/cgi-bin/url/nph-dfs_shrt_grd";
const cache = new Map<string, { at: number; grid: Promise<(number | null)[] | null> }>();

const p2 = (n: number) => String(n).padStart(2, "0");
/** 한국 시각 Date(UTC 필드로 읽음) → YYYYMMDDHH */
const stamp = (k: Date) => `${k.getUTCFullYear()}${p2(k.getUTCMonth() + 1)}${p2(k.getUTCDate())}${p2(k.getUTCHours())}`;
export const kst = (ms: number) => new Date(ms + 9 * 3600e3);

/** 지금 쓸 수 있는 발표 시각 후보(최신 → 그 전) */
export function issues(nowMs: number) {
  const k = kst(nowMs - 20 * 60e3);
  const h = k.getUTCHours();
  const last = [23, 20, 17, 14, 11, 8, 5, 2].find((x) => x <= h);
  const base = new Date(k);
  base.setUTCMinutes(0, 0, 0);
  if (last === undefined) { base.setUTCDate(base.getUTCDate() - 1); base.setUTCHours(23); } else base.setUTCHours(last);
  const prev = new Date(base.getTime() - 3 * 3600e3);
  return [stamp(base), stamp(prev)];
}

async function getGrid(tmfc: string, tmef: string, ms: number) {
  const id = `${tmfc}|${tmef}`;
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 3600e3) return hit.grid;
  const grid = getText(`${URL}?tmfc=${tmfc}&tmef=${tmef}&vars=TMP&authKey=${KEY}`, ms)
    .then(({ status, text }) => {
      const g = status === 200 ? parseGrid(text) : null;
      if (process.env.FC_DEBUG) console.log("fc", tmfc, tmef, status, text.length, g ? "ok" : "bad");
      return g;
    })
    .catch((e) => { if (process.env.FC_DEBUG) console.log("fc", tmfc, tmef, String(e)); return null; });
  if (cache.size > 200) cache.clear();
  cache.set(id, { at: Date.now(), grid });
  const g = await grid;
  if (!g) cache.delete(id); // 실패는 다시 시도할 수 있게
  return g;
}

/** GitHub Actions가 3시간마다 올리는 줄인 격자(장당 37KB). 사이트 서버에서 기상청을 직접 부르면 4장에 11초라 이것을 먼저 읽음 */
const PACKED = "https://github.com/premierbell/winter-range/releases/download/forecast";
const packedCache = new Map<string, { at: number; v: Promise<{ tmfc: string; grid: (number | null)[] } | null> }>();
function getPacked(tmef: string) {
  const hit = packedCache.get(tmef);
  if (hit && Date.now() - hit.at < 15 * 60e3) return hit.v;
  const v = fetch(`${PACKED}/t${tmef}.txt`, { signal: AbortSignal.timeout(4000), cache: "no-store" })
    .then(async (r) => (r.ok ? parsePacked(await r.text()) : null))
    .catch(() => null);
  if (packedCache.size > 100) packedCache.clear();
  packedCache.set(tmef, { at: Date.now(), v });
  v.then((x) => { if (!x) packedCache.delete(tmef); });
  return v;
}

/** 시각(한국, 정시 ms 목록)마다 기온 격자. 시각 수는 호출 쪽에서 제한.
 *  1) GitHub Release의 줄인 격자(발표 25분 뒤 갱신) 2) 없으면 기상청 최신 발표를 직접(4초), 3) 그래도 없으면 3시간 전 발표(기상청은 한 장을 처음 요청받을 때 느림) */
export async function forecastGrids(hoursMs: number[], nowMs = Date.now()) {
  const grids = new Map<number, (number | null)[] | null>();
  const [latest, prev] = issues(nowMs);
  const used = new Map<string, number>();
  const take = (h: number, tmfc: string, g: (number | null)[]) => { grids.set(h, g); used.set(tmfc, (used.get(tmfc) ?? 0) + 1); };
  await Promise.all(hoursMs.map(async (h) => {
    const p = await getPacked(stamp(kst(h)));
    // 줄인 격자가 최신 발표이거나, 직접 부를 키가 없으면 그대로 씀
    if (p && (p.tmfc === latest || !KEY)) return take(h, p.tmfc, p.grid);
    if (KEY) {
      const g = await getGrid(latest, stamp(kst(h)), 4000);
      if (g) return take(h, latest, g);
    }
    if (p) return take(h, p.tmfc, p.grid);
    if (KEY) {
      const g = await getGrid(prev, stamp(kst(h)), 4000);
      if (g) return take(h, prev, g);
    }
    grids.set(h, null);
  }));
  const tmfc = [...used].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { tmfc, grids };
}

import { get } from "node:https";
import { parseGrid } from "./kmaGrid.ts";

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

/** 시각(한국, 정시 ms 목록)마다 기온 격자. 발표에 없는 시각이면 null. 시각 수는 호출 쪽에서 제한 */
/** 시각(한국, 정시 ms 목록)마다 기온 격자. 시각 수는 호출 쪽에서 제한.
 *  기상청은 발표·시각 한 장을 처음 요청받을 때 40초 넘게 걸리는 일이 있다(두 번째부터 0.2초).
 *  그래서 최신 발표에서 4초 안에 못 받은 시각은 3시간 전 발표에서 받는다(그 장은 이미 만들어져 있을 때가 많음). */
export async function forecastGrids(hoursMs: number[], nowMs = Date.now()) {
  const grids = new Map<number, (number | null)[] | null>();
  if (!KEY) return { tmfc: null, grids };
  const [latest, prev] = issues(nowMs);
  const used = new Map<string, number>();
  await Promise.all(hoursMs.map(async (h) => {
    for (const tmfc of [latest, prev]) {
      const g = await getGrid(tmfc, stamp(kst(h)), tmfc === latest ? 4000 : 6000);
      if (g) { grids.set(h, g); used.set(tmfc, (used.get(tmfc) ?? 0) + 1); return; }
    }
    grids.set(h, null);
  }));
  const tmfc = [...used].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { tmfc, grids };
}

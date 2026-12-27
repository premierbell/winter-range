/** '이 조건 기억하기': 공유 링크와 같은 쿼리(차·지역 코드·하루 거리·관측소 번호)만 이 기기 localStorage에 둔다.
 *  위치 좌표·주소는 넣지 않고, 사용자가 버튼을 눌렀을 때만 저장한다. 서버로는 보내지 않는다. */
/** stn·src·seen: 다시 열 때 '기억한 뒤 새로 쌓인 추운 날'을 세려고 둔다(관측소 번호와 그때까지 받은 기온 기록 날짜, 좌표 아님) */
export type Saved = { qs: string; label: string; at: string; stn?: number; src?: "asos" | "aws"; seen?: string };
/** 한국 날짜(YYYY-MM-DD). toISOString은 UTC라 새벽 0~9시에 하루 전 날짜가 된다 */
export const todayKST = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const KEY = "winter-range:saved";
const EVT = "winter-range:saved";

let cache: { raw: string | null; v: Saved | null } = { raw: null, v: null };
function read(): Saved | null {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(KEY); } catch { return null; }
  if (raw === cache.raw) return cache.v;
  let v: Saved | null = null;
  try {
    const x = raw ? JSON.parse(raw) : null;
    if (x && typeof x.qs === "string" && typeof x.label === "string" && typeof x.at === "string") v = x;
  } catch { /* 깨진 값은 없는 것으로 */ }
  cache = { raw, v };
  return v;
}
export const getSaved = () => read();
export const getSavedServer = () => null;
export function subscribeSaved(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => { window.removeEventListener("storage", cb); window.removeEventListener(EVT, cb); };
}
export function setSaved(v: Saved | null) {
  try {
    if (v) window.localStorage.setItem(KEY, JSON.stringify(v));
    else window.localStorage.removeItem(KEY);
  } catch { /* 저장 못 하는 브라우저(사생활 보호 모드 등)는 조용히 넘어감 */ }
  window.dispatchEvent(new Event(EVT));
}

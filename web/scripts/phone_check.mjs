// 휴대폰 폭 점검: 화면 7개 × 폭 6가지를 Chrome(헤드리스)으로 열어 잰다. 의존성 없음(Node 22+ 내장 WebSocket, Chrome DevTools Protocol).
// 쓰는 법: npm run build && npx next start -p 3200 &  →  node scripts/phone_check.mjs [http://localhost:3200]
// 결과: docs/phone.md(표), docs/screenshots/phone-*.png(390px 화면)
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.argv[2] ?? "http://localhost:3200";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const WIDTHS = [320, 360, 390, 412, 768, 1280];
const PAGES = [
  ["첫 화면", "/", "home"],
  ["결과(예시 링크)", "/?cars=hyundai-ioniq6,kia-ray-ev&region=51150&km=40&stn=523", "result"],
  ["차종 페이지", "/car/hyundai-ioniq6", "car"],
  ["지역 페이지", "/region/51150", "region"],
  ["질문 페이지", "/ask/long-distance", "ask"],
  ["소개·방법", "/about", "about"],
  ["목적지 배터리", "/trip?car=hyundai-ioniq6", "trip-page"],
];

const port = 9333;
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "pc-"))}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* 아직 안 뜸 */ }
    await sleep(200);
  }
  throw new Error("Chrome이 뜨지 않음");
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const waits = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;

// 화면에서 잴 것: 가로 넘침, 화면 밖으로 잘린 요소, 가장 작은 글자, 누르는 곳 중 가장 낮은 높이, 40px 미만 누르는 곳 수
const MEASURE = `(() => {
  const vw = document.documentElement.clientWidth;
  const over = document.documentElement.scrollWidth - vw;
  let cut = 0, minFont = 99, minTap = 999, small = 0;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    if (r.right > vw + 1 && !el.closest("[data-scroll-x], .overflow-x-auto, [role=application]")) cut++;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own) minFont = Math.min(minFont, parseFloat(cs.fontSize));
    if (el.matches("a[href], button, select, input, summary, [role=radio]")) {
      if (el.tagName === "A" && cs.display === "inline") continue; // 글줄 속 링크(출처·원문)는 빼고 셈(WCAG 2.5.8 inline 예외)
      const h = (el.tagName === "INPUT" && el.closest("label") ? el.closest("label") : el).getBoundingClientRect().height; // 체크박스는 감싼 label이 누르는 곳
      minTap = Math.min(minTap, h);
      if (h < 40) small++;
    }
  }
  return { over, cut, minFont, minTap: Math.round(minTap), small, height: document.documentElement.scrollHeight };
})()`;

const rows = [];
mkdirSync(join(ROOT, "docs", "screenshots"), { recursive: true });
await send("Page.enable");
for (const [label, path, slug] of PAGES) {
  for (const w of WIDTHS) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: w < 700 ? 844 : 900, deviceScaleFactor: w < 700 ? 2 : 1, mobile: w < 700 });
    await send("Page.navigate", { url: BASE + path });
    await sleep(2500); // 정적 HTML + 기온 파일 불러오기
    const m = await evaluate(MEASURE);
    rows.push({ label, path, w, ...m });
    if (w === 390) {
      const shot = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(ROOT, "docs", "screenshots", `phone-${slug}.png`), Buffer.from(shot.result.data, "base64"));
    }
    process.stdout.write(`${label} ${w}px 넘침 ${m.over}px · 잘림 ${m.cut} · 최소 글자 ${m.minFont}px · 최소 누르는 높이 ${m.minTap}px(40px 미만 ${m.small}곳)\n`);
  }
}
ws.close();
chrome.kill();

const day = new Date().toISOString().slice(0, 10);
const md = [
  "# 휴대폰 폭 점검",
  "",
  `\`web/scripts/phone_check.mjs\`가 화면 ${PAGES.length}개를 폭 ${WIDTHS.length}가지로 헤드리스 Chrome에서 열어 잰 값입니다(${day}, 프로덕션 빌드). 700px 미만은 휴대폰으로 흉내 냅니다(터치·2배 화면). 실제 기기에서 잰 값은 아니고, 실제 기기 화면은 README의 갤럭시 사진입니다.`,
  "",
  "- 가로 넘침: 문서 폭 − 화면 폭(0이면 옆으로 밀리지 않음)",
  "- 잘린 요소: 오른쪽 끝이 화면 밖인 요소(가로 스크롤 칩 줄과 지도는 뺌)",
  "- 누르는 높이: 링크·버튼·선택 칸 중 가장 낮은 것(글줄 속 출처·원문 밑줄 링크는 뺌, WCAG 2.5.8의 inline 예외)",
  "",
  "| 화면 | 폭 | 가로 넘침 | 잘린 요소 | 가장 작은 글자 | 가장 낮은 누르는 곳 | 40px 미만 누르는 곳 | 페이지 길이 |",
  "|---|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.label} \`${r.path.length > 30 ? r.path.slice(0, 30) + "…" : r.path}\` | ${r.w} | ${r.over}px | ${r.cut} | ${r.minFont}px | ${r.minTap}px | ${r.small} | ${r.height}px |`),
  "",
].join("\n");
writeFileSync(join(ROOT, "docs", "phone.md"), md);
console.log("→ docs/phone.md");

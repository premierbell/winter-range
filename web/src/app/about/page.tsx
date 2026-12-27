import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader, SourceLine } from "@/components/SiteChrome";
import { CATALOG } from "@/lib/cars";
import { REGIONS } from "@/lib/regions";
import { KMA_ASOS, KMA_AWS } from "@/lib/source";
import { shortWeek } from "@/lib/format";
import talk from "@/data/winter_talk.json";

const title = "소개·방법 — AI 답변 속 주행거리는 왜 겨울에 안 맞을까";
const description = `최근 4주 AI 답변에 나온 전기차 주행거리 숫자 ${talk.km}개 중 겨울 숫자는 ${talk.coldKm}개뿐이었어요. 그래서 영하 7도 인증값과 우리 동네 겨울 기온으로 다시 계산해요. 계산식, AI 답변 판정 기준, 데이터 출처.`;
export const metadata: Metadata = { title, description, alternates: { canonical: "/about" }, openGraph: { title, description, url: "/about" } };

function Block({ id, h, children }: { id: string; h: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 border-t-2 border-ink pt-5 pb-2">
      <h2 id={id} className="text-[18px] font-bold">{h}</h2>
      <div className="flex flex-col gap-2 text-[14px] leading-relaxed text-sub [&_strong]:text-ink">{children}</div>
    </section>
  );
}

export default function About() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-[760px] flex-col gap-4 px-4 pt-6 pb-16 sm:px-5">
        <section className="flex flex-col gap-2 px-1">
          <SourceLine week={CATALOG.latestWeek} />
          <h1 className="text-[26px] leading-tight font-bold sm:text-[30px]">AI가 말하는 주행거리, 겨울 숫자는 거의 없어요</h1>
          <p className="text-[15px] leading-relaxed text-sub">
            ChatGPT·Claude·Gemini·구글·네이버 AI에게 전기차를 물으면 주행거리를 숫자로 알려 줘요. 그런데 그 숫자가 겨울에도 맞는지는 거의 말해 주지 않아요.
          </p>
        </section>

        <WhySection />

        <h2 className="mt-4 px-1 text-[20px] font-bold">어떻게 계산하나요</h2>

        <Block id="charge" h="며칠에 한 번 충전하나요">
          <p>
            <strong>충전 주기 = 영하 7도 인증 주행거리 × 80% ÷ 하루 거리</strong> (소수점 아래는 버려요)
          </p>
          <ul className="list-disc pl-5">
            <li>80%: 배터리를 끝까지 쓰지 않고 20%는 남겨 둔다고 가정했어요.</li>
            <li>
              주로 달리는 길에 따라 영하 7도 인증의 <strong>도심 / 복합 / 고속도로</strong> 값을 써요(거의 시내 / 반반 / 거의 고속도로). 지금 파는 트림 214개 중 211개가 추울 때는 고속도로 값이 도심보다 커요(상온에서는 7개뿐).
            </li>
            <li>트림을 고르지 않으면 지금 파는 트림 전체의 범위로 보여 줘요.</li>
            <li>난방을 세게 틀거나 영하 15도 아래로 내려가면 인증값보다 더 줄 수 있어요. 결과 화면 아래 &lsquo;겨울에 주행거리를 더 줄이는 것&rsquo;에 정리했어요.</li>
          </ul>
        </Block>

        <Block id="ai" h="AI 답변은 어떻게 보여 주나요">
          <p>
            GenRank.com이 매주 ChatGPT·Claude·Gemini·구글 AI 개요·네이버 AI 브리핑·네이버 AI탭에 전기차 질문을 하고 저장한 답변에서, 차 이름이 나온 줄만 짧게 옮겨요(최근 4주, 차종당 최대 8개). 답변마다 질문 페이지와 측정 주를 함께 적고, 언급 순위를 다시 매기지 않아요.
          </p>
          <p>
            <strong>&lsquo;공식값과 같아요&rsquo;</strong>는 다섯 가지가 모두 맞을 때만 붙여요. ① 이름이 트림 하나로 특정되고 ② 그 이름과 같은 줄의 숫자가 ③ 그 트림의 국내 인증 상온값이나 표시 주행거리와 정확히 같고 ④ &lsquo;약·~대·이상&rsquo; 같은 대략 표현이 아니고 ⑤ 여러 트림·여러 차를 한꺼번에 말한 줄이 아닐 때.
          </p>
          <p>
            <strong>&lsquo;국내 공식값과 다른 숫자예요&rsquo;</strong>는 자동으로 붙이지 않아요. 원문을 사람이 읽고 확인한 것만 표시해요. 숫자를 자동으로 뽑으면 같은 줄의 다른 차 숫자를 잡는 일이 있어서예요.
          </p>
          <p>결과 카드 맨 위의 &lsquo;AI가 말한 주행거리&rsquo;도 &lsquo;공식값과 같아요&rsquo; 답변의 숫자만 써요. 없으면 표시 주행거리를 보여 줘요.</p>
        </Block>

        <Block id="cold" h="영하 7도 이하인 날은 어떻게 세나요">
          <p>
            고른 시간대(기본: 출퇴근 7–9시·18–20시)의 정시 기온 중 <strong>한 번이라도 영하 7도 이하</strong>였던 날을 하루로 세요. 영하 7도는 전기차 겨울 주행거리 인증 조건과 같은 온도예요. 겨울 = 12월~2월이고, 영하 15도 이하인 날은 따로 알려 줘요.
          </p>
          <ul className="list-disc pl-5">
            <li>
              <strong>시군구 대표 관측소</strong>: 시군구 중심에서 가장 가까운 기상청 종관기상관측(ASOS) 관측소예요({REGIONS.length}곳).
            </li>
            <li>
              <strong>동네 관측소</strong>: 같은 시군구 안의 방재기상관측(AWS) 관측소를 골라 다시 셀 수 있어요. 예를 들어 용인시는 24–25 겨울에 관측소에 따라 21일에서 49일까지 차이가 났어요.
            </li>
            <li>그 시간대 기록이 빠진 날은 &lsquo;기록 빠진 날&rsquo;로 따로 세고, 추운 날로 치지 않아요.</li>
            <li>올겨울 숫자는 매일 새벽 전날까지 기록으로 갱신해요. 최근 3일은 매일 다시 받아서, 늦게 올라온 기록도 채워요.</li>
          </ul>
        </Block>

        <Block id="charger" h="충전소 지도">
          <p>
            한국환경공단 전기차 충전소 정보에서 <strong>누구나 쓸 수 있는 곳</strong>만 보여 줘요. 아파트, 그리고 &lsquo;외부인 사용불가&rsquo;처럼 이용 제한이 적힌 곳은 뺐어요. 급속은 50kW 이상이에요. 주 1회 갱신하고, 지금 비어 있는지는 충전 앱에서 확인해 주세요.
          </p>
        </Block>

        <Block id="source" h="출처">
          <ul className="list-disc pl-5">
            <li>
              AI 답변: <a href="https://www.genrank.com" className="underline">Source: GenRank.com</a> (최근 4주 측정)
            </li>
            <li>주행거리: 국립환경과학원 자동차 인증(상온·영하 7도, 도심·복합·고속도로), 한국에너지공단 표시연비</li>
            <li>{KMA_ASOS}</li>
            <li>{KMA_AWS}</li>
            <li>충전소: 한국환경공단 전기자동차 충전소 정보(공공데이터포털)</li>
            <li>참고 가격: 행정안전부 시가표준액 2026</li>
          </ul>
          <p className="text-[12px] text-faint">
            기상청 자료는 공공누리 출처표시 조건으로 이용했어요. 코드와 데이터 처리 과정은 <a href="https://github.com/premierbell/winter-range" className="underline">GitHub</a>에 있어요.
          </p>
        </Block>

        <Link href="/" className="flex min-h-10 items-center self-start px-1 text-[13px] font-medium text-brand">우리 동네로 계산하러 가기 ›</Link>
        <SiteFooter />
      </main>
    </>
  );
}

const LEVELS = [
  { id: "none", label: "겨울 이야기 없음", color: "#d1d6db" },
  { id: "warn", label: "“겨울엔 줄어요” 경고만", color: "#a9d0ec" },
  { id: "rate", label: "“20~30% 줄어요” 같은 일반 비율만", color: "#2b6a94" },
  { id: "car", label: "그 차의 겨울 숫자", color: "#1f5f8a" },
] as const;

function WhySection() {
  const lv = talk.levels as Record<string, number>;
  const total = talk.withKm;
  const pct = (n: number) => Math.round((n / total) * 100);
  return (
    <section aria-labelledby="why" className="flex flex-col gap-4 border-t-2 border-ink pt-5 pb-2">
      <h2 id="why" className="text-[18px] font-bold">AI 답변을 세어 봤어요</h2>
      <p className="text-[15px] leading-relaxed text-sub">
        최근 4주({shortWeek(talk.weeks[0])}~{shortWeek(talk.weeks.at(-1)!)} 주) GenRank.com이 저장한 전기차 질문 답변 {talk.answers}편에서, 주행거리를 숫자로 말한 답은 {total}편이었어요. 그 안의 주행거리 숫자{" "}
        <strong className="text-ink">{talk.km}개 중 겨울 주행거리 숫자는 {talk.coldKm}개</strong>뿐이었어요. 나머지 숫자는 겨울에 얼마나 줄어드는지 말해 주지 않아요.
      </p>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] text-sub">주행거리를 숫자로 말한 답 {total}편은 겨울을 이렇게 다뤘어요</p>
        <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={LEVELS.map((l) => `${l.label} ${lv[l.id] ?? 0}편`).join(", ")}>
          {LEVELS.map((l) => (lv[l.id] ? <div key={l.id} style={{ width: `${(lv[l.id] / total) * 100}%`, background: l.color }} /> : null))}
        </div>
        <ul className="flex flex-col gap-1 text-[14px]">
          {LEVELS.map((l) => (
            <li key={l.id} className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: l.color }} />
              <span className="flex-1 text-sub">{l.label}</span>
              <span className="font-medium tabular-nums">{lv[l.id] ?? 0}편 · {pct(lv[l.id] ?? 0)}%</span>
            </li>
          ))}
        </ul>
      </div>

      {talk.examples.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[15px] font-bold">그 차의 겨울 숫자를 말한 답</h3>
          {talk.examples.map((e) => (
            <figure key={e.text} className="flex flex-col gap-1.5 rounded-md border border-line p-4">
              {e.verdict && (
                <span className={`self-start rounded-md px-2 py-0.5 text-[12px] font-medium ${e.verdict === "same" ? "bg-[#e8f7ee] text-[#16794c]" : "bg-[#fff1e6] text-[#b4530b]"}`}>
                  {e.verdict === "same" ? "공식값과 같아요" : "다른 차종 인증값과 같아요"}
                </span>
              )}
              <blockquote className="text-[14px] leading-relaxed">&ldquo;{e.text}&rdquo;</blockquote>
              <figcaption className="text-[12px] text-faint">
                {e.ai} · <a href={e.qUrl} target="_blank" rel="noopener" className="underline">&lsquo;{e.question}&rsquo;</a> · {shortWeek(e.week)} 주 · Source: GenRank.com
              </figcaption>
              {e.note && <p className="text-[12px] text-sub">{e.note}</p>}
            </figure>
          ))}
        </div>
      )}

      <p className="text-[15px] leading-relaxed text-sub">
        전기차는 추우면 배터리와 난방 때문에 덜 가요. 국내에서 파는 차 {CATALOG.cars.length}종은 모두 <strong className="text-ink">영하 7도에서 잰 인증 주행거리</strong>가 따로 있어요. 이 사이트는 AI가 말한 숫자 옆에 그 겨울 숫자를 놓고, 우리 동네가 실제로 그만큼 추운 날이 며칠인지, 그런 날 며칠에 한 번 충전해야 하는지 보여 줘요.
      </p>
      <p className="text-[12px] text-faint">
        세는 기준: 세 자리 km 숫자가 있는 답만. 한 답은 가장 높은 단계 하나로. &lsquo;그 차의 겨울 숫자&rsquo;는 km 숫자 바로 앞에 저온·겨울·영하가 있거나(예: 저온 606km), 바로 뒤에 &lsquo;의 겨울&rsquo;이 붙거나(440km의 겨울 주행거리), &lsquo;저온 유지율 N%&rsquo;일 때. 사례 아래 메모는 사람이 국내 인증값과 대조한 것. 새 주 측정이 나오면 다시 세요.
      </p>
    </section>
  );
}

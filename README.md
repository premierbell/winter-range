# 겨울 주행거리

**우리 동네 겨울엔 며칠에 한 번 충전할까?** 전기차 영하 7도 인증 주행거리와 기상청 동네 관측 기록으로 계산하고, AI가 말한 주행거리(GenRank.com)와 나란히 봅니다.

https://winter-range.vercel.app

## 쓰는 사람과 때

전기차 계약서에 도장 찍기 전날 밤. 딜러도 AI도 "한 번 충전에 500km"라고 했는데, 우리 동네 영하 7도 아침에도 그만큼 가는지, 그러면 며칠에 한 번 충전해야 하는지 알고 싶은 사람. 이미 전기차를 타는데 첫 한파 예보를 본 사람도 같은 화면을 엽니다.

## 다른 점

- AI가 말한 숫자에서 출발해, **우리 동네가 실제로 그만큼 추웠던 날 수**에 도착합니다. 순위표나 AI 비교가 아닙니다.
- 같은 시·군·구 안에서도 추운 날이 크게 다릅니다(지난겨울 강릉 시내 7일, 바닷가 주문진 20일). 그래서 시·군·구 대표 관측소가 아니라 **읍·면·동 관측소(전국 737곳)**까지 골라 셉니다.
- **갈 길과 출발 시각을 고르면 그 시각 기상청 예보로** 배터리를 몇 % 쓰는지 봅니다. 길을 10km씩 나눠 지나는 시각의 예보 기온을 붙이고, 영하 7도 이하 예보 구간은 영하 7도 인증(고속도로·도심 따로)으로 셉니다. 예: 내일 아침 7시 서울 종로구 → 강릉역, 223km 중 222km가 영하 7도 이하 예보(가장 추운 곳 영동고속도로 −19°) → 아이오닉 6 편도 49%, 왕복 99% → "가서 한 번 충전하고 와야 해요".
- 결과는 "며칠에 한 번 충전"과 **그래서 할 일**(주 1회 충전 계획 / 주 2회쯤 / 집·회사에서 자주 충전할 수 있는지)로 끝나고, 바로 그 동네 충전소 지도로 이어집니다.

## 기능별로 볼 곳

| 항목 | 화면 | 코드 |
|---|---|---|
| 독창성 | 첫 화면: 기본값(아이오닉 6 · 강릉 주문진읍 · 하루 40km)이 들어간 답 "7~9일에 한 번"과 지난겨울 90일 달력(주문진 20칸 vs 강릉 시내 7칸) | [`HomeHero.tsx`](web/src/components/HomeHero.tsx)의 `Calendar`, `calOf` |
| 데이터의 새 쓰임 | 첫 화면 아래 'AI 답변에서 찾은 것': 숫자 426개 중 겨울 숫자 2개(점 426개), AI 원문 + 공식값 대조, 장거리 질문 23대 중 12대는 영하 7도 400km 미만(막대) | [`HomeFindings.tsx`](web/src/components/HomeFindings.tsx), [`build_winter_talk.py`](web/scripts/build_winter_talk.py), [`build_quotes.py`](web/scripts/build_quotes.py) |
| 사용자와 문제 | 첫 화면 첫 줄과 기본값 답, '내 차·동네로 계산하기'로 바로 아래 계산기 · 결과 맨 위·아래 '조건 기억하기' → 다음에 첫 화면 맨 위에 **기억한 뒤 새로 쌓인 추운 날**(예: "기억한 뒤 12/16~12/26(11일) 출퇴근 시간에 영하 7도 이하였던 날 1일") · 기온은 매일 새벽 갱신 | [`saved.ts`](web/src/lib/saved.ts), [`SavedResult.tsx`](web/src/components/SavedResult.tsx), [`weather.ts`](web/src/lib/weather.ts)의 `coldSince`(테스트 [`calc.test.ts`](web/tests/calc.test.ts)), `Results.tsx`의 `RememberCard` |
| 핵심 기능 | 결과: 차마다 AI가 말한 거리 → 영하 7도 인증 → 며칠에 한 번 → **그래서 할 일** → **AI가 추천한 차라면**(GenRank 질문 6개 중 하나를 고르면 그 질문에 AI가 말한 차 전부를 내 하루 거리로 다시 세어 '주 1회 충전으로 되는 차 N대', 차마다 GenRank 차 페이지 링크와 '비교에 넣기') → 근처 충전소 지도·보조금 · 결과 링크 보내기. 첫 화면에도 같은 계산(장거리 23대 중 17대) | [`AskInResult.tsx`](web/src/components/AskInResult.tsx), [`asks.ts`](web/src/lib/asks.ts)(GenRank 답변 → 질문별 차 목록), [`charge.ts`](web/src/lib/charge.ts)의 `chargeEvery`, `chargePlan`, `bestTrim`(테스트 [`calc.test.ts`](web/tests/calc.test.ts)), [`Results.tsx`](web/src/components/Results.tsx), [`ChargerMap.tsx`](web/src/components/ChargerMap.tsx) |
| 길 하나 다녀오기(예보) | 따로 열리는 페이지 [`/trip`](https://winter-range.vercel.app/trip)(첫 화면 입구 "목적지까지 배터리 몇 % 쓸까?", 머리말, 차종 페이지에서 그 차를 골라 둔 채로 들어옴. 사는 곳·하루 거리는 묻지 않고 차·출발지·도착지·출발 시각만)과 결과 중간 "이 길 다녀오면 배터리 몇 %?"(사는 곳이 출발지): 출발지·도착지 검색(도로명 주소와 장소 이름을 함께 찾고 종류를 붙임, '고려대 정문' 같은 약칭은 '고려대학교'로 다시 찾음) 또는 출발지 "현재 위치" → 출발 시각(지금/오늘 저녁 6시/내일 아침 7시/내일 저녁 6시/시각 직접 고르기: 오늘·내일 중 1시간 단위) → 맨 위에 차마다 편도·왕복 %(큰 숫자)와 판단, 계산한 트림의 영하 7도 고속도로·도심 인증값, 트림을 안 골랐으면 가장 짧은 트림의 % → 아래에 거리·시간·고속/도심 km, 영하 7도 이하 예보 구간을 칠한 길 띠, 출발→가장 추운 곳→도착 기온. `/trip`은 입력 전에 12/31 계산 예와 "같은 길을 지금 예보로 계산해 보기" 버튼, 고른 차 "바꾸기" | [`trip/page.tsx`](web/src/app/trip/page.tsx), [`TripPlanner.tsx`](web/src/components/TripPlanner.tsx), [`TripCheck.tsx`](web/src/components/TripCheck.tsx), [`api/trip/route.ts`](web/src/app/api/trip/route.ts)(카카오모빌리티 길찾기 + 예보), [`trip.ts`](web/src/lib/trip.ts)의 `isHwy`, `toSegs`, `tripUse`, [`forecast.ts`](web/src/lib/forecast.ts), [`kmaGrid.ts`](web/src/lib/kmaGrid.ts)(테스트 [`calc.test.ts`](web/tests/calc.test.ts)) |
| 디자인과 만듦새 | 카드·그림자·그라데이션·이모지 없이 2px 가로줄로 나눔. 색은 남색(#18232e)과 '영하 7도 이하'만 칠하는 겨울 파랑(#1f5f8a) · 큰 답은 Noto Sans KR 900 · 휴대폰 6폭 점검표 [`docs/phone.md`](docs/phone.md) | [`globals.css`](web/src/app/globals.css), [`phone_check.mjs`](web/scripts/phone_check.mjs) |
| 검색 노출 | 차종 49개 `/car/{차}`, 지역 `/region/{코드}`, 질문 6개 `/ask/{질문}`, 목적지 배터리 `/trip`, 모두 정적 HTML · 페이지마다 제목·설명·공유 그림 | 각 `page.tsx`의 `generateMetadata`, `opengraph-image.tsx`, [`sitemap.ts`](web/src/app/sitemap.ts) |
| GenRank.com 연결 | AI 인용마다 AI 이름·질문·측정 주·GenRank 질문 페이지 링크, 차마다 GenRank 차 페이지 링크, 첫 화면 질문 6개마다 GenRank 답변 링크 | [`update_genrank.py`](web/scripts/update_genrank.py), [`CarCard.tsx`](web/src/components/CarCard.tsx) |
| 안정성 | 기온: 불러오는 중 → 8초 넘으면 "평소보다 오래 걸려요"+다시 불러오기 → 실패 문구 · 길찾기: 찾는 중 → 6초 넘으면 "평소보다 오래 걸려요", 실패 문구+다시 찾기, 예보를 못 받으면 영하 7도로 계산했다고 알림 · 충전소: 불러오는 중 / 실패+다시 불러오기 / "조건에 맞는 공용 충전소가 없어요" · 검색 결과 없음 · 갱신 실패 시 테스트가 막아 이전 배포 유지 | `Results.tsx`(`waiting`, `slow`, `err`), `TripCheck.tsx`, `api/trip/route.ts`, `ChargerMap.tsx`, [`update-data.yml`](.github/workflows/update-data.yml) |

실행은 `cd web && npm install && npm run dev`(Node 22.18+, 키 없이 실행), 쓴 GenRank API는 `GET /api/v2/categories/products-vehicles-ev/questions`, `GET /api/v2/questions/{slug}/history`, `GET /api/v2/questions/{slug}/results?week=`입니다(GitHub Actions에서만 호출, 키는 Secrets). 자세히는 아래 [실행](#실행)과 [데이터와 API](#데이터와-api).

| 첫 화면(390px) | 결과(390px) | 질문별(390px) |
|---|---|---|
| <img src="docs/screenshots/phone-home.png" width="220" alt="첫 화면: 기본값 답 7~9일에 한 번과 지난겨울 달력"> | <img src="docs/screenshots/phone-result.png" width="220" alt="결과: 차마다 며칠에 한 번 충전과 그래서 할 일"> | <img src="docs/screenshots/phone-ask.png" width="220" alt="장거리 질문에 AI가 말한 차를 영하 7도 인증으로"> |

| 길 하나 다녀오기(390px, `/trip` 예시 버튼 → 내일 아침 7시 종로구청 → 강릉역) | 목적지 배터리 `/trip`(입력 전 첫 HTML) |
|---|---|
| <img src="docs/screenshots/phone-trip.png" width="220" alt="/trip 예시 버튼: 종로구청 → 강릉역 내일 아침 7시, 218km 중 217km 영하 7도 이하 예보, 아이오닉 6 편도 46% 왕복 92%"> | <img src="docs/screenshots/phone-trip-page.png" width="220" alt="목적지까지 배터리 몇 % 쓸까? 예시 한 번과 차 고르기, 출발지·도착지 검색"> |

헤드리스 Chrome 390px 화면입니다([`phone_check.mjs`](web/scripts/phone_check.mjs)). 실제 갤럭시(삼성 인터넷)에서 찍은 화면은 아래 [휴대폰 화면](#휴대폰-화면)에 있습니다(12/26, 개편 전).

## 확인할 수 있는 증거

위 표의 내용을 코드·측정값으로 바로 볼 수 있게 모았습니다. 줄 번호는 이 커밋 기준입니다.

### 휴대폰 폭 측정(헤드리스 Chrome, 2026-12-31, 프로덕션 빌드)

화면 7개를 폭 320·360·390·412·768·1280px로 열어 잰 값입니다. 전체 42칸 표는 [`docs/phone.md`](docs/phone.md), 측정 스크립트는 [`phone_check.mjs`](web/scripts/phone_check.mjs)입니다(의존성 없이 Chrome DevTools Protocol로 `Emulation.setDeviceMetricsOverride` → 문서 폭·요소 위치·누르는 곳 높이 측정 → 390px 화면 저장).

| 화면 | 6폭 모두 가로 넘침 | 잘린 요소 | 가장 작은 글자 | 가장 낮은 누르는 곳 | 40px 미만 누르는 곳 | 390px 페이지 길이 |
|---|---|---|---|---|---|---|
| 첫 화면 `/` | 0px | 0 | 11px | 40px | 0 | 4243px |
| 결과(예시 링크) | 0px | 0 | 11px | 40px | 0 | 10646px |
| 차종 `/car/hyundai-ioniq6` | 0px | 0 | 11px | 40px | 0 | 2555px |
| 지역 `/region/51150` | 0px | 0 | 11px | 40px | 0 | 2119px |
| 질문 `/ask/long-distance` | 0px | 0 | 12px | 40px | 0 | 4746px |
| 소개 `/about` | 0px | 0 | 12px | 40px | 0 | 3561px |
| 목적지 배터리 `/trip` | 0px | 0 | 12px | 40px | 0 | 1638px |

처음 쟀을 때는 40px 미만 누르는 곳이 화면마다 2~47곳(차 이름 칩 19px, 체크박스 20px 등)이었고, 모두 40px 이상으로 키운 뒤 다시 잰 값입니다. 글줄 속 출처 밑줄 링크는 WCAG 2.5.8 inline 예외라 뺐습니다.

390px 첫 화면(높이 844px)에서 각 요소가 놓이는 위치입니다(위에서부터, 같은 헤드리스 Chrome으로 `getBoundingClientRect` 측정). 첫 화면 한 장 안에 질문 → 예시 조건 → 큰 답("7~9일에 한 번") → AI가 추천한 차들로 다시 센 결과가 들어갑니다.

| 위치 | 요소 | 글꼴·색 |
|---|---|---|
| 97px | 제목 "우리 동네 겨울엔 며칠에 한 번 충전할까?" | Noto Sans KR 26px 700, 남색 #18232e |
| 237px | 예시 조건 3칸(차 · 동네 · 하루 거리), 위아래 2px 줄 | 15px 700 |
| 340px | 큰 답 "7~9일에 한 번" | 44px 900, 겨울 파랑 #1f5f8a |
| 555px | "AI가 추천한 차들로 다시 세면": 장거리 질문에 AI 6곳이 말한 23대 중 주 1회 충전으로 되는 차 17대 | 15px, 숫자만 #1f5f8a |
| 842px | 지난겨울 90일 달력 두 개(주문진 20칸 vs 강릉 시내 7칸) | 영하 7도 이하인 날만 #1f5f8a로 칠함 |
| 1108px | '내 차·동네로 계산하기' 버튼(높이 48px) | 남색 바탕 흰 글자 |
| 1317px | 계산기 "어떤 차가 궁금해요?" | 20px 700 |

바탕은 옅은 회청색 #f2f5f7, 본문 16px, 보조 글자 #4a5867. 색은 남색과 겨울 파랑 둘만 쓰고, 파랑은 '영하 7도'에 관한 숫자와 칸에만 칠합니다.

반응형은 휴대폰 폭을 기본으로 짜고 넓은 화면에서만 바꿉니다.

```tsx
// web/src/app/page.tsx:16 — 본문 폭 760px, 휴대폰 좌우 16px
<main className="mx-auto flex max-w-[760px] flex-col gap-8 px-4 pt-6 pb-16 sm:px-5">
// web/src/components/HomeHero.tsx:72, 94 — 제목 26→32px, 큰 답 44→56px
<h1 className="text-[26px] leading-tight font-bold sm:text-[32px]">
<p className="mt-0.5 text-[44px] leading-none font-black ... sm:text-[56px]">
// web/src/app/page.tsx:44 — 차종별·지역별 링크: 휴대폰 1열, 넓은 화면 2열
<nav className="grid grid-cols-1 gap-3 sm:grid-cols-2">
```

### 빈 결과·느린 응답·오류를 화면에서 알림

| 상황 | 화면에 나오는 말 | 코드 |
|---|---|---|
| 기온 기록을 받는 중 | "기상청 관측 기록을 불러오는 중…" (`role="status"`) | [`Results.tsx:191-192`](web/src/components/Results.tsx#L191-L192) |
| 8초 넘게 안 옴 | "기상청 기록을 받는 데 평소보다 오래 걸리고 있어요." + **다시 불러오기** 버튼 | [`Results.tsx:71`](web/src/components/Results.tsx#L71)(`setTimeout(…, 8000)`), [`:191-197`](web/src/components/Results.tsx#L191-L197) |
| 기온 파일 응답 오류 | "기온 자료를 못 불러왔어요." + 다시 불러오기 (`role="alert"`) | [`weather.ts:34`](web/src/lib/weather.ts#L34), [`Results.tsx:201`](web/src/components/Results.tsx#L201) |
| 인터넷 끊김 | "인터넷 연결이 끊겨 기온 자료를 못 불러왔어요." | [`weather.ts:37`](web/src/lib/weather.ts#L37) |
| 길 찾는 중 / 6초 넘음 | "길을 찾는 중…" → "길찾기가 평소보다 오래 걸려요." (`role="status"`) | [`TripCheck.tsx:63, 144`](web/src/components/TripCheck.tsx#L144) |
| 길찾기 실패 | "길찾기 서버가 답하지 않아요." / "길찾기가 오래 걸려 멈췄어요." / "길을 찾지 못했어요: …" + **다시 찾기** (`role="alert"`) | [`api/trip/route.ts:41-49`](web/src/app/api/trip/route.ts#L41-L49), [`TripCheck.tsx:149`](web/src/components/TripCheck.tsx#L149) |
| 예보를 못 받음 | 길 결과는 그대로 + "예보 기온을 받지 못해 모든 구간을 영하 7도로 보고 계산했어요." | [`TripCheck.tsx:185`](web/src/components/TripCheck.tsx#L185), `api/trip/route.ts`(예보 실패 시 `temp: null`) |
| 일부 구간만 예보를 못 받음 | "예보를 받은 ○km 중 …" + "나머지 ○km는 기상청 예보를 받지 못했어요"(길 띠에 회색 빗금) + **예보 다시 받기**. 기상청은 한 장을 처음 요청받을 때 40초 넘게 걸리는 일이 있어 4초 안에 안 오면 3시간 전 발표에서 받음 | [`TripCheck.tsx:188`](web/src/components/TripCheck.tsx#L188), [`forecast.ts`](web/src/lib/forecast.ts)의 `forecastGrids` |
| 장소 검색 0건 / 실패 | "'○○'로 찾은 곳이 없어요." / "장소 검색 서버가 답하지 않아요." | [`TripCheck.tsx:117-118`](web/src/components/TripCheck.tsx#L117-L118), [`api/place/route.ts`](web/src/app/api/place/route.ts) |
| 충전소 받는 중 / 실패 | "충전소 목록을 불러오는 중…" / "충전소 정보를 불러오지 못했어요." + 다시 불러오기 | [`ChargerMap.tsx:146-147, 169`](web/src/components/ChargerMap.tsx#L146-L169) |
| 충전소 0곳 | "○○에는 이 조건에 맞는 공용 충전소가 없어요." + '공용'을 눌러 보라는 안내 | [`ChargerMap.tsx:171-172`](web/src/components/ChargerMap.tsx#L171-L172) |
| 지도 실패 | "지도를 불러오지 못했어요. 아래 목록으로 볼 수 있어요." | [`ChargerMap.tsx:190`](web/src/components/ChargerMap.tsx#L190) |
| 지역 검색 0건 | "'○○'로 찾은 곳이 없어요. 시·군·구 이름이나 동 이름으로 다시 찾아 주세요." | [`RegionQuestion.tsx:224`](web/src/components/RegionQuestion.tsx#L224) |
| 차 검색 0건 | "최근 4주 AI 답변에 나온 차 중에 '○○'가 없어요." | [`CarPicker.tsx:144`](web/src/components/CarPicker.tsx#L144) |
| 데이터 갱신 실패 | 테스트가 배포를 막아 마지막 정상 데이터가 그대로 보임 | [`update-data.yml`](.github/workflows/update-data.yml) |

처리 코드 일부를 그대로 옮깁니다(전체는 링크한 줄).

```ts
// web/src/lib/weather.ts:31-42 — 응답 오류와 연결 끊김을 다른 문구로, 실패는 기억하지 않아 '다시 불러오기'가 새로 받음
fetch(`${base(src)}/${stn}.json`)
  .then(
    (r) => {
      if (!r.ok) throw new Error("기온 자료를 못 불러왔어요.");
      return r.json() as Promise<StationWeather>;
    },
    () => { throw new Error("인터넷 연결이 끊겨 기온 자료를 못 불러왔어요."); },
  )
  .catch((e: Error) => {
    cache.delete(k);
    throw e;
  })
```

```tsx
// web/src/components/Results.tsx:69-73, 191-200 — 8초 넘게 안 오면 '느려요' + 다시 불러오기
useEffect(() => {
  if (!waiting) return;
  const t = setTimeout(() => setSlowKey(`${key}#${tries}`), 8000);
  return () => clearTimeout(t);
}, [waiting, key, tries]);
// …
{waiting && (
  <div role="status">
    <p>{slow ? "기상청 기록을 받는 데 평소보다 오래 걸리고 있어요." : "기상청 관측 기록을 불러오는 중…"}</p>
    {slow && <button onClick={() => { setGot(null); setTries((t) => t + 1); }}>다시 불러오기</button>}
  </div>
)}
```

```tsx
// web/src/components/ChargerMap.tsx:145-152, 170-175 — 충전소 실패와 0곳(className 등은 줄임)
{failed === code && (
  <div role="alert"><p>충전소 정보를 불러오지 못했어요.</p><button onClick={…}>다시 불러오기</button></div>
)}
{data && shown.length === 0 && (
  <p role="status">{place}에는 이 조건에 맞는 공용 충전소가 없어요. 위에서 '공용'을 눌러 보세요.</p>
)}
```

### 페이지마다 다른 제목·설명·공유 그림

배포된 페이지의 첫 HTML에서 그대로 읽은 값입니다(2026-12-28). 각 페이지의 `generateMetadata`([`car/[key]/page.tsx:24`](web/src/app/car/%5Bkey%5D/page.tsx#L24), [`region/[code]/page.tsx:22`](web/src/app/region/%5Bcode%5D/page.tsx#L22), [`ask/[slug]/page.tsx:29`](web/src/app/ask/%5Bslug%5D/page.tsx#L29))와 폴더마다 있는 `opengraph-image.tsx`가 만듭니다.

| 주소 | `<title>` | `og:image` |
|---|---|---|
| `/` | 겨울 주행거리 — 우리 동네 겨울엔 며칠에 한 번 충전할까? | `/opengraph-image` |
| `/car/hyundai-ioniq6` | 현대 아이오닉 6 겨울 주행거리 — AI가 말한 숫자와 영하 7도 인증값 | `/car/hyundai-ioniq6/opengraph-image` |
| `/region/51150` | 강원 강릉시 겨울 전기차 주행거리 — 영하 7도 이하인 날은 며칠? | `/region/51150/opengraph-image` |
| `/ask/long-distance` | AI에게 "장거리 주행에 좋은 전기차는?" — 말한 전기차 23대의 겨울 주행거리 | `/ask/long-distance/opengraph-image` |
| `/trip` | 목적지까지 배터리 몇 % 쓸까? — 출발 시각 기상청 예보 기온으로 | `/trip/opengraph-image` |
| `/about` | 소개·방법 — AI 답변 속 주행거리는 왜 겨울에 안 맞을까 | `/about/opengraph-image` |

설명(meta description)도 페이지마다 그 페이지 숫자로 씁니다. 예: `/car/hyundai-ioniq6` "현대 아이오닉 6 표시 주행거리 428~562km, 영하 7도 인증 382~453km(겨울에 80~91% 남음). 최근 4주 AI 답변 8개와 나란히 보고…"

### GenRank.com 링크가 붙은 곳

배포된 첫 HTML에 들어 있는 서로 다른 GenRank.com 링크 수: 첫 화면 8개, `/car/hyundai-ioniq6` 5개, `/ask/long-distance` 2개, `/about` 3개, `/region/51150` 1개.

- 첫 화면: 예시 답의 AI 인용 → 그 답변의 GenRank 질문 페이지, 예시 차 → GenRank 차 페이지, 'AI 답변에서 찾은 것' 인용 2개 → 원문, 장거리 막대 → 그 질문, 질문 6개마다 → 그 질문의 AI 답변
- 결과·차종 페이지: 차 카드마다 AI 인용 옆에 AI 이름·질문·측정 주 + 원문 링크, 차 이름 옆 GenRank 차 페이지 링크([`CarCard.tsx`](web/src/components/CarCard.tsx))
- 질문 페이지: 맨 위 그 질문의 GenRank 페이지, 차 목록 줄마다 그 차의 GenRank 페이지([`AskRanking.tsx`](web/src/components/AskRanking.tsx))

## 왜 만들었나

ChatGPT·Claude·Gemini·구글·네이버 AI에게 전기차를 물으면 주행거리를 숫자로 알려 줍니다. 그런데 그 숫자가 겨울 기준이라고 밝힌 경우는 거의 없습니다. GenRank.com이 저장한 최근 4주(12/6~12/27 주) AI 답변에서 주행거리 숫자 426개를 세어 보니 **겨울 주행거리라고 밝힌 숫자는 2개**뿐이었습니다([소개 페이지](https://winter-range.vercel.app/about), 매주 새 측정이 나오면 다시 셈. 바로 전 4주는 527개 중 2개). 나머지 424개가 모두 상온값이라는 뜻은 아니고, 겨울에 얼마나 줄어드는지를 숫자로 알려 주지 않는다는 뜻입니다.

이 서비스는 AI가 말한 숫자 옆에 **국내 영하 7도 인증 주행거리**를 놓고, **우리 동네가 실제로 그만큼 추운 날이 며칠인지**, 그런 날 **며칠에 한 번 충전해야 하는지**를 보여 줍니다. 겨울에 전기차를 사려는 사람, 이미 타는데 겨울 충전이 걱정인 사람이 대상입니다.

## GenRank 데이터를 어떻게 썼나

GenRank 데이터가 없으면 이 서비스의 출발점(문제)도, 고를 차 목록도, 질문별 페이지도 없습니다.

| 어디에 | 무엇을 |
|---|---|
| 문제 발견 | 최근 4주 AI 답변 144편의 주행거리 숫자 426개 중 겨울이라고 밝힌 숫자 2개 → [소개 페이지](https://winter-range.vercel.app/about) |
| 고를 차 목록 | 최근 4주 AI 답변에 나온 차(49개 차종)에서 고름. 이번 주에 나온 차를 먼저 보여 줌(추천 순위 아님). 처음 보는 차 이름은 화면에 쓰지 않고 검토 목록(`web/src/data/genrank_review.json`)에 올림 |
| 차 카드 | AI가 한 말(짧은 인용) → 국내 영하 7도 인증 → 우리 동네에서 며칠에 한 번 충전 |
| 질문별 페이지 `/ask/…` | GenRank가 AI에게 매주 묻는 질문 6개(예: "장거리 주행에 좋은 전기차는?")마다 AI가 말한 차를 모아 영하 7도 인증으로 다시 봄. 예: 장거리 질문에 나온 23대 중 영하 7도 400km를 넘는 트림이 있는 차는 11대. 3대까지 골라 바로 우리 동네 계산으로 |
| 출처 확인 | 인용마다 AI 이름·질문·측정 주와 GenRank 질문 페이지(`genrank.com/ko-kr/q/{질문}`) 링크, 차마다 GenRank 차 페이지(`genrank.com/ko-kr/e/{차}`) 링크 |

**하지 않은 것과 이유**

- **AI 언급 수로 줄 세우지 않음.** 질문별 페이지의 순서는 공공 인증값(영하 7도 인증이 가장 긴 트림)으로만 정하고, 언급 수는 "AI 답변 n개에서 말함"이라는 사실로만 적습니다. 가공한 값이 GenRank 결과처럼 보이지 않게 하라는 GenRank API 이용 조건 때문입니다. 처음엔 '많이 나온 순' 정렬을 넣었다가 뺐습니다.
- **AI 숫자를 공식값과 함부로 맞대지 않음.** 인용 780개 중 숫자가 그 트림 공식값과 정확히 같은 것만 '공식값과 같아요'(27개, 7개 차종)로 자동 표시하고, '달라요'는 사람이 원문을 확인한 것(3개)만 붙입니다(12/6~12/27 주 기준, 데이터는 매주 바뀜). 숫자를 자동으로 차에 붙여 보니 같은 줄의 다른 차 숫자가 붙는 경우가 있었기 때문입니다. 그래서 'AI 숫자로 충전 주기 비교' 기능은 확인된 숫자가 7~8개 차종뿐이라 만들지 않았습니다.

판단 과정은 [`docs/DECISION_LOG.md`](docs/DECISION_LOG.md)에 날짜별로 남겼습니다.

## 쓰는 법

1. 궁금한 전기차를 고릅니다(1대, 비교하려면 3대까지). 차급별·제조사별로 찾고, 트림도 고를 수 있습니다.
   차를 아직 못 골랐다면 질문별 페이지("장거리 주행에 좋은 전기차는?" 등)에서 AI가 말한 차를 보고 골라도 됩니다.
2. 사는 곳을 답합니다. 시·군·구를 고르거나, 동·아파트·역 이름으로 검색하거나, 현재 위치를 씁니다(좌표는 브라우저 밖으로 보내지 않음). 시·군·구를 고르면 그 안의 동네 관측소 목록에서 읍·면·동까지 고를 수 있습니다.
3. 하루 주행거리와 주로 달리는 길(거의 시내 / 반반 / 거의 고속도로)을 답합니다.
4. 결과
   - **어제 출퇴근 시간 최저 기온**과 최근 7일(매일 갱신)
   - 올겨울 지금까지와 지난 세 겨울, 출퇴근 시간에 **영하 7도 이하**였던 날 수(인증 시험과 같은 온도). 시간대(출퇴근/낮/밤·새벽/하루 종일)를 바꿀 수 있음
   - **동네 관측소**: 같은 시·군·구 안에서도 관측소에 따라 날 수가 크게 다름(예: 용인시 24–25 겨울 21~49일). 사는 곳과 가까운 관측소로 다시 셀 수 있음
   - 차마다 **AI가 말한 주행거리 → 영하 7도 인증 → 며칠에 한 번 충전**(겨울 인증 × 80% ÷ 하루 거리)
   - 최근 4주 AI 답변 원문(짧은 인용, AI·질문·측정 주·GenRank 원문 링크)과 국내 공식값
   - **이 길 다녀오면 배터리 몇 %?**: 도착지와 출발 시각을 고르면 카카오모빌리티 길찾기 경로를 10km씩 나눠 지나는 시각의 기상청 단기예보 기온을 붙이고, 차마다 편도·왕복 배터리 %와 "충전 없이 다녀올 수 있어요 / 가서 한 번 충전 / 가는 길에 충전"
   - 우리 동네 **공용 충전소 지도**(급속·지하 주차장 거르기), **보조금 계산기**로 가는 길
5. 갈 곳만 궁금하면 첫 화면의 **"목적지까지 배터리 몇 % 쓸까?"**(또는 머리말 '목적지 배터리')로 [`/trip`](https://winter-range.vercel.app/trip)에 갑니다. 차, 출발지, 도착지, 출발 시각만 고르면 위와 같은 편도·왕복 %가 나옵니다(사는 곳·하루 거리는 묻지 않음).
   - **결과 링크 복사**: 차·트림·지역·거리·길·관측소가 주소에 담겨 그대로 공유됨(위치 좌표는 넣지 않음)

## 휴대폰 화면

갤럭시(삼성 인터넷)에서 실제 배포 사이트를 찍은 화면입니다(상태 표시줄만 잘라 냄). 예시는 강원 강릉시 주문진읍, 하루 80km. 12/26에 찍어서 질문별 화면의 숫자는 그 주 데이터입니다.

| 첫 화면 | 동네까지 고르기 | 결과 |
|---|---|---|
| <img src="docs/screenshots/1-home.jpg" width="240" alt="첫 화면: 우리 동네 겨울엔 며칠에 한 번 충전할까?"> | <img src="docs/screenshots/2-dong.jpg" width="240" alt="강릉시를 고르면 동네 관측소 10곳 목록"> | <img src="docs/screenshots/3-result.jpg" width="240" alt="차마다 며칠에 한 번 충전, 주문진읍 기온 기록"> |

| 동네 주변 충전소 | AI에게 물은 질문별 |
|---|---|
| <img src="docs/screenshots/4-charger.jpg" width="240" alt="주문진읍 주변 충전소 지도"> | <img src="docs/screenshots/5-ask.jpg" width="240" alt="장거리 질문에 AI가 말한 29대 중 영하 7도 400km를 넘는 트림이 있는 차 14대(12/26 화면)"> |

## 계산 방법과 한계

```
며칠에 한 번 충전 = 영하 7도 인증 주행거리 × 80% ÷ 하루 주행거리   (소수점 아래 버림)
```

| 예 | 영하 7도 인증 | × 80% | ÷ 하루 거리 | 결과 |
|---|---|---|---|---|
| 계산 예 | 400km | 320km | 40km | 8일에 한 번 |
| 위 화면(아이오닉 5 기본형 RWD, 하루 80km) | 297km | 237.6km | 80km | 2.97 → **2일에 한 번** |

**길 하나 다녀오기**

```
편도 배터리 % = Σ(고속 구간 km ÷ 영하 7도 고속도로 인증) + Σ(도심 구간 km ÷ 영하 7도 도심 인증)
```

- 고속 구간: 이름에 '고속도로'가 들어간 도로와 신호 없는 도시고속화도로(올림픽대로·강변북로 등 9곳). 단 카카오 길찾기의 통행 속도가 45km/h 미만이면 가다 서다라 도심으로 셉니다(인증의 고속도로 모드는 멈춤 없이 일정한 속도).
- 예보: 길을 10km 조각으로 나눠 조각 가운데 지점의 기상청 단기예보 격자(5km) 기온을, 출발 시각 + 그 지점까지 걸리는 시간(정시로 반올림)에서 읽습니다. 영하 7도 이하 예보 조각은 영하 7도 인증으로, 나머지는 상온 인증~영하 7도 인증 사이(범위)로 셉니다. 판단(충전 없이 / 한 번 충전)은 큰 쪽 숫자와 20% 남김으로. 왕복은 돌아오는 길도 같은 기온으로 본 2배입니다.
- 영하 7도보다 추운 곳이 예보되면(예: −19°) 큰 쪽 숫자도 영하 7도 인증 기준이라 그보다 더 쓸 수 있다고 차마다 적습니다. 바람은 공개된 근거가 없어 넣지 않았습니다.

**며칠에 한 번 충전**

- 길 종류에 따라 인증의 도심·복합·고속도로 값을 씁니다. 트림이 여럿이면 범위로 보여 줍니다.
- 이 결과를 어디까지 믿을 수 있는지:
  - 실제로 달려 잰 값이 아니라 **인증 시험 값**입니다. 운전 습관, 난방, 타이어, 배터리 상태에 따라 달라집니다.
  - 배터리를 20% 남기고 충전한다고 가정했습니다.
  - '영하 7도 이하였던 날'은 집 앞이 아니라 **선택한 기상청 관측소** 기록입니다(기본은 시·군·구 대표 관측소). 기록이 빠진 날은 따로 세어 보여 줍니다.
  - 며칠에 한 번 충전은 **지난 기록**이지 예보가 아닙니다. 예보는 '길 하나 다녀오기'에서만 씁니다.
  - 충전소는 매주 갱신되는 목록이고, 지금 비어 있는지는 알려 주지 않습니다.

## 구조

매일 데이터를 받아 JSON으로 만들고 정적 페이지로 배포합니다. 계산은 브라우저에서 합니다. 서버 함수는 키가 필요한 두 곳뿐입니다: 길찾기+예보(`/api/trip`)와 장소 검색(`/api/place`). 둘 다 결과를 저장하지 않고, 이 사이트에서 온 요청만 받고, 길찾기는 하루 호출 상한(무료 제공량 안쪽)을 둡니다. 서버 함수는 서울(Vercel `icn1`, [`web/vercel.json`](web/vercel.json))에서 돕니다. 카카오·기상청이 국내 서버라서입니다.

```mermaid
flowchart TB
  A(["GitHub Actions<br/>매일 03:00"]):::trigger
  S["외부 데이터 5곳<br/>GenRank AI 답변<br/>저온 인증 · 연비<br/>기상청 · 충전소"]:::src
  P["Python 스크립트<br/>수집 · 매칭 · 검증"]:::step
  J[("JSON 파일")]:::step
  T{"npm test"}:::gate
  V["Vercel<br/>정적 페이지 약 590개"]:::step
  X["올리지 않음<br/>이전 배포 유지"]:::stop
  U["휴대폰 브라우저<br/>충전 주기 계산<br/>카카오맵"]:::user

  A --> P
  S --> P --> J --> T
  T -- 통과 --> V --> U
  T -- 실패 --> X

  classDef trigger fill:#eef2f6,stroke:#8a96a3,color:#1b2330
  classDef src fill:#e6f2fb,stroke:#5b8db8,color:#1b2330
  classDef step fill:#ffffff,stroke:#8a96a3,color:#1b2330
  classDef gate fill:#fff7e0,stroke:#c99a2e,color:#1b2330
  classDef stop fill:#f6f6f6,stroke:#b0b0b0,color:#666666,stroke-dasharray:4 3
  classDef user fill:#1b2330,stroke:#1b2330,color:#ffffff
```

## 주소

모든 페이지는 미리 만든 HTML(정적 생성)로 제공되고, 페이지마다 제목·설명·링크 미리보기 이미지(og:image)가 따로 있습니다.

| 페이지 | 주소 예시 | 개수 |
|---|---|---|
| 첫 화면(계산기) | https://winter-range.vercel.app/ | 1 |
| 차종별 | https://winter-range.vercel.app/car/kia-ev3 , /car/hyundai-ioniq5 , /car/tesla-model-y | 49(최근 4주 AI 답변에 나온 차, 매주 바뀜) |
| AI에게 물은 질문별 | https://winter-range.vercel.app/ask/long-distance ("장거리 주행에 좋은 전기차는?"), /ask/city-small | 6 |
| 지역별(시·군·구) | https://winter-range.vercel.app/region/41460 (경기 용인시), /region/51110 (강원 춘천시) | 230 |
| 목록 | https://winter-range.vercel.app/car (차급별·제조사별), /region (시·도별, 검색), /ask (질문 6개) | 3 |
| 목적지 배터리 | https://winter-range.vercel.app/trip , /trip?car=hyundai-ioniq6 (차를 골라 둔 채로) | 1 |
| 소개·방법 | https://winter-range.vercel.app/about | 1 |
| 공유된 결과 | https://winter-range.vercel.app/?cars=kia-ev3,hyundai-ioniq5&region=41460&km=40 | — |
| 미리보기 이미지 | https://winter-range.vercel.app/car/kia-ev3/opengraph-image | 페이지마다 |

사이트맵: https://winter-range.vercel.app/sitemap.xml · robots: https://winter-range.vercel.app/robots.txt (색인 허용)

## 데이터와 API

| 무엇 | 출처 · API 경로 | 쓰는 방법 · 갱신 |
|---|---|---|
| AI 답변 | GenRank.com API `GET /api/v2/categories/products-vehicles-ev/questions`, `GET /api/v2/questions/{slug}/history`, `GET /api/v2/questions/{slug}/results?week=` | 최근 4주 답변에서 차 이름이 나온 한 줄만 인용(140자 이내). 순위를 다시 매기지 않음. **매일 새 주 측정을 확인해 새 주가 나오면 다시 만듦** |
| 상온·저온(영하 7도) 주행거리 | 국립환경과학원 전기차 1회충전주행거리 인증정보 `apis.data.go.kr/1480523/KencisEV/getEVCert` | 트림별 상온·저온의 도심/복합/고속도로 값 |
| 표시 주행거리 | 한국에너지공단 자동차 표시연비 `apis.data.go.kr/B553530/CAREFF/CAREFF_LIST` | AI·제조사가 주로 쓰는 상온 값 |
| 시간별 기온(시·군·구 대표) | 기상청 종관기상관측(ASOS) 시간자료 `apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList` | 관측소 93곳. 지난 세 겨울 + 올겨울(**매일 새벽 갱신**, 최근 7일은 매일 다시 받아 합침) |
| 시간별 기온(동네 관측소) | 기상청 API허브 방재기상관측(AWS) `apihub.kma.go.kr/api/typ01/url/awsh.php`(시각별 전국 기온), `stn_inf.php`(관측소 목록·주소) | 관측소 약 700곳을 주소로 시·군·구에 배정. 올겨울은 **매일 갱신** |
| 충전소 | 한국환경공단 전기자동차 충전소 정보 `apis.data.go.kr/B552584/EvCharger/getChargerInfo` | 운영 중이고 누구나 쓸 수 있는 곳만(아파트·'외부인 사용불가' 등 제외). **매일 받은 지 오래된 시·군·구부터 18분씩 갱신(5~6일에 전국 한 바퀴, 파일마다 받은 날짜)** |
| 길찾기 | 카카오모빌리티 자동차 길찾기 `apis-navi.kakaomobility.com/v1/directions`, 미래 운행 정보 길찾기 `/v1/future/directions`(출발 시각 지정) | 도로마다 이름·거리·시간·통행 속도. 요청할 때 서버에서 부르고 저장하지 않음 |
| 장소 검색 | 카카오 로컬 키워드 검색 `dapi.kakao.com/v2/local/search/keyword.json` | 도착지 후보 5곳(이름·주소·좌표) |
| 예보 기온 | 기상청 API허브 단기예보 격자 `apihub.kma.go.kr/api/typ01/cgi-bin/url/nph-dfs_shrt_grd?vars=TMP` | 전국 5km 격자 한 장 = 한 시각. GitHub Actions가 발표 25분 뒤 앞으로 48시간을 줄여 두고, 길 계산은 지나는 시각의 파일만 읽음 |
| 지도 | 카카오맵 JavaScript SDK | 충전소 표시(공개용 키, 도메인 제한) |
| 참고 가격 | 행정안전부 시가표준액 2026 | 범위만 표시 |

- 출처 표기: AI 답변 옆에 "Source: GenRank.com"과 측정 주를, 기온이 보이는 화면마다 "기상청 「…시간자료」를 겨울 주행거리가 재가공"을 붙였습니다(기상기후데이터 출처표시 가이드).

## 자동 갱신

[`.github/workflows/update-data.yml`](.github/workflows/update-data.yml)이 매일 03:00(한국 시간, 12:00에 예비 실행) 실행되고, 바뀐 데이터를 main에 올리면 Vercel이 다시 배포합니다. 올리기 전에 `npm test`를 돌려 **실패하면 올리지 않습니다**(사이트는 마지막으로 정상 배포된 데이터를 유지).

| 단계 | 스크립트 | 호출 |
|---|---|---|
| 올겨울 기온(ASOS) | `web/scripts/update_winter_now.py` | 관측소당 1번 |
| GenRank 새 주 확인 → 인용·차 목록·소개 페이지 숫자 다시 만들기 | `web/scripts/update_genrank.py` → `build_quotes.py`, `build_winter_talk.py` | 새 주 없으면 7번, 있으면 약 31번. 원본 응답은 임시 폴더에만 두고 저장소에 올리지 않음 |
| 동네 관측소 기온(AWS) | `web/scripts/update_aws_now.py` | 하루 24번 |
| 충전소(매일, 오래된 곳부터) | `web/scripts/build_chargers.py` | 시·군·구당 1번 |
| 예보 격자(3시간마다, [`warm-forecast.yml`](.github/workflows/warm-forecast.yml)) | `web/scripts/warm_forecast.py` | 새 발표의 앞으로 48시간 49번. 한 장(340KB)을 칸마다 글자 하나(37KB)로 줄여 Release `forecast` 자산으로 덮어씀(저장소 기록·배포에 영향 없음). 사이트 서버에서 기상청을 직접 부르면 4장에 11초(`Server-Timing`으로 잼)라 이 파일을 먼저 읽고, 없을 때만 기상청에 직접 |

API 키는 GitHub Actions 비밀값(`GENRANK_API_KEY`, `DATA_GO_KR_KEY`, `KMA_APIHUB_KEY`)과 Vercel 서버 환경 변수(`KAKAO_REST_KEY`, `KMA_APIHUB_KEY`)로만 넘기고, 저장소와 화면에는 넣지 않습니다. 브라우저는 미리 만든 JSON과 이 사이트의 `/api/trip`·`/api/place`만 부르므로 API 키를 쓰지 않습니다(공개용으로 도메인이 제한된 카카오맵 JavaScript 키만 예외).

## 테스트와 확인

**자동 테스트** (`cd web && npm test`, Node 내장 테스트, 16개): 매일 데이터 갱신 때도 실행됩니다.

| 파일 | 확인하는 것 |
|---|---|
| `tests/calc.test.ts` | 충전 주기 공식(× 80% ÷ 거리, 내림, 트림 범위), 길 종류별 인증값 선택, 고른 시간대에 영하 7도 이하였던 날 세기(기록 빠진 날 따로), 길 하나: 고속/도심 나누기(45km/h 미만은 도심)·10km 조각과 지나는 시각·배터리 범위, 기상청 격자 변환(서울시청 = (60,127))·바닷가 빈 칸·발표 시각 고르기 |
| `tests/share.test.ts` | 결과 공유 주소를 만들고 다시 읽으면 같은 결과, 주소에 위치 좌표 없음, 잘못된 주소(없는 차·중복·범위 밖 거리)는 버림 |
| `tests/data.test.ts` | 모든 트림에 영하 7도 인증값이 있고 상온보다 작음, 인용은 원문 140자 이내이고 GenRank 질문 링크·AI·측정 주가 있음, 인용의 차는 모두 차 목록에 있음, 관측소 추운 날 수가 0~91일 |

**손으로 확인한 것** (자동 테스트 아님)

- 배포 전마다 `tsc`, `eslint`, `next build`(정적 페이지 약 590개) 통과.
- 갤럭시 삼성 인터넷 실기기에서 차 고르기 → 동네 → 결과 → 충전소, 질문별 페이지 → 계산기 넘어가기(위 화면). 이 과정에서 '질문별 페이지에서 고른 차가 계산기에서 비어 있던' 버그를 찾아 고쳤습니다(DECISION_LOG 12/26).
- 카카오톡 링크 미리보기(제목·설명·og 이미지).

## 실행

Node.js 22.18 이상(테스트가 TypeScript를 그대로 실행), 자동 갱신은 Node 24에서 실행합니다.

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm test         # 자동 테스트 10개(설치 없이도 실행됨)
npm run build    # 정적 페이지 약 590개(차종·지역·질문 페이지와 미리보기 이미지 포함)
```

- 데이터 JSON이 저장소에 들어 있어 키 없이 바로 실행됩니다.
- 지도는 `web/.env.local`에 카카오맵 JavaScript 키(`NEXT_PUBLIC_KAKAO_JS_KEY`)가 있어야 뜹니다. 없으면 충전소 목록으로 보여 줍니다.
- 데이터를 직접 다시 받으려면 저장소 맨 위 `.env`에 `GENRANK_API_KEY`, `DATA_GO_KR_KEY`, `KMA_APIHUB_KEY`를 넣고 `python3 web/scripts/<스크립트>.py`를 실행합니다.

## 폴더

```
web/
  src/app/        화면(첫 화면, /car, /car/[key], /ask, /ask/[slug], /region, /region/[code], /trip, /about, 미리보기 이미지)
  src/components/ 계산기·결과·충전소 지도·질문별 목록
  src/lib/        충전 주기·기온 세기·공유 주소 계산
  src/data/       차종·인용·지역 JSON(빌드에 포함)
  public/         기온·충전소 JSON(화면에서 필요할 때 받음)
  scripts/        데이터 만들기·매일 갱신 스크립트
  tests/          자동 테스트
  assets/og/      미리보기 이미지용 한글 글꼴(Noto Sans KR 일부, SIL OFL 1.1)
pipeline/         차 이름 매칭·표시연비 수집 스크립트, 사람이 확정한 판단(name_overrides.json)
docs/             의사결정 기록, README 화면
```

원본 응답(GenRank·기상청·인증 정보)과 API 키는 저장소에 넣지 않았습니다.

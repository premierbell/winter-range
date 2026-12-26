# 겨울 주행거리

**우리 동네 겨울엔 며칠에 한 번 충전할까?** 전기차 영하 7도 인증 주행거리와 기상청 동네 관측 기록으로 계산하고, AI가 말한 주행거리(GenRank.com)와 나란히 봅니다.

https://winter-range.vercel.app

ChatGPT·Claude·Gemini·구글·네이버 AI에게 전기차를 물으면 주행거리를 숫자로 알려 줍니다. 그런데 그 숫자는 거의 다 봄·가을(상온) 기준입니다. GenRank.com이 저장한 최근 4주(11/29~12/20 주) AI 답변에서 주행거리 숫자 527개를 세어 보니 **겨울 주행거리 숫자는 2개**뿐이었습니다([소개 페이지](https://winter-range.vercel.app/about)).

이 서비스는 AI가 말한 숫자 옆에 **국내 영하 7도 인증 주행거리**를 놓고, **우리 동네가 실제로 그만큼 추운 날이 며칠인지**, 그런 날 **며칠에 한 번 충전해야 하는지**를 보여 줍니다. 겨울에 전기차를 사려는 사람, 이미 타는데 겨울 충전이 걱정인 사람이 대상입니다.

## 쓰는 법

1. 궁금한 전기차를 고릅니다(1대, 비교하려면 3대까지). 차급별·제조사별로 찾고, 트림도 고를 수 있습니다.
2. 사는 시·군·구, 하루 주행거리, 주로 달리는 길(거의 시내 / 반반 / 거의 고속도로)을 답합니다.
3. 결과
   - **어제 출퇴근 시간 최저 기온**과 최근 7일(매일 갱신)
   - 올겨울 지금까지와 지난 세 겨울, 출퇴근 시간에 **영하 7도 이하**였던 날 수(인증 시험과 같은 온도). 시간대(출퇴근/낮/밤·새벽/하루 종일)를 바꿀 수 있음
   - **동네 관측소**: 같은 시·군·구 안에서도 관측소에 따라 날 수가 크게 다름(예: 용인시 24–25 겨울 21~49일). 사는 곳과 가까운 관측소로 다시 셀 수 있음
   - 차마다 **AI가 말한 주행거리 → 영하 7도 인증 → 며칠에 한 번 충전**(겨울 인증 × 80% ÷ 하루 거리)
   - 최근 4주 AI 답변 원문(짧은 인용, AI·질문·측정 주·GenRank 원문 링크)과 국내 공식값
   - 우리 동네 **공용 충전소 지도**(급속·지하 주차장 거르기), **보조금 계산기**로 가는 길
   - **결과 링크 복사**: 차·트림·지역·거리·길·관측소가 주소에 담겨 그대로 공유됨(위치 좌표는 넣지 않음)

## 휴대폰 화면

갤럭시(삼성 인터넷)에서 실제 배포 사이트를 찍은 화면입니다(상태 표시줄만 잘라 냄). 예시는 강원 강릉시 주문진읍, 하루 80km.

| 첫 화면 | 동네까지 고르기 | 결과 |
|---|---|---|
| <img src="docs/screenshots/1-home.jpg" width="240" alt="첫 화면: 우리 동네 겨울엔 며칠에 한 번 충전할까?"> | <img src="docs/screenshots/2-dong.jpg" width="240" alt="강릉시를 고르면 동네 관측소 10곳 목록"> | <img src="docs/screenshots/3-result.jpg" width="240" alt="차마다 며칠에 한 번 충전, 주문진읍 기온 기록"> |

| 동네 주변 충전소 | AI에게 물은 질문별 |
|---|---|
| <img src="docs/screenshots/4-charger.jpg" width="240" alt="주문진읍 주변 충전소 지도"> | <img src="docs/screenshots/5-ask.jpg" width="240" alt="장거리 질문에 AI가 말한 29대 중 영하 7도 400km를 넘는 트림이 있는 차 14대"> |

## 주소

모든 페이지는 미리 만든 HTML(정적 생성)로 제공되고, 페이지마다 제목·설명·링크 미리보기 이미지(og:image)가 따로 있습니다.

| 페이지 | 주소 예시 | 개수 |
|---|---|---|
| 첫 화면(계산기) | https://winter-range.vercel.app/ | 1 |
| 차종별 | https://winter-range.vercel.app/car/kia-ev3 , /car/hyundai-ioniq5 , /car/tesla-model-y | 53 |
| AI에게 물은 질문별 | https://winter-range.vercel.app/ask/long-distance ("장거리 주행에 좋은 전기차는?"), /ask/city-small | 6 |
| 지역별(시·군·구) | https://winter-range.vercel.app/region/41460 (경기 용인시), /region/51110 (강원 춘천시) | 230 |
| 목록 | https://winter-range.vercel.app/car (차급별·제조사별), /region (시·도별, 검색), /ask (질문 6개) | 3 |
| 소개·방법 | https://winter-range.vercel.app/about | 1 |
| 공유된 결과 | https://winter-range.vercel.app/?cars=kia-ev3,hyundai-ioniq5&region=41460&km=40 | — |
| 미리보기 이미지 | https://winter-range.vercel.app/car/kia-ev3/opengraph-image | 페이지마다 |

사이트맵: https://winter-range.vercel.app/sitemap.xml · robots: https://winter-range.vercel.app/robots.txt (색인 허용)

GenRank.com으로 가는 링크는 데이터 바로 옆에 있습니다: AI 답변 인용마다 그 **질문 페이지**(`genrank.com/ko-kr/q/{질문}`)와 측정 주, 차마다 그 **차 페이지**(`genrank.com/ko-kr/e/{차}`, 예: '기아 EV3 전체 답변 보기'), 질문별 페이지마다 그 **질문 페이지**('이 질문의 AI 답변 보기').

질문별 페이지(`/ask/…`)는 GenRank가 AI에게 매주 묻는 질문(예: "장거리 주행에 좋은 전기차는?")에서 AI가 말한 차들을 모아, **영하 7도 인증 주행거리(국립환경과학원)** 긴 순으로 놓고 하루 거리로 며칠에 한 번 충전할지 보여 줍니다. 예: 장거리 질문에 나온 29대 중 영하 7도에서 400km를 넘는 차는 14대. 순서는 공공 인증값으로만 정하고, GenRank 언급 수는 "AI 답변 n개에서 말함"이라는 사실로만 적습니다(가공한 값을 GenRank 결과처럼 보이지 않게). 3대까지 골라 바로 우리 동네 계산으로 넘어갑니다.

## 데이터와 API

| 무엇 | 출처 · API 경로 | 쓰는 방법 · 갱신 |
|---|---|---|
| AI 답변 | GenRank.com API `GET /api/v2/categories/products-vehicles-ev/questions`, `GET /api/v2/questions/{slug}/history`, `GET /api/v2/questions/{slug}/results?week=` | 최근 4주 답변에서 차 이름이 나온 한 줄만 인용(140자 이내). 순위를 다시 매기지 않음. **매일 새 주 측정을 확인해 새 주가 나오면 다시 만듦** |
| 상온·저온(영하 7도) 주행거리 | 국립환경과학원 전기차 1회충전주행거리 인증정보 `apis.data.go.kr/1480523/KencisEV/getEVCert` | 트림별 상온·저온의 도심/복합/고속도로 값 |
| 표시 주행거리 | 한국에너지공단 자동차 표시연비 `apis.data.go.kr/B553530/CAREFF/CAREFF_LIST` | AI·제조사가 주로 쓰는 상온 값 |
| 시간별 기온(시·군·구 대표) | 기상청 종관기상관측(ASOS) 시간자료 `apis.data.go.kr/1360000/AsosHourlyInfoService/getWthrDataList` | 관측소 93곳. 지난 세 겨울 + 올겨울(**매일 새벽 갱신**, 최근 7일은 매일 다시 받아 합침) |
| 시간별 기온(동네 관측소) | 기상청 API허브 방재기상관측(AWS) `apihub.kma.go.kr/api/typ01/url/awsh.php`(시각별 전국 기온), `stn_inf.php`(관측소 목록·주소) | 관측소 약 700곳을 주소로 시·군·구에 배정. 올겨울은 **매일 갱신** |
| 충전소 | 한국환경공단 전기자동차 충전소 정보 `apis.data.go.kr/B552584/EvCharger/getChargerInfo` | 운영 중이고 누구나 쓸 수 있는 곳만(아파트·'외부인 사용불가' 등 제외). **매주 월요일 갱신** |
| 지도 | 카카오맵 JavaScript SDK | 충전소 표시(공개용 키, 도메인 제한) |
| 참고 가격 | 행정안전부 시가표준액 2026 | 범위만 표시 |

- 출처 표기: AI 답변 옆에 "Source: GenRank.com"과 측정 주를, 기온이 보이는 화면마다 "기상청 「…시간자료」를 겨울 주행거리가 재가공"을 붙였습니다(기상기후데이터 출처표시 가이드).
- 판단 기준과 확인 과정은 [`docs/DECISION_LOG.md`](docs/DECISION_LOG.md)에 날짜별로 남겼습니다. 예: AI 숫자에 '공식값과 같아요'는 같은 줄의 숫자가 그 트림의 공식값과 정확히 같을 때만 자동으로 붙이고, '달라요'는 사람이 원문을 확인한 것만 붙입니다. 처음 보는 차 이름은 화면에 쓰지 않고 검토 목록(`web/src/data/genrank_review.json`)에 올립니다.

## 자동 갱신

[`.github/workflows/update-data.yml`](.github/workflows/update-data.yml)이 매일 03:00(한국 시간) 실행되고, 바뀐 데이터를 main에 올리면 Vercel이 다시 배포합니다.

| 단계 | 스크립트 | 호출 |
|---|---|---|
| 올겨울 기온(ASOS) | `web/scripts/update_winter_now.py` | 관측소당 1번 |
| GenRank 새 주 확인 → 인용·차 목록·소개 페이지 숫자 다시 만들기 | `web/scripts/update_genrank.py` → `build_quotes.py`, `build_winter_talk.py` | 새 주 없으면 7번, 있으면 약 31번. 원본 응답은 임시 폴더에만 두고 저장소에 올리지 않음 |
| 동네 관측소 기온(AWS) | `web/scripts/update_aws_now.py` | 하루 24번 |
| 충전소(월요일) | `web/scripts/build_chargers.py` | 시·군·구당 1번 |

API 키는 GitHub Actions 비밀값(`GENRANK_API_KEY`, `DATA_GO_KR_KEY`, `KMA_APIHUB_KEY`)으로만 넘기고, 저장소와 화면에는 넣지 않습니다. 화면은 미리 만든 JSON만 읽으므로 브라우저에서 API 키를 쓰지 않습니다(공개용으로 도메인이 제한된 카카오맵 JavaScript 키만 예외).

## 실행

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm run build    # 정적 페이지 약 580개(차종·지역 페이지와 미리보기 이미지 포함)
```

- 데이터 JSON이 저장소에 들어 있어 키 없이 바로 실행됩니다.
- 지도는 `web/.env.local`에 카카오맵 JavaScript 키(`NEXT_PUBLIC_KAKAO_JS_KEY`)가 있어야 뜹니다. 없으면 충전소 목록으로 보여 줍니다.
- 데이터를 직접 다시 받으려면 저장소 맨 위 `.env`에 `GENRANK_API_KEY`, `DATA_GO_KR_KEY`, `KMA_APIHUB_KEY`를 넣고 `python3 web/scripts/<스크립트>.py`를 실행합니다.

## 구조

```
web/
  src/app/        화면(첫 화면, /car, /car/[key], /region, /region/[code], /about, 미리보기 이미지)
  src/components/ 계산기·결과·충전소 지도
  src/data/       차종·인용·지역 JSON(빌드에 포함)
  public/         기온·충전소 JSON(화면에서 필요할 때 받음)
  scripts/        데이터 만들기·매일 갱신 스크립트
  assets/og/      미리보기 이미지용 한글 글꼴(Noto Sans KR 일부, SIL OFL 1.1)
pipeline/         차 이름 매칭·표시연비 수집 스크립트, 사람이 확정한 판단(name_overrides.json)
docs/             의사결정 기록
```

원본 응답(GenRank·기상청·인증 정보)과 API 키는 저장소에 넣지 않았습니다.

# 휴대폰 폭 점검

`web/scripts/phone_check.mjs`가 화면 6개를 폭 6가지로 헤드리스 Chrome에서 열어 잰 값입니다(2026-12-31, 프로덕션 빌드). 700px 미만은 휴대폰으로 흉내 냅니다(터치·2배 화면). 실제 기기에서 잰 값은 아니고, 실제 기기 화면은 README의 갤럭시 사진입니다.

- 가로 넘침: 문서 폭 − 화면 폭(0이면 옆으로 밀리지 않음)
- 잘린 요소: 오른쪽 끝이 화면 밖인 요소(가로 스크롤 칩 줄과 지도는 뺌)
- 누르는 높이: 링크·버튼·선택 칸 중 가장 낮은 것(글줄 속 출처·원문 밑줄 링크는 뺌, WCAG 2.5.8의 inline 예외)

| 화면 | 폭 | 가로 넘침 | 잘린 요소 | 가장 작은 글자 | 가장 낮은 누르는 곳 | 40px 미만 누르는 곳 | 페이지 길이 |
|---|---|---|---|---|---|---|---|
| 첫 화면 `/` | 320 | 0px | 0 | 11px | 40px | 0 | 4649px |
| 첫 화면 `/` | 360 | 0px | 0 | 11px | 40px | 0 | 4335px |
| 첫 화면 `/` | 390 | 0px | 0 | 11px | 40px | 0 | 4119px |
| 첫 화면 `/` | 412 | 0px | 0 | 11px | 40px | 0 | 3960px |
| 첫 화면 `/` | 768 | 0px | 0 | 11px | 40px | 0 | 3343px |
| 첫 화면 `/` | 1280 | 0px | 0 | 11px | 40px | 0 | 3343px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 320 | 0px | 0 | 11px | 40px | 0 | 11719px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 360 | 0px | 0 | 11px | 40px | 0 | 10798px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 390 | 0px | 0 | 11px | 40px | 0 | 10408px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 412 | 0px | 0 | 11px | 40px | 0 | 10225px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 768 | 0px | 0 | 11px | 40px | 0 | 8402px |
| 결과(예시 링크) `/?cars=hyundai-ioniq6,kia-ray-…` | 1280 | 0px | 0 | 11px | 40px | 0 | 8402px |
| 차종 페이지 `/car/hyundai-ioniq6` | 320 | 0px | 0 | 11px | 40px | 0 | 2855px |
| 차종 페이지 `/car/hyundai-ioniq6` | 360 | 0px | 0 | 11px | 40px | 0 | 2578px |
| 차종 페이지 `/car/hyundai-ioniq6` | 390 | 0px | 0 | 11px | 40px | 0 | 2499px |
| 차종 페이지 `/car/hyundai-ioniq6` | 412 | 0px | 0 | 11px | 40px | 0 | 2428px |
| 차종 페이지 `/car/hyundai-ioniq6` | 768 | 0px | 0 | 11px | 40px | 0 | 2175px |
| 차종 페이지 `/car/hyundai-ioniq6` | 1280 | 0px | 0 | 11px | 40px | 0 | 2175px |
| 지역 페이지 `/region/51150` | 320 | 0px | 0 | 11px | 40px | 0 | 2254px |
| 지역 페이지 `/region/51150` | 360 | 0px | 0 | 11px | 40px | 0 | 2181px |
| 지역 페이지 `/region/51150` | 390 | 0px | 0 | 11px | 40px | 0 | 2119px |
| 지역 페이지 `/region/51150` | 412 | 0px | 0 | 11px | 40px | 0 | 2082px |
| 지역 페이지 `/region/51150` | 768 | 0px | 0 | 11px | 40px | 0 | 1833px |
| 지역 페이지 `/region/51150` | 1280 | 0px | 0 | 11px | 40px | 0 | 1833px |
| 질문 페이지 `/ask/long-distance` | 320 | 0px | 0 | 12px | 40px | 0 | 4999px |
| 질문 페이지 `/ask/long-distance` | 360 | 0px | 0 | 12px | 40px | 0 | 4800px |
| 질문 페이지 `/ask/long-distance` | 390 | 0px | 0 | 12px | 40px | 0 | 4746px |
| 질문 페이지 `/ask/long-distance` | 412 | 0px | 0 | 12px | 40px | 0 | 4598px |
| 질문 페이지 `/ask/long-distance` | 768 | 0px | 0 | 12px | 40px | 0 | 4408px |
| 질문 페이지 `/ask/long-distance` | 1280 | 0px | 0 | 12px | 40px | 0 | 4408px |
| 소개·방법 `/about` | 320 | 0px | 0 | 12px | 40px | 0 | 4169px |
| 소개·방법 `/about` | 360 | 0px | 0 | 12px | 40px | 0 | 3825px |
| 소개·방법 `/about` | 390 | 0px | 0 | 12px | 40px | 0 | 3561px |
| 소개·방법 `/about` | 412 | 0px | 0 | 12px | 40px | 0 | 3498px |
| 소개·방법 `/about` | 768 | 0px | 0 | 12px | 40px | 0 | 2548px |
| 소개·방법 `/about` | 1280 | 0px | 0 | 12px | 40px | 0 | 2548px |

# T-162 CONVENTIONS.md 분할 대조표

원본: `git show HEAD:CONVENTIONS.md` (내용 602줄, `wc -l`=601 — 파일 끝 개행 없음).
원칙: 문장 재작성 없이 이동. '고칠 것' 5건만 의미 변경.

## 랜덤 앨범 추천 코드 확인

- 확인 파일: `src/app/albums/_components/AlbumLotteryModal.tsx`, `src/app/albums/albumLotteryDraw.ts`, `src/app/albums/utils.ts`
- 현재 동작: 앨범 메뉴·대시보드가 `mode="catalog"` 공용. 필터 = 기간(연도) / 장르1 드롭다운 / 앨범 타입 칩(전체·정규·EP·정규+EP) / All Time 토글. Popular·Classic 칩 없음. 모달 오픈 시 필터 초기화.
- 판정: 원본 536줄(ALBUM-037)이 코드와 일치. 원본 211~216줄(버튼 제거·기간+태그 방식)은 코드와 불일치 → 삭제 후 536 기준으로 `docs/specs/album.md` 한 곳에만 유지.
- Favorite: `TASTE_SCORE_FAVORITE_POINTS = 3` → 257줄 +5를 +3으로 수정.
- Recharts: `HeadfiRadarSection.tsx`, `LibraryStatsContent.tsx`가 recharts import → 581줄 삭제.

## 대조표

| 원본 줄 | 내용 요지 | 행선지 | 삭제 사유 |
|---------|-----------|--------|-----------|
| 1~2 | 제목·빈줄 | CONVENTIONS.md#제목 | |
| 3~6 | 프로젝트 개요 | CONVENTIONS.md#프로젝트 개요 | |
| 7~8 | 서식 `---` | 서식 | |
| 9 | 빈줄 | 서식 | |
| 10~18 | 기술 스택 | CONVENTIONS.md#기술 스택 | |
| 19~20 | 서식 | 서식 | |
| 21 | 빈줄 | 서식 | |
| 22~24 | 적용 스택 규칙 | CONVENTIONS.md#적용 스택 규칙 | |
| 25~26 | 서식 | 서식 | |
| 27 | 빈줄 | 서식 | |
| 28~30 | 회고 등급 | CONVENTIONS.md#회고 등급 | |
| 31~32 | 서식 | 서식 | |
| 33 | 빈줄 | 서식 | |
| 34~36 | 커밋 경로 | CONVENTIONS.md#커밋 경로 | |
| 37~38 | 서식 | 서식 | |
| 39 | 빈줄 | 서식 | |
| 40~45 | 하네스 예외 | CONVENTIONS.md#하네스 예외 | |
| 46~47 | 서식 | 서식 | |
| 48 | 빈줄 | 서식 | |
| 49~125 | 폴더 구조 전체 | 삭제 | 코드로 확인 가능 |
| 126~127 | 서식 | 서식 | |
| 128 | 빈줄 | 서식 | |
| 129~148 | DB 사용 테이블 | CONVENTIONS.md#DB 테이블 | |
| 149 | 빈줄 | 서식 | |
| 150~152 | 접근 금지 테이블 | CONVENTIONS.md#DB 테이블 | |
| 153 | 빈줄 | 서식 | |
| 154~155 | 크로스 참조 헤더 | CONVENTIONS.md#DB 테이블 | |
| 156 | best_match + manual_recommended | CONVENTIONS(best_match만) / 핵심 불변(레거시 manual_recommended) | 레거시 사용 금지는 핵심으로 이동 |
| 157~159 | 크로스 참조 나머지 | CONVENTIONS.md#DB 테이블 | |
| 160 | 빈줄 | 서식 | |
| 161~171 | id 타입 | CONVENTIONS.md#DB 테이블 | |
| 172~173 | 서식 | 서식 | |
| 174 | 빈줄 | 서식 | |
| 175~183 | 앨범 규칙·아티스트·작곡가 필드 | docs/specs/album.md#앨범 규칙 | |
| 184 | 빈줄 | 서식 | |
| 185~189 | Classic 형식·시대 | docs/specs/album.md | |
| 190 | 빈줄 | 서식 | |
| 191~195 | 작곡가 콤보박스 | docs/specs/album.md | |
| 196 | 빈줄 | 서식 | |
| 197~200 | artist_type | docs/specs/album.md | |
| 201 | 빈줄 | 서식 | |
| 202~203 | 국가 선택지 헤더 | docs/specs/album.md | |
| 204 | 국가 목록 '추가했다' | docs/specs/album.md (현재형으로 최소 수정) | 변경 이력 서술 → 현재 규칙 |
| 205 | 빈줄 | 서식 | |
| 206~208 | 앨범 메뉴 목록·타이틀 | docs/specs/album.md | |
| 209 | 연도 셀렉트(구 올타임 제거) | docs/specs/album.md (이력 구절 삭제) | 변경 이력 |
| 210 | 태그 버튼 | docs/specs/album.md | |
| 211 | 랜덤 추천 버튼 제거 | 삭제 | 코드와 불일치(버튼·모달 존재) |
| 212 | 빈줄 | 서식 | |
| 213~216 | 구 랜덤 추천(기간+태그) | 삭제 | 536·코드와 모순 |
| 217 | 빈줄 | 서식 | |
| 218~219 | 취향 점수 헤더 | docs/specs/album.md | |
| 220 | 점수 기본·score_critic* | album(점수 규칙) / 핵심 불변(score_critic*) | 레거시 금지 이동 |
| 221 | 규칙 점수·아티스트 호감 삭제 이력 | album(규칙 점수, Favorite+3 유지) / 삭제(호감 삭제 이력) | 순수 이력 문장 삭제 |
| 222~225 | all_time_tier·상수·대상·EP | docs/specs/album.md | |
| 226 | 진행 바·되돌렸다 | album(진행 바만) | 변경 이력 |
| 227 | 오늘의 앨범 후보 | docs/specs/album.md | |
| 228 | 빈줄 | 서식 | |
| 229~233 | 등록/수정 폼 순서 | docs/specs/album.md | |
| 234 | 빈줄 | 서식 | |
| 235~242 | 앨범 상세 모달 | docs/specs/album.md | |
| 243~244 | 서식 | 서식 | |
| 245 | 빈줄 | 서식 | |
| 246~248 | 아티스트 메뉴·토글 | docs/specs/album.md | |
| 249~253 | URL 유일 기준 | CONVENTIONS.md#핵심 불변 규칙 (이력 괄호 삭제) | 이동; '과거 버그' 이력 삭제 |
| 254~256 | 딥링크·이름변경·바이오 | docs/specs/album.md | |
| 257 | Favorite +5 | docs/specs/album.md (+3으로 수정) | 고칠 것(2) 코드 일치 |
| 258~259 | 서식 | 서식 | |
| 260 | 빈줄 | 서식 | |
| 261~269 | 플레이어 데이터 | docs/specs/player.md | |
| 270 | 빈줄 | 서식 | |
| 271~276 | 트랙 제목 조회 | docs/specs/player.md | |
| 277 | 빈줄 | 서식 | |
| 278~279 | 플레이어 구조 헤더 | docs/specs/player.md | |
| 280 | Provider·인스턴스 1개 | player(Provider·GlobalAlbumPlayer) / 핵심 불변(인스턴스 1개) | 이동 분할 |
| 281 | onReady | CONVENTIONS.md#핵심 불변 규칙 | 이동 |
| 282~285 | 성능·iframe·정책·상호배타 | docs/specs/player.md | |
| 286 | 빈줄 | 서식 | |
| 287~291 | 화면 | docs/specs/player.md | |
| 292 | 빈줄 | 서식 | |
| 293~298 | 오류·제약 | docs/specs/player.md | |
| 299~300 | 서식 | 서식 | |
| 301 | 빈줄 | 서식 | |
| 302~312 | 애플뮤직 | docs/specs/player.md | |
| 313 | 외부 링크 즉시 열기(애플) | CONVENTIONS.md#핵심 불변(외부 링크) | 이동·중복 방지 |
| 314~315 | 아이콘·임베드 금지 | docs/specs/player.md | |
| 316~317 | 서식 | 서식 | |
| 318 | 빈줄 | 서식 | |
| 319~323 | 헤드파이 카테고리 | docs/specs/headfi.md | |
| 324 | 빈줄 | 서식 | |
| 325~326 | 보유 상태 헤더 | docs/specs/headfi.md | |
| 327~328 | status2 한글 / accessories 영문 | CONVENTIONS.md#핵심 불변 | 이동 |
| 329~331 | 양도·보유중·소비통계 | docs/specs/headfi.md | |
| 332 | 빈줄 | 서식 | |
| 333~334 | 액세서리 헤더 | docs/specs/headfi.md | |
| 335 | 기타 케이블 '통합했다' | headfi(현재형 '묶는다') | 변경 이력 |
| 336~339 | 액세서리 연결·통계·필터 | docs/specs/headfi.md | |
| 340 | headfi 레거시 컬럼 | CONVENTIONS.md#핵심 불변 | 이동 |
| 341 | 액세서리 데이터 보존 | docs/specs/headfi.md | |
| 342 | 빈줄 | 서식 | |
| 343~348 | 기기 등록 모달 | docs/specs/headfi.md | |
| 349 | 저장 고정 + 스크롤 잠금 | headfi(저장 고정) / 핵심 불변(스크롤 잠금) | 이동 분할 |
| 350~351 | 액세서리 표기·음색 입력 없음 | docs/specs/headfi.md | |
| 352 | 빈줄 | 서식 | |
| 353~358 | 기기 상세 모달 | docs/specs/headfi.md | |
| 359~360 | 서식 | 서식 | |
| 361 | 빈줄 | 서식 | |
| 362~378 | 청음 평가·성능 13 | docs/specs/headfi.md | |
| 379 | 빈줄 | 서식 | |
| 380~389 | 성향 4·CHECK | docs/specs/headfi.md | |
| 390 | NULL≠0 | CONVENTIONS.md#핵심 불변 | 이동 |
| 391 | 빈줄 | 서식 | |
| 392~396 | 표시 | docs/specs/headfi.md | |
| 397 | 빈줄 | 서식 | |
| 398~401 | 레거시 평점·음색 컬럼 | CONVENTIONS.md#핵심 불변 | 이동 |
| 402 | 빈줄 | 서식 | |
| 403~410 | 평점을 쓰는 곳 | docs/specs/headfi.md | |
| 411 | 빈줄 | 서식 | |
| 412~417 | 외부 리뷰와 AI 분석 | docs/specs/headfi.md | |
| 418~419 | 서식 | 서식 | |
| 420 | 빈줄 | 서식 | |
| 421~437 | 청취 이력 | docs/specs/headfi.md | |
| 438 | 레거시 이력 이관 서술 | 삭제 | 순수 마이그레이션 이력 |
| 439 | 이력 카드 레이아웃 | docs/specs/headfi.md | |
| 440~441 | 서식 | 서식 | |
| 442 | 빈줄 | 서식 | |
| 443~450 | Insights 화면 규칙 | docs/specs/dashboard-insights.md | |
| 451~452 | 서식 | 서식 | |
| 453 | 빈줄 | 서식 | |
| 454~460 | Storage 버킷 | CONVENTIONS.md#Storage 버킷 | |
| 461~462 | 서식 | 서식 | |
| 463 | 빈줄 | 서식 | |
| 464~481 | 환경변수 | CONVENTIONS.md#환경변수 | |
| 482~483 | 서식 | 서식 | |
| 484 | 빈줄 | 서식 | |
| 485~498 | feature_list ID | CONVENTIONS.md#feature_list | |
| 499~500 | 서식 | 서식 | |
| 501 | 빈줄 | 서식 | |
| 502~506 | named export·서버 컴포넌트·props | 삭제 | AGENTS.md 중복 |
| 507 | stale state | docs/specs/ui.md | |
| 508~509 | Lyrics/Album Provider | docs/specs/player.md | |
| 510 | window.confirm 금지 | CONVENTIONS.md#핵심 불변 | 이동 |
| 511 | 필터 유지 | CONVENTIONS.md#핵심 불변 | 이동 |
| 512 | URL 유일 기준(일반) | CONVENTIONS.md#핵심 불변 | 이동 |
| 513 | 모달 스크롤 잠금 | CONVENTIONS.md#핵심 불변 | 이동 |
| 514 | 선조회 캐시 | CONVENTIONS.md#핵심 불변 | 이동 |
| 515 | 외부 링크 | CONVENTIONS.md#핵심 불변 | 이동 |
| 516 | 반응형 폭 | docs/specs/ui.md | |
| 517 | Artists 레이아웃 예외 | docs/specs/ui.md | |
| 518~528 | 채팅 오염("잘 처리됐습니다" 등) | 삭제 | 에이전트 채팅 답변 오부착 |
| 529~530 | GlobalAlbumPlayer·앨범 삭제 | docs/specs/player.md (- 목록화) | 규칙 살림 |
| 531 | 빈줄 | 서식 | |
| 532 | 대시보드↔Insights 공용 집계 | docs/specs/dashboard-insights.md | |
| 533 | 대시보드 구성('제거되었다') | dashboard-insights(현재형 '없다') | 변경 이력 |
| 534 | 메인 카드 스타일 | docs/specs/ui.md | |
| 535 | 다크 팔레트 | docs/specs/ui.md | |
| 536 | 랜덤 앨범 추천 ALBUM-037 | docs/specs/album.md ('제거되었다'→'없다') | 정리본 단일 위치 |
| 537 | 서식 | 서식 | |
| 538 | 빈줄 | 서식 | |
| 539~550 | AI 공통 | CONVENTIONS.md#AI 규칙 | |
| 551 | 빈줄 | 서식 | |
| 552~556 | Gemini | CONVENTIONS.md#AI 규칙 | |
| 557 | 빈줄 | 서식 | |
| 558~561 | Anthropic | CONVENTIONS.md#AI 규칙 | |
| 562 | 빈줄 | 서식 | |
| 563~565 | OpenAI | CONVENTIONS.md#AI 규칙 | |
| 566 | 빈줄 | 서식 | |
| 567~568 | 앨범 무드 헤더 | docs/specs/album.md | |
| 569 | 무드 9 고정 + 단건 할당 | 핵심 불변(9 고정 첫 문장) / album(나머지) | 이동 분할 |
| 570~572 | 무드 실행처·실패·maxDuration | docs/specs/album.md | |
| 573~574 | 서식 | 서식 | |
| 575 | 빈줄 | 서식 | |
| 576~580 | 스타일 Glass | docs/specs/ui.md | |
| 581 | Recharts 대신 SVG | 삭제 | 낡음(실제 recharts 사용) |
| 582 | @layer utilities | docs/specs/ui.md | |
| 583~584 | 서식 | 서식 | |
| 585 | 빈줄 | 서식 | |
| 586~591 | Archive 범위 | CONVENTIONS.md#Archive 범위 | |
| 592~593 | 서식 | 서식 | |
| 594 | 빈줄 | 서식 | |
| 595~602 | DB 변경 작업 규칙 | CONVENTIONS.md#DB 변경 작업 규칙 | |
| (신규) | 스펙 문서 표 | CONVENTIONS.md#스펙 문서 | 신규 |
| (신규) | 핵심 불변 규칙 절 | CONVENTIONS.md#핵심 불변 규칙 | 이동 집합 |

## 삭제 문장 수(요약)

채팅 오염 11줄(518~528), 폴더 구조·중복 패턴·모순·이력·낡은 규칙 등 포함. 상세는 위 표의 '삭제' 행. 총 삭제 대상 문장(규칙·이력·오염, 서식 제외): **약 95문장/줄**.

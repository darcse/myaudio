# 헤드파이·청음 평가·청취 이력 스펙

> CONVENTIONS.md의 핵심 불변 규칙을 먼저 따른다.

## 헤드파이 규칙

### 카테고리

헤드폰, 이어폰, 무선 헤드폰, 무선 이어폰, 스피커, DAC, AMP, DAC/AMP, DAP, Source, 기타

### 보유 상태

- 양도는 방출과 비슷하게 "보유중이 아닌 상태"지만 **판매 대상이 아니다**. 판매관리(`HeadfiSaleModal`)의 기기·액세서리 선택지와 집계에는 방출만 포함하고 양도는 제외한다.
- 청취 이력 선택, 매칭, 기분 추천 등은 `status2 = '보유중'`만 쓰므로 방출·양도 기기는 자동으로 빠진다.
- 소비 통계는 `status`를 보지 않는다. 방출·양도와 무관하게 구매액을 합산하고, 차감은 `headfi_sales`로만 한다.

### 액세서리

- 액세서리 카테고리는 기기 카테고리를 따르되, DAC / AMP / DAC/AMP / DAP / Source / 스피커 액세서리는 **"기타 케이블"** 하나로 묶는다.

- 기기와 액세서리는 `headfi_accessory_links`로 연결한다. 한 액세서리를 여러 기기에 연결할 수 있다.
- 방출(`released`)·양도(`transferred`) 액세서리도 연결 선택지에 노출하며, "방출" 또는 "양도" 표시를 붙이고 뒤로 정렬한다.
- 소비 통계는 기기 가격 + 독립 액세서리 가격 합산이다. 기기 가격에는 액세서리 가격을 섞지 않는다.
- 액세서리 관리 모달 필터: 카테고리, 상태(전체 / 보유중 / 방출 / 양도), 연결 기기 유무(전체 / 연결됨 / 미연결). 수정·저장 후에도 현재 필터를 유지한다.

- 독립 액세서리 데이터는 삭제·유실하지 않는다. 마이그레이션은 항상 이관 → 확인 SELECT → (별도 승인 후) 정리 순서로 진행한다.

### 기기 등록/수정 모달

- 상단: 브랜드, 모델명, 이미지, 카테고리 선택.
- 데스크톱은 좌우 2패널(약 3:7). 좌측 기본 정보(브랜드·모델 각 한 줄), 우측 탭 영역.
- 탭: 기본 정보 / 분석 / 액세서리. 분석 탭은 헤드폰·이어폰 계열에서만 노출. 탭은 아이콘 + 텍스트로 간결하게 표시한다.
- 모바일은 기존 단일 컬럼 구조를 유지한다.

- 하단 저장 버튼은 고정한다. 저장 후 스크롤 위치가 바뀌지 않아야 한다.

- 액세서리 선택 목록 표기: `제품명 | 가격`, 다른 기기에 연결된 경우 연결 기기를 모델명만(브랜드 제외) 표시한다.
- 유선 헤드폰/이어폰 폼에 음색 문자열(`temp`, `bright`) 입력은 없다. 저장 payload에도 이 키를 포함하지 않아 기존 DB 값이 지워지지 않는다.

### 기기 상세 모달

- 상위 탭: 기본 정보 / 청음 평가 / 추천 앨범 / 세팅.
- 청음 평가 탭 안의 세그먼트: 청음 평가 / FR 그래프 / 외부 리뷰 / AI 분석.
- 구매 정보 줄: `신품/중고 / 가격 / 보유 상태`. 방출 기기는 `방출(판매가)`, 판매 이력이 없으면 `방출`만, 양도 기기는 `양도`를 표시한다. 판매가는 목록 페이지에서 한 번 선조회한 캐시로 전달한다(여러 건이면 가장 최근 판매일 1건).
- 음색(온도/밝기) 표시는 없다. 온도/밝기가 필요하면 성향 `trait_warmth` / `trait_brightness`를 쓴다.

## 청음 평가 규칙

대상은 유선 헤드폰·이어폰이다. 무선·스피커 등 다른 카테고리로 바꿔 저장하면 청음 평가 값은 초기화(NULL)된다.

### 성능 13개 (1~10 정수, 높을수록 좋음, 총점 없음)

| 그룹 | 컬럼 |
|------|------|
| 저역 | `bass_quantity`, `bass_depth`, `bass_control` |
| 중역 | `midrange_body` |
| 고역 | `treble_airiness`, `treble_smoothness` |
| 기술·공간 | `resolution`, `dynamic_range`, `separation`, `soundstage`, `imaging` |
| 종합 | `musicality`, `listening_comfort` |

- 점수 기준: 5 = 같은 가격대 평균, 7 = 가격대 대비 우수, 9 = 보유 기기 중 최상위급, 10 = 들어본 것 중 최고.
- 양 계열 항목(`bass_quantity`, `midrange_body`, `treble_airiness`)은 "많을수록 좋음"이 아니라 "빈약하지 않은가"를 평가한다. 과다·치우침은 성향이 담당한다.
- 신규 컬럼 DB CHECK: 1~10. (기존 승계 9개 컬럼에는 DB CHECK가 없고 앱에서 검증)

### 성향 4개 (-2~+2 정수, 좋고 나쁨 없음, 평균·총점 제외)

| 컬럼 | -2 | +2 |
|------|----|----|
| `trait_warmth` | 차가움 | 따뜻함 |
| `trait_brightness` | 어두움 | 밝음 |
| `trait_vocal_position` | 후방 | 전진 |
| `trait_bass_decay` | 타이트 | 풍성 |

- 신규 컬럼 DB CHECK: -2~+2.

### 표시

- 레이더(성능 13축)는 13개를 모두 입력해야 표시한다. 일부만 입력하면 안내 문구만 보이고, 미입력 축을 0으로 그리지 않는다. 7점 우수선을 표시한다.
- 그룹 평균은 입력된 항목만 평균하고 "n개 평가"를 함께 표시한다. 단일 총점은 만들지 않는다.
- 성향은 점 표시 4줄과 한 줄 태그 요약(0·미입력은 요약에서 제외)이다. 성향은 레이더에 넣지 않는다.

### 평점을 쓰는 곳

- 청음 AI 분석, 추천 앨범: 성능 13(품질 평가) + 성향 4(소리의 성격, 우열 아님)를 구분해 전달.
- 매칭 점수: 후보 헤드폰 한 줄 요약의 저/중/고 밴드와 성향 4개, Musicality를 synergy 힌트로 사용.
- 기분 추천: `trait_warmth`, `trait_brightness`, `soundstage`.
- 포지션 맵: 유선 HP/IEM 화면 표시 좌표는 `computeWiredPositionCoords` 결과를 우선하고, null이면(6개 값 중 NULL 있음) 저장된 `position_x`/`position_y`를 쓴다. 둘 다 없으면 좌표 없는 기기다. 표시용 계산이며 DB에 일괄 저장하지 않는다. NULL을 0으로 바꾸지 않는다. 위치 설명은 `position_label`이 있으면 쓰고, 없으면 `fallbackWiredPositionLabel`을 쓴다. X는 `trait_warmth`와 `trait_brightness`, Y는 `resolution`·`separation`·`imaging` 평균 대비 `musicality`. AI(Gemini)는 라벨 문구만 생성한다. DAC/AMP 좌표는 출력 스펙 기반 AI 추정을 유지한다.
- 평점 저장 시 해당 기기의 `headfi_match_cache`는 삭제된다. `ai_sound_analysis`, `position_*`, 앨범 추천 결과는 자동으로 갱신되지 않으며 각 새로고침 시 재생성된다.
- 방출 기기의 AI 분석은 필요 없는 경우 `ai_sound_analysis`를 비울 수 있다(일회성 SQL). 방출 전환 시 자동으로 지우지는 않는다.

### 외부 리뷰와 AI 분석

- 유선 헤드폰·이어폰의 외부 리뷰 요약은 `headfi_notes`가 있으면 노트 우선으로 생성한다(웹 검색 없음, 모델 `gemini-3.8-flash` / `GEMINI_REVIEW_NOTE_MODEL`, temperature 0, thinkingLevel LOW). 노트가 없을 때만 Gemini Google Search 경로로 생성한다. 결과는 `ai_review_summary`, `ai_review_sources`, `ai_review_fetched_at`, `ai_review_origin`(`note`|`search`)에 저장한다.
- 노트 기반 요약은 한줄 요약·소리 성향과 기능·국내외 평가·장점과 주의점·어떤 사용자에게 맞나·결론 절만 쓰고, Sources URL을 출처로 저장한다. 화면에는 출처 URL을 표시하지 않고 `노트 기반` / `웹 검색` 배지만 보여 준다. 노트 `synced_at`이 요약 시각보다 나중이면 갱신 안내를 띄운다.
- 요약이 있으면 재생성하지 않는다. 갱신은 "리뷰 갱신" 버튼으로 수행한다. 노트 기반 일괄 재생성은 `scripts/headfi-review-from-notes.ts`만 허용한다(웹 검색 일괄은 금지). 요약 길이 상한이 있다.
- 청음 AI 분석(Anthropic)은 스펙(확정 사실) + 성능/성향 + FR 해석(있을 때) + 외부 리뷰 요약(있을 때)을 입력으로 한다. 노트가 있으면 `확인되지 않은 항목` 절을 함께 넣고, 그 목록은 언급하지 않거나 "확인되지 않음"으로만 쓴다. 리뷰·FR이 없으면 해당 블록을 생략한다. 확정 사실과 리뷰가 충돌하면 확정 사실이 우선하고, 청음 평가와 리뷰가 다르면 차이로 명시한다.
- AI 분석 일괄 재생성은 `scripts/headfi-sound-analysis-batch.ts`로만 한다.
- 검색/노트 요약(리뷰 수집)과 분석은 별도 요청으로 분리한다. 한 서버 요청에서 함께 수행하지 않는다 (타임아웃 방지).

## 청취 이력 (`album_listen_history`) 규칙

선택 구성은 **Media + Source / Amp 1 + Amp 2 + Receiver** 이다.

| 항목 | 컬럼 | 선택 가능 카테고리 / 값 | 필수 |
|------|------|-------------------------|------|
| Media | `media` (text) | Apple Music, Spotify, YouTube Music, Stage+, CD, LP, Cassette, FLAC/MP3(저장값은 `FLAC`), 기타 | 필수 |
| Source | `source_id` (FK headfi, ON DELETE SET NULL) | Source, DAP | 필수 |
| Amp 1 | `dac_amp_id` | DAC, AMP, DAC/AMP, 기타 | 선택 |
| Amp 2 | `dac_amp2_id` (FK headfi, ON DELETE SET NULL) | DAC, AMP, DAC/AMP, 기타 | 선택 |
| Receiver | `headphone_id` | 헤드폰, 이어폰, 무선 헤드폰, 무선 이어폰, 스피커 | 필수 |

- 모든 슬롯에서 선택 가능한 기기는 보유중(`status2 = '보유중'`)만이다.
- 슬롯별 카테고리 상수와 포매터는 `src/lib/listenHistoryGear.ts` 한 곳에서 관리한다. 컴포넌트에서 카테고리 목록을 중복 정의하지 않는다.
- Media의 `FLAC`은 저장값을 바꾸지 않고 표시 라벨만 `FLAC/MP3`로 매핑한다(공용 상수에서 관리). 통계·필터는 저장값 기준이다.
- 선택 옵션과 이력 카드의 기기 표기는 **브랜드를 빼고 모델명만** 쓴다. (다이어리 화면도 동일)
- `album_listen_history`에는 `user_id` 컬럼이 없다. `dac_amp_id` / `headphone_id`에는 FK가 없다.

- 이력 카드 레이아웃: 날짜 옆 시간·날씨 / 소감 / 미디어·리시버 배지 / Source / Amp 1 / Amp 2.

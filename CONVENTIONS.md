# CONVENTIONS.md — myaudio

## 프로젝트 개요
개인 음악·헤드파이 라이브러리. 앨범·아티스트·헤드파이 기기·가사를 관리한다.
배포 URL: https://audio.sshlove.com

## 필수 절차
- 작업 대상 화면·기능의 스펙 파일을 먼저 읽고, 플래너는 TASK.json context에 읽을 스펙 파일을 적는다 (스펙 문서)
- 데이터를 바꾸는 SQL은 실행 전 CSV 백업을 받고, 실행한 SQL은 `docs/sql/`에 저장한다 (DB 변경 작업 규칙)
- DROP 등 파괴적 SQL은 JW 확인 후 실행한다. SQL 실행은 플래너만 하고, 에이전트는 스키마 변경이 필요해 보이면 직접 ALTER 하지 않고 보고한다 (DB 변경 작업 규칙)
- 데이터 이관 → 확인용 SELECT → 구 컬럼 정리(DROP) 순서로 하고, DROP은 확인 후 별도 단계로 한다. ALTER는 컬럼 하나당 한 문장, CHECK 제약 이름은 `pg_constraint`로 확인한다 (DB 변경 작업 규칙)
- SQL 작성 전 id 타입을 확인하고, 목록에 없는 테이블은 추측하지 말고 조회한다 (id 타입)
- mybooks 전용 테이블은 건드리지 않고, 공용 요소(auth.users, RLS, monthly_review_comments)는 mybooks 영향부터 확인한다 (DB 변경 작업 규칙)
- AI 모델명은 `src/lib/aiModels.ts`에서만 정의하고, AI·외부 호출은 try/catch로 감싼다 (AI 규칙)
- 레거시 컬럼은 읽거나 쓰지 않고, 성향 값의 NULL과 0을 뭉개지 않는다 (핵심 불변 규칙)

## 스펙 문서
| 작업 대상 | 읽을 파일 |
|-----------|-----------|
| 앨범 폼·상세·아티스트 메뉴·무드·랜덤 추천 | `docs/specs/album.md` |
| 앨범 플레이어·애플뮤직·재생바·앨범 삭제 | `docs/specs/player.md` |
| 헤드파이 기기·청음 평가·청취 이력 | `docs/specs/headfi.md` |
| 대시보드·Insights | `docs/specs/dashboard-insights.md` |
| Constellation(아티스트 그래프) | `docs/specs/constellation.md` |
| 스타일·테마·반응형 | `docs/specs/ui.md` |

해당 화면·기능을 수정하는 작업은 표의 스펙 파일을 반드시 읽는다. 플래너는 TASK.json context에 읽을 스펙 파일을 적는다.

## 기술 스택
- Framework: Next.js 15 App Router + TailwindCSS v4
- Database: Supabase (Auth + PostgreSQL + RLS) — mylibrary / mybooks와 동일 인스턴스 공유
- Deployment: Vercel
- AI: Gemini (`gemini-3.5-flash-lite`), OpenAI (`gpt-5.4-mini`), Anthropic Claude Sonnet. 모델명 기본값은 `src/lib/aiModels.ts` 한 곳에서 관리
- External API: YouTube IFrame Player API, YouTube oEmbed, YouTube Music 카탈로그(비공식 내부 API, 한국 앨범 트랙 제목 한정), iTunes Lookup / Search API(애플뮤직 앨범 가져오기·주소 찾기, 키 불필요)
- Font: Pretendard
- dev 런처: Tauri 웹뷰(macOS). 외부 링크 열기는 런처 capabilities의 shell open 권한(`http`/`https` 한정)이 있어야 동작한다.

## 적용 스택 규칙
stacks/tailwind.md, stacks/supabase.md, stacks/ai-api.md, stacks/vercel.md

## 영역

영역: 개인

---

## 회고 등급
회고 등급: standard

## 하네스 예외
- **푸시 시점**: 공통 규칙은 작업(TASK) 1건마다 검토 후 커밋·푸시하고 사후 보고하는 것이다. 다만 같은 화면·기능을 JW가 눈으로 확인하며 여러 번 다듬는 UI 작업(레이아웃, 차트 표시 방식, 문구·스타일 조정 등)은 플래너가 판단해 **커밋만 하고 푸시는 미룬다**. JW가 화면 확인을 마치고 푸시를 지시하거나 "완성" 취지로 말하면 그때 한꺼번에 푸시한다. 미룰 때는 미푸시 커밋이 있다는 사실을 보고에 적는다.
- 한두 줄짜리 단순 UI 수정(표시 문구·요소 제거 등)은 JW 화면 확인을 기다리지 않고 검증(tsc·lint) 후 바로 푸시하고 사후 보고한다. 같은 화면을 여러 번 다듬는 UI 작업만 위 규칙대로 푸시를 미룬다.
- 확인할 화면이 없는 로직·데이터·규칙 변경, 버그 수정, 문서 변경은 공통 규칙대로 검토 후 바로 푸시한다. 판단이 애매하면 푸시 전에 JW에게 묻는다.
- 이 예외는 푸시 시점만 바꾼다. 워커의 git 금지, 플래너의 diff 검토, 커밋 메시지 형식, passes 변경 절차는 공통 규칙 그대로다.

## DB 테이블
mylibrary / mybooks와 동일한 Supabase 인스턴스를 공유한다.
아이폰 앱(`~/vibe/my/myaudio-ios`)도 `album`·`artists`·`headfi`·`album_listen_history`를 직접 쓸 예정이다. 이 테이블의 컬럼이나 RLS를 바꿀 때는 앱 영향도 확인한다.
별도 prefix 없음 — 이 앱에서 사용하는 테이블만 접근한다.

### 사용 테이블
| 테이블 | 용도 |
|--------|------|
| `album` | 음악 앨범 컬렉션 (`all_time_tier`, `genre1`, `genre2`, `mood_name`, `mood_manually_set`, `artist_type`, 작곡가 4종 `composer` / `composer_country` / `composer_era` / `composer_wiki_url`, 재생 연결 `youtube_playlist_id` / `youtube_tracks` / `apple_music_url` 포함) |
| `artists` | 아티스트 프로필 (`artist_name` UNIQUE, Favorite 여부 `is_favorite`(boolean, 기본 false), 보조이름 `name_alt`, 바이오, 프로필 이미지, 외부 링크). 아티스트 목록 자체는 `album.artist` 문자열로 묶고, 프로필 행은 상세 진입 시 생성 |
| `artist_notes` | 옵시디안 아티스트 노트(reviewed만) 원문. `slug` PK, `match_keys`(이름·한글명·별칭 소문자 trim)로 아티스트명과 매칭, authenticated select만. 헤르메스가 `upsert_artist_note` RPC로 적재. 후보 조회는 `list_artist_candidates`(album.artist 기준 목록 + has_note), 적재 현황은 `list_artist_notes` |
| `headfi` | 헤드파이 기기 컬렉션 (보유 상태 `status2`, 청음 평가, AI 분석, 외부 리뷰 요약, 포지션 좌표 포함) |
| `headfi_accessories` | 독립 액세서리 (id uuid, 카테고리·이름·가격·구매일, `status`: `owned` / `released` / `transferred`) |
| `headfi_accessory_links` | 기기 ↔ 액세서리 연결 (N:M). `headfi_id` int FK, `accessory_id` uuid FK, 둘 다 ON DELETE CASCADE, UNIQUE(headfi_id, accessory_id), user_id 기반 RLS |
| `headfi_combos`, `headfi_sales`, `headfi_device_settings`, `headfi_match_cache` | 조합 / 판매 / 게인 세팅 / 매칭 점수 캐시 |
| `lyrics` | 가사/음원 컬렉션 |
| `album_listen_history` | 앨범 청취 이력 |
| `album_mood_groups` | 무드보드 그룹 캐시 (9개 무드) |
| `album_moods` | 사용자별 무드명 관리 |
| `monthly_review_comments` | 월별 Archive Gemini 코멘트 캐시 (mybooks와 공용). 이 앱은 T-240부터 읽거나 쓰지 않는다 |

### 접근하지 않는 테이블 (mybooks 전용)
`books`, `comics`, `photobook`, `book_highlights`, `book_stats_comments`

### 크로스 참조 (앱 내 허용)
- `album.best_match_combo_id` → `headfi_combos.id`, `album.best_match_headphone_id` → `headfi.id` 참조 (베스트 매칭, FK on delete set null).
- `headfi.ai_recommended_album_ids` → `album.id` 참조 (같은 앱 내)
- 작곡가는 별도 테이블 없이 `album.composer` 문자열로 묶는다. 작곡가 프로필은 같은 이름의 `artists` 행을 공유한다.

### id 타입 (SQL 작성 시 확인 필수)
- `album.id`: integer
- `artists.id`: uuid
- `headfi.id`: integer
- `headfi_accessories.id`: uuid
- `album_listen_history.id`: uuid, `album_id`: bigint, 기기 컬럼(`source_id` / `dac_amp_id` / `dac_amp2_id` / `headphone_id`): integer
- `headfi_match_cache`: `id` uuid, `base_gear_id` / `target_gear_id` integer, `combo_id` uuid
- `headfi` 청음 평점 컬럼은 모두 smallint, NULL 허용, 기본값 없음
- `album.youtube_tracks`: jsonb, `album.youtube_playlist_id` / `album.apple_music_url`: text
- 그 외 테이블은 추측하지 말고 조회 후 확인한다.

## Storage 버킷
| 버킷 | 용도 |
|------|------|
| `lyrics-audio` | 가사 오디오 파일 (mp3, wav, flac) |
| `lyrics-covers` | 가사 커버 이미지 |
| `headfi-fr` | 헤드파이 FR 그래프 이미지 (png, jpg, jpeg, webp, gif) |

## 환경변수
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
GEMINI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

# (선택) 모델명 덮어쓰기 — 설정하면 src/lib/aiModels.ts 기본값보다 우선한다.
ANTHROPIC_HEADFI_MODEL=
ANTHROPIC_LYRICS_TRANSLATE_MODEL=   # 미설정 시 ANTHROPIC_HEADFI_MODEL → 상수 순으로 폴백
OPENAI_ARTIST_BIO_MODEL=
OPENAI_MATCH_SCORE_MODEL=
```

- 모델을 교체할 때는 로컬 `.env.local`과 Vercel 환경변수에 옛 모델명이 남아 있지 않은지 함께 확인한다. 환경변수가 코드의 새 기본값을 덮어쓴다.
- 유튜브·애플뮤직 연동(oEmbed, 유튜브 뮤직 카탈로그, iTunes Search API)은 키가 필요 없다.

## feature_list/ ID 규칙
| prefix | 카테고리 |
|--------|----------|
| `SETUP-` | 프로젝트 초기 세팅 |
| `ALBUM-` | 앨범 / 무드 / 청취 이력 / 아티스트·작곡가 / 앨범 플레이어 / 외부 재생 연결 |
| `RECORDSHELF-` | CD·LP·Cassette 실물 음반 |
| `GEAR-` | 헤드파이 기기 (기기·조합·매칭·판매·액세서리·청음 평가) |
| `STATS-` | Insights 통계 |
| `LYRICS-` | Lyrics 메뉴 |
| `LYRICSTRANSLATE-` | 가사 번역 |
| `UX-` | 공통 UX / 레이아웃 |
| `AUTH-` | 인증 |
| `BUG-` | 버그 수정 |

## AI 규칙
### 공통
- AI API 호출은 반드시 try/catch로 감싼다. 실패 시 원인이 화면에 구분되어 보이게 한다 (예: 출력 길이 초과, 파싱 실패, 호출 실패).
- 모델명은 `src/lib/aiModels.ts`에서만 정의한다. 다른 파일에 모델명 문자열을 하드코딩하지 않는다.
- `withRetry` 헬퍼로 429/503 에러 처리 (최대 3회, retry delay는 에러 메시지에서 파싱)
- AI 편향 방지: 후보 아이템 전달 전 random shuffle + slice 적용
- 네이티브 JSON 모드는 쓰지 않는다. 프롬프트에서 JSON을 요청하고, markdown 코드블록이나 잡텍스트는 파싱 전에 제거(`extractJsonObjectFromText` / `extractJsonArrayFromText`)한다.
- 응답이 길어질 수 있는 호출은 `max_tokens` 한도에 걸려 JSON이 잘리는지 확인한다. 한도에 걸리면 `stop_reason`으로 구분해 "출력 길이 초과"로 처리하고, 프롬프트에 분량 가이드를 둔다.
- 미입력(NULL) 값은 "모름"으로 전달하고 추정하게 하지 않는다.
- AI가 아닌 외부 호출(oEmbed, 유튜브 뮤직 카탈로그, iTunes)도 try/catch와 타임아웃을 두고, 실패가 화면 동작을 막지 않게 한다.

### Gemini
- `googleSearch: {}` vs `googleSearchRetrieval: {}` — SDK 버전 확인 후 사용
- 검색 출처 URL은 프롬프트로 생성하게 하지 않고 검색 근거(grounding) 메타데이터만 사용한다.
- 외부 리뷰 검색, 앨범 소개, 장르 추천, 트랙리스트 등 검색이 필요한 기능은 Gemini가 담당한다.

### Anthropic
- 청음 AI 분석, 앨범 추천, FR 그래프 비전 해석, 가사 번역에 사용한다. 호출은 `thinking: disabled`로 한다.
- FR 해석은 Anthropic 비전(이미지 + 텍스트)이다. Gemini Vision은 사용하지 않는다.

### OpenAI
- 매칭 점수는 Chat Completions, 아티스트 바이오는 Responses API + web_search를 사용한다.

## Archive 범위
myaudio Archive는 아래 항목만 집계한다:
- 앨범 청취 이력 (`album_listen_history`)
- 헤드파이 기기 구매 (`headfi.purchase_date`)
- 가사 등록 (`lyrics.created_at`)

## DB 변경 작업 규칙
- SQL은 플래너가 직접 실행한다. 데이터를 바꾸는 SQL은 실행 전 CSV 백업을 받고, 실행한 SQL은 `docs/sql/`에 저장한다. DROP 등 파괴적 SQL은 JW 확인 후 실행한다.
- ALTER는 컬럼 하나당 한 문장으로 나눈다. CHECK 제약 변경은 `drop constraint` → `add constraint` 두 문장으로 나눠 순서대로 실행하고, 실제 제약 이름은 `pg_constraint` 조회 결과로 확인한 뒤 쓴다(이름을 추측하지 않는다).
- 데이터 이관 → 확인용 SELECT → 구 컬럼 정리(DROP) 순서로 진행하고, DROP은 확인 후 별도 단계로 한다. 기존 컬럼은 원칙적으로 삭제하지 않고 레거시로 남긴다.
- 에이전트는 스키마 변경이 필요해 보여도 직접 ALTER 하지 않고 먼저 보고한다.
- 공용 요소(`auth.users`, user_id 기반 RLS, `monthly_review_comments`)를 바꿀 때는 mybooks 영향부터 확인한다.
- mybooks 전용 테이블(books, comics, photobook, book_highlights, book_stats_comments)은 건드리지 않는다. 공용 요소(auth.users, RLS, monthly_review_comments) 변경이 필요하면 구현하지 말고 `result`에 보고한다.

## 핵심 불변 규칙

여러 화면에 걸쳐 어기면 바로 버그가 난다. 스펙 문서에 같은 문장을 중복하지 않는다.

### 성향 NULL ≠ 0
- **미입력은 NULL, 중립은 0이다.** `?? 0`, `|| 0`, `> 0`으로 두 값을 뭉개지 않는다. NULL은 "모르는 값"이며 AI에도 추정하지 않게 전달한다.

### 기기·액세서리 보유 상태 값
- 기기 보유 상태 `headfi.status2`는 한글 값이다: **보유중 / 방출 / 양도** (선택 안 함은 빈 문자열). 영문 값을 쓰지 않는다.
- 액세서리 상태 `headfi_accessories.status`는 영문 값이다: **`owned` / `released` / `transferred`(양도)**. 기기와 컨벤션이 다르므로 혼동하지 않는다. DB CHECK 제약 `headfi_accessories_status_check`는 이 3값을 모두 허용해야 한다.

### 화면 선택 상태는 URL이 유일한 기준
- **토글과 선택 대상은 URL(`role`, `artist`)이 유일한 기준이다.**
  - 경로: `/artists?role=artist|composer&artist={이름}`. `role=composer`가 아니면 아티스트 뷰다.
  - 토글과 선택은 URL에서 파생한다. 별도 state로 복제하거나 effect로 URL과 동기화하지 않는다(과거 이 구조 때문에 버그가 연쇄로 났다).
  - 목록 클릭·토글 전환은 `router.replace`로 URL만 바꾼다. 앨범 모달 링크는 `push`라 뒤로가기로 돌아갈 수 있다.
  - URL의 이름이 목록에 없으면 화면 표시만 첫 항목으로 폴백한다. URL은 고치지 않는다.
- **화면 선택 상태를 URL로 공유하는 경우**(아티스트 메뉴 등) URL을 유일한 기준으로 둔다. 같은 값을 state로 복제하고 effect로 맞추지 않는다.

### 유튜브 플레이어 인스턴스·onReady
- 유튜브 플레이어 인스턴스는 **1개**다.
- 플레이어 메서드는 `onReady` 이후에만 호출한다. `playerRef` 등록과 진행 타이머 시작도 `onReady` 뒤에 한다. 닫기·언마운트 시 타이머, 타임아웃, 플레이어, iframe을 모두 정리한다(`teardownPlayer`).

### 레거시 컬럼 사용 금지
- `album.manual_recommended_headphone_ids`는 레거시(앱에서 읽기·쓰기 안 함).
- `album.score_critic*` 컬럼은 미사용.
- **레거시 컬럼**: `headfi.cable`, `cable_price`, `eartip`, `eartip_price`, `accessory`, `accessory_price`는 더 이상 쓰지 않는다. 값은 모두 NULL로 비웠고 컬럼은 삭제하지 않고 남겨둔다. 통계와 상세 화면은 이 컬럼을 읽지 않는다.
- 구 평점 컬럼: `bass_speed`, `dynamics_slam`, `tone_warmth`, `vocal_position`, `midrange_clarity`, `treble_brightness`, `timbre`. 폼·표시·AI·포지션·매칭 어디에서도 읽지 않는다. 같은 이름의 의미 변경은 하지 않고, 의미가 바뀌는 항목은 새 컬럼으로 추가한다.
- 음색 문자열 컬럼: `headfi.temp`(온도), `headfi.bright`(밝기). 폼 입력, 상세 표시, AI 프롬프트, 매칭, 추천에서 읽거나 쓰지 않는다. 컬럼과 기존 값은 남겨둔다. 대체는 `trait_warmth` / `trait_brightness`.

### 무드 9개 고정
- 무드 이름은 `album_mood_groups.mood_name` 9개이며 개수는 **9로 고정**이다(10개를 만들면 전체 재분류가 422로 실패).

### 공통 UX 불변
- **`window.confirm` / `alert` / `prompt` 사용 금지.** dev 런처(Tauri 웹뷰)에서 깨질 수 있으므로 항상 인라인 확인 UI를 쓴다.
- 필터가 걸린 목록에서 수정·저장 후에는 현재 필터를 유지한다. (저장 시 필터가 "전체"로 초기화되지 않게 한다.)
- **모달 배경 스크롤 잠금**: 모달이 열려 있는 동안 body 스크롤을 잠그고, 닫을 때(닫기 버튼, 오버레이 클릭, 저장 후 닫힘, 언마운트, 링크 이동) 반드시 해제한다. 기기 등록/수정, 액세서리 관리, 판매관리, RecordShelf 상세, 앨범 플레이어 확장 모달 등 모든 모달에 적용한다.
- **선조회 캐시 전달**: 상세·폼 모달이 쓰는 연결 데이터(액세서리 연결, 판매가 등)는 목록 페이지에서 한 번 선조회한 캐시(`accessoryLinksCache` 등)를 props로 전달한다. 모달을 열 때마다 새로 조회하지 않는다. 저장 직후에는 캐시를 먼저 갱신한 뒤 상세를 연다. 캐시를 안 넘기는 화면(대시보드 등)은 폴백으로 직접 조회한다. 선조회는 필요한 컬럼만, 기존 선조회와 병렬로, 페이지 렌더를 막지 않게 한다. 로딩 중에는 스피너를 쓰고 끝난 뒤에만 빈 상태("-", "없습니다")를 표시한다.
- **외부 링크**: `<a href target="_blank" rel="noopener">`로 즉시 연다. iOS에서는 클릭 후 비동기 작업을 거친 `window.open`이 팝업으로 차단된다.

### 코드 작성
- props 타입은 인터페이스로 별도 정의한다.

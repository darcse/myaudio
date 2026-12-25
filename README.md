# 🎧 myaudio — 개인 음악, 실물 음반 및 헤드파이 라이브러리 명세서

> 문서 갱신 기준일: 2026-11-30 · 작업·핸드오프 절차는 [HARNESS.md](HARNESS.md)를 기준으로 합니다.

myaudio는 개인이 보유하고 감상한 **음악 앨범(Pop & Rock / Classic), 아티스트·작곡가(Artists), 가사 번역 노트(Lyrics), RecordShelf(CD/LP/Cassette 실물 음반), 헤드파이 기기(Head-fi), 가사·음원 플레이어(Works), 청취 통계 및 아카이브(Insights)**를 한곳에서 체계적으로 등록, 검색, 분석, 회고하는 프리미엄 개인 오디오 라이브러리 웹 애플리케이션입니다. 

본 애플리케이션은 **Apple Music(iTunes Lookup/Search API)**을 연동하여 앨범 메타데이터와 커버를 가져오고, **Gemini AI / OpenAI GPT / Anthropic Claude** 다중 AI 프로바이더 모델을 깊이 있게 활용하여 도메인별 AI 해석, 추천 및 시각화(산점도, 매칭 스코어링 등) 기능을 제공합니다. 또한 **유튜브 뮤직 앨범 재생목록을 앱 안의 전역 플레이어로 바로 재생**하고, **애플뮤직·유튜브 뮤직·Stage+ 앱으로 바로 연결**하거나 **Apple 단축어로 내 보관함 앨범을 바로 재생**해 추천받은 앨범을 곧바로 들을 수 있습니다.

---

## 1. 기술 스택 (Tech Stack)

*   **Framework**: Next.js 15 (`15.5.19`, App Router, Server Actions, Route Handlers), React 19 (`19.1.0`), TypeScript 5
*   **Styling**: Tailwind CSS v4, CSS 변수 기반 테마 시스템 (Light / Dark / Auto), Pretendard 폰트
*   **Database & Storage**: Supabase (PostgreSQL, Supabase Auth, Storage, RLS)
    *   *주의: 기존 mylibrary / mybooks 서비스와 동일한 Supabase 인스턴스를 공유하며, myaudio 도메인 테이블만 독립적으로 사용합니다.*
*   **AI Integration (Multi-Provider Architecture)**: 모델명 기본값은 `src/lib/aiModels.ts` 한 곳에서 관리합니다. (Gemini / OpenAI / Anthropic 모두 환경변수로 덮어쓸 수 있음)
    *   **Google Gemini**: `gemini-3.5-flash-lite` — 앨범 소개·무드 분류, 기분/앨범 추천, 포지션 라벨, 외부 리뷰 검색 요약(Google Search 연동) 등
    *   **OpenAI**: `gpt-5.4-mini` — 기기 조합 매칭 스코어링(Chat Completions), 아티스트 국문 바이오(Responses API + Web Search)
    *   **Anthropic**: `claude-sonnet-5-5` — 청음 AI 분석, 추천 앨범 해설, FR 그래프 비전 해석, 가사 번역
*   **External APIs**: Wikipedia API, YouTube IFrame Player API, YouTube oEmbed, YouTube Music 카탈로그(비공식, 한국 앨범 트랙 제목 한정), iTunes Lookup / Search API (유튜브·애플 연동은 모두 API 키 불필요)
*   **Key Libraries**:
    *   `lucide-react` (아이콘)
    *   `sonner` (Toast 알림)
    *   `react-markdown` (AI 텍스트 렌더링)
    *   `recharts` (헤드파이 레이더 차트)
    *   `sharp` (PWA 아이콘 생성 스크립트)
*   **Dev Launcher**: Tauri 웹뷰(macOS). 외부 링크는 런처 capabilities의 shell open 권한(`http`/`https`)으로 기본 브라우저에서 연다.

---

## 2. 폴더 구조 (Directory Structure)

```text
myaudio/
├── src/
│   ├── app/
│   │   ├── layout.tsx                  # 전역 레이아웃 (Theme, Lyrics/Album Player, Navigation, Footer 등)
│   │   ├── page.tsx                    # 메인 대시보드 (Stat 바, 오늘의 앨범, 보유 기기, 이번 주 Weekly Hot, 최근 청취 앨범 6장, 최근 등록 앨범, 최근 구매 기기)
│   │   ├── globals.css                 # 전역 스타일 및 Tailwind v4 유틸리티 클래스
│   │   ├── login/                      # 로그인 페이지
│   │   ├── albums/                     # Pop & Rock 앨범 라이브러리, 음감 다이어리(/albums/diary), 통계(/albums/stats), 공용 훅(_hooks), 취향 점수(_components/AlbumTasteScoreSection.tsx), 커버 업로드 등
│   │   ├── classic/                    # Classic 카탈로그 (/classic → /classic/albums 리다이렉트, /classic/albums, /classic/artists)
│   │   ├── artists/                    # Pop & Rock 아티스트 관리 (URL 기준 선택, Favorite 토글(_components/ArtistFavoriteToggle.tsx, lib/setArtistFavorite.ts), GPT 바이오, 외부 링크, 아티스트 빠칭코; role=composer는 /classic/artists로 리다이렉트)
│   │   ├── lyrics/                     # 가사 번역 노트 (AI 번역, 원문·발음·번역, 유튜브 연동, 트랙리스트 편집)
│   │   ├── constellation/              # 아티스트 그래프 (캔버스 엔진·패널·검색은 _components, 계산은 lib/constellation)
│   │   ├── recordshelf/                # 옛 주소. Insights의 RecordShelf 탭으로 넘긴다
│   │   ├── headfi/                     # 헤드파이 기기 목록, 조합 관리(/combos), 앨범 매칭(/match), 포지션맵·매칭맵(/map), 판매관리, 액세서리 관리
│   │   ├── works/                      # 가사·음원 라이브러리 및 전역 HTML5 연속 오디오 플레이어
│   │   ├── insights/                   # 청취 통계 및 아카이브 대통합 (랭킹, 추이, 사용통계, 장르통계, 아카이브)
│   │   ├── archive/                    # (레거시 호환) /insights?tab=archive 리다이렉트
│   │   └── api/                        # AI 연동, Apple Music 가져오기/찾기, 유튜브 트랙 제목 조회, 수동 무드 지정 등 API 라우트
│   ├── components/                     # 공통 및 도메인별 UI 컴포넌트 (CatalogTabBar, Navigation, GlobalAlbumPlayer, GlobalLyricsPlayer 등)
│   ├── contexts/                       # 전역 Context (LyricsPlayerProvider, AlbumPlayerContext)
│   ├── hooks/                          # 공용 커스텀 훅 (useAuthState, useLockBodyScroll, useAlbumTasteScore.ts 등)
│   ├── lib/                            # 유틸리티 라이브러리
│   │   ├── supabase/                   # Supabase client / server 설정, 1,000행 제한 대응 조회(fetchAllRows.ts)
│   │   ├── aiModels.ts                 # AI 모델명 기본값 단일 관리 (Gemini/OpenAI/Anthropic은 env로 덮어쓰기 가능)
│   │   ├── catalogScope.ts             # Pop & Rock('popular') / Classic('classic') 스코프 및 경로 헬퍼
│   │   ├── catalogLibraryCache.ts      # 카탈로그 탭 이동 메모리 캐시 및 백그라운드 재검증 (60초 TTL)
│   │   ├── gemini.ts                   # Gemini API 헬퍼 및 retry 로직 (검색 근거 URL 반환 포함)
│   │   ├── openaiArtistBio.ts          # OpenAI Responses API 기반 아티스트 바이오 생성
│   │   ├── openaiHeadfi.ts             # OpenAI Chat Completions 기반 기기 조합 매칭 스코어
│   │   ├── anthropicHeadfi.ts          # Anthropic Claude 기반 청음 AI 분석·추천·FR 비전 해석
│   │   ├── anthropicLyricsTranslate.ts # Anthropic Claude 기반 가사 번역
│   │   ├── albumEnrichment.ts          # 신규 앨범 등록 후 소개·무드 자동 생성 및 수동 무드 저장
│   │   ├── albumTasteScore.ts          # 앨범 취향 점수 상수·규칙 점수 계산·제외 앨범 타입 정의
│   │   ├── albumTasteScoreInputs.ts    # 앨범 취향 점수 입력(아티스트 All Time 수·Favorite·청취 통계) 조회
│   │   ├── listenHistoryGear.ts        # 청취 이력 Source / Amp / Receiver / Media 공용 상수·포매터
│   │   ├── listenHistoryCombo.ts       # 감상 기록 조합 채움·매체 자동 매핑·스피커 조합 판정
│   │   ├── headfiMatchScore.ts         # 기기 조합 매칭 프롬프트·신호 경로 규칙·마스터 가산점 계산
│   │   ├── headfiMatchCacheInvalidation.ts # 기기 변경 시 매칭 캐시 무효화 판정
│   │   ├── headfiSoundScores.ts        # 청음 평점(성능 13 + 성향 4) AI 프롬프트 블록 공용 정의
│   │   ├── headfiPosition.ts           # 포지션 맵 좌표 공식 (유선 HP/IEM)
│   │   ├── headfiReviewSources.ts      # 외부 리뷰 요약 출처 파싱·길이 상한·캐시 판정
│   │   ├── youtubePlaylist.ts          # 유튜브 재생목록 주소 → ID 추출
│   │   ├── youtubeIframeApi.ts         # IFrame API 스크립트 1회 로드, 플레이어 준비 판정
│   │   ├── youtubeTracks.ts            # 트랙 목록 캐시 형식·불일치 판정
│   │   ├── appleMusic.ts               # 애플뮤직 URL 파싱 및 iTunes 검색 결과 정규화·일치도 판정
│   │   └── weeklyHot.ts                # 롤링 7일 Weekly Hot 집계
│   ├── middleware.ts                   # src/proxy.ts re-export
│   └── proxy.ts                        # 쿠키 기반 세션 갱신(getClaims) 및 보호 경로 리다이렉트
├── feature_list/                       # 하네스 검증용 JSON 파일군 (SETUP, ALBUM, CLASSIC, GEAR, LYRICS, LYRICSTRANSLATE, RecordShelf, UX, STATS, BUG)
├── public/                             # PWA 아이콘 및 정적 에셋
├── scripts/                            # 트랙리스트 보충, base64 커버 이관, 조합 프롬프트 스냅샷 등 운영 스크립트
├── CONVENTIONS.md                      # 프로젝트 코딩 컨벤션 및 DB 맵핑 규칙
├── HARNESS.md                          # 하네스 운용 및 에이전트 작업 절차
└── README.md                           # (본 문서) 프로젝트 기능/스펙 명세서
```

---

## 3. 데이터베이스 및 Storage 설계

myaudio는 Supabase PostgreSQL 인스턴스를 공유하며 다음 테이블 및 Storage 버킷을 단독으로 사용합니다.

### 3.1. 주요 테이블 명세

| 테이블명 | 용도 | 설명 |
| :--- | :--- | :--- |
| `album` | 앨범 메타데이터 정보 | 제목, 아티스트(연주자), 아티스트 구분(`artist_type`: 솔로/아이돌/밴드/걸스 밴드/그룹/연주자/지휘자/음악감독/기타), 발매일, 장르(`genre1`, `genre2` — Classic일 때 장르2는 형식), 국가(연주자 국적), 오디오 태그, 실물 음반 보유 여부(`owns_cd`, `owns_lp`, `owns_cassette`), 앨범 타입(정규/EP/싱글/라이브/컴필레이션/베스트·스페셜/OST/리메이크/리믹스), AI 소개문, 커버 URL, 무드(`mood_name`), 수동 무드 재분류 플래그(`mood_manually_set`), **Classic 전용 필드**(`classic_instrument` 대표 악기, `composers` jsonb 최대 6명 및 대표 작곡가 레거시 컬럼 `composer` / `composer_country` / `composer_era` / `composer_wiki_url`), **트랙리스트**(`tracks` jsonb — `{ disc, no, title, duration_ms }` 배열), **외부·재생 연결**(`title_song_url` Pop은 유튜브 URL / Classic은 Stage+ URL, 유튜브 뮤직 재생목록 ID `youtube_playlist_id`, 트랙 목록 캐시 `youtube_tracks` jsonb, 애플뮤직 앨범 주소 `apple_music_url`) 등 |
| `album_listen_history` | 앨범 청취 이력 | 청취 일자, 소감(리뷰), 감상 시 날씨/온도, 매체(`media`: Apple Music / Spotify / YouTube Music / Stage+ / CD / LP / Cassette / FLAC / 기타), 소스 기기(`source_id`), 앰프 1·2(`dac_amp_id`, `dac_amp2_id`), 리시버(`headphone_id`), 조합(`combo_id`)을 누적 기록. 구성: Media + Source / Amp 1 + Amp 2 + Receiver |
| `album_mood_groups` | 무드보드 그룹 캐시 | AI가 분류한 앨범들의 무드 그룹(9가지 대표 무드) 분류 데이터를 캐싱 |
| `album_moods` | 사용자 지정 무드 이름 | 사용자가 앨범 무드 관리를 위해 커스텀 정의한 무드 키-벨류 정보 |
| `artists` | 아티스트 메타데이터 | 아티스트명(`artist_name` UNIQUE), Favorite 여부(`is_favorite` boolean, 기본 `false`), 보조이름(`name_alt`), 프로필 이미지, 위키피디아 요약, GPT 생성 국문 Bio, 외부 공식 SNS 링크 등을 관리. 작곡가도 같은 이름이면 이 프로필을 공유 |
| `headfi` | 오디오 기기 컬렉션 | 브랜드, 모델명, 카테고리(헤드폰/이어폰/무선 헤드폰/무선 이어폰/스피커/DAC/AMP/DAC/AMP/DAP/Source/기타), 보유 상태(`status2`: 보유중 / 방출 / 양도), 상세 스펙, 연결 단자(`connector`: 4.4mm 밸런스 / 3.5mm / 6.35mm / XLR4 / 2.5mm 밸런스 / USB-C), **청음 평가(성능 13개 + 성향 4개)**, AI 청음 분석(`ai_sound_analysis`), FR 그래프 URL 및 FR 해석(`fr_interpretation`), **외부 리뷰 요약(`ai_review_summary`, `ai_review_sources`, `ai_review_fetched_at`)**, 포지션 맵 좌표(`position_x/y/label`), 대표 매칭 콤보(`pairing_combo_id`) 등. 레거시로 남겨두며 사용하지 않는 컬럼: 구 액세서리 컬럼(`cable`, `eartip`, `accessory` 및 각 가격), 구 청음 평점 컬럼 7개(`bass_speed`, `dynamics_slam`, `tone_warmth`, `vocal_position`, `midrange_clarity`, `treble_brightness`, `timbre`), 음색 문자열 컬럼(`temp` 온도, `bright` 밝기) |
| `headfi_combos` | 기기 조합 컬렉션 | 소스(`source_id`)·기기 1(`select1_id`, nullable)·기기 2(`select2_id`), 매체(`source_media`, 필수)·소스 연결(`source_link`)·기기 간 연결(`device_link`), 매칭 포함 여부(`is_matching`), 소프트 삭제(`deleted_at`) 관리 |
| `headfi_accessories` | 액세서리 컬렉션 | 케이블, 이어팁, 무선 액세서리 등 품목 등록/수정/삭제, 상태(`status`: `owned` 보유중 / `released` 방출 / `transferred` 양도), 소비 통계 합산. DAC·AMP·DAC/AMP·DAP·Source·스피커 액세서리는 "기타 케이블" 카테고리로 통합 |
| `headfi_accessory_links` | 기기 ↔ 액세서리 연결 | 기기와 액세서리의 N:M 연결(`headfi_id`, `accessory_id`, UNIQUE 쌍). 기기·액세서리 삭제 시 연결만 CASCADE 삭제 |
| `headfi_sales` | 기기 및 액세서리 판매 관리 | 방출 기기 및 방출 액세서리의 판매 이력(판매일자, 판매금액 등) 통합 관리. 양도는 대상이 아님 |
| `headfi_device_settings` | 리시버-앰프 조합 세팅 | 리시버(헤드폰/이어폰) × DAC/AMP/DAP 조합별 게인(Gain) 설정 및 세팅 메모 관리 |
| `headfi_match_cache` | 기기 조합 매칭 스코어 | 유선 헤드폰/이어폰 × 활성 조합(`combo_id`) 매칭 궁합 점수(`drive`, `synergy`, `genre`) 및 AI 코멘트 캐시 (마스터 콤보 가산점 +20점은 표시 시 계산). 조합 연결 정보 변경 또는 기기 평점·연결 단자 등 매칭 영향 필드 변경 시 해당 캐시 삭제 |
| `monthly_review_comments` | 월별 AI 코멘트 캐시 | mybooks와 공용. 이 앱의 월별 코멘트 기능은 제거돼 읽거나 쓰지 않음 |
| `lyrics` | 가사 및 음원 데이터 | 가사 텍스트, 음원 파일 URL, 커버 이미지, AI 바이브 색상/이모지 등 저장 |

### 3.2. Storage 버킷 명세

*   `lyrics-covers`: 공용 이미지 공개 버킷 (5MB 이하, `png`/`jpg`/`jpeg`/`webp`/`gif`). 가사(Works) 커버 아트, 앨범 커버 업로드(`${user.id}/album-cover/...`, base64 이관 시 `album-cover/migrated/...`), 헤드파이 기기 이미지 업로드(`${user.id}/headfi-device/...`) 저장
*   `lyrics-audio`: 가사 앨범에 등록된 음원 파일 저장소 (`.mp3`, `.wav`, `.flac`)
*   `headfi-fr`: 헤드파이 기기의 주파수 응답(FR) 그래프 이미지 파일 저장소 (`${user.id}/...`, 5MB 이하, `png`/`jpg`/`jpeg`/`webp`/`gif`)

---

## 4. 핵심 기능 명세

### 4.1. 공통 UX & PWA & 메인 대시보드
*   **반응형 메인 대시보드 (`/`)**:
    *   **Stat 바**: 총 앨범 수, 보유 기기 수(`보유중` 기준), 총 청취 건수 집계 노출.
    *   **오늘의 앨범 (`ALBUM-056`)**: 서울 날짜 기준 해시 오프셋으로 매일 한 장을 선정해 표시한다(`플레이리스트`, `Compilation`, `Live`, `베스트/스페셜` 유형과 `Classic` 장르는 후보 수 조회와 offset 조회 모두에서 제외). 카드 타이틀 라인 우측 끝에 랜덤 추천 버튼을 두며 클릭하면 랜덤 앨범 추천 모달이 열린다. 로그인 상태에서는 취향 점수를 함께 표시하고, 추천 리시버는 수동 등록값이 아닌 AI 추천 리시버(`album.ai_recommended_headphone_ids`, 최대 2개)를 표시하며 비어 있으면 로그인 상태에서 `/api/album-headphone-recommend`로 생성·저장한다.
    *   **상단 2열 (보유 기기 / 이번 주)**: 카테고리별 보유 기기 수 그리드와 롤링 7일 **Weekly Hot**(핫 아티스트 1명, 핫 앨범 TOP3, 7일 청취 요약) 노출.
    *   **하단 영역 (최근 청취 앨범 / 최근 등록 앨범 / 최근 구매 기기)**: 최근 청취 앨범 6장을 왼쪽 두 행에 걸쳐 타일(1:1 커버, 제목·아티스트, 마지막 청취일 + 청취 횟수 배지, lg 3열×2행·모바일 2열×3행, 다이어리 바로가기)로 보여 주고, 오른쪽에 최근 등록 앨범 2장(등록일 상대 표기)과 구매일 최신순 기기 2개(구매일 상대 표기)를 둔다. 이달의 리시버 카드는 제거되었고 리시버 사용 순위는 Insights에서 본다.
*   **랜덤 앨범 추천 (`ALBUM-037`)**: 상단 랜덤 추천 버튼은 모달만 열고 자동 추첨하지 않는다. 기간(발매 연도), 장르1(DB 실제 값 및 개수 표기), 앨범 타입 칩(`전체` / `정규` / `EP` / `정규+EP`), `All Time` 토글(`전체` / `All Time`, 켜면 기간 무시)을 선택한 뒤 추천 버튼으로 조건에 맞는 앨범 한 장을 빠칭코 방식 커버 애니메이션 후 확정하고 다시 추첨할 수 있다. 조건에 맞는 앨범이 없으면 버튼을 비활성화한다. 기분 추천 진입점은 제거되었다(`/api/mood-recommend`와 관련 코드는 유지).
*   **GNB 인터랙션 & 테마 토글**: 상단 메뉴는 `Pop & Rock`(`/albums`), `Classic`(`/classic/albums`), `Lyrics`, `Constellation`, `Head-fi`, `Works`, `Insights`로 구성. 라이트/다크/자동(System) 모드 지원, 다크 전용 팔레트 2종(와인·로즈 / 인디고·앰버)을 `PaletteToggle`로 `매일 교대`(서울 날짜 기준 하루씩, 기본) / 와인 고정 / 인디고 고정 중 선택(라이트는 항상 와인·로즈, 설정은 브라우저 localStorage), 부드러운 상단 스크롤 `BackToTop`, GNB 새로고침 버튼 비동기 스핀 애니메이션(`animate-spin`, `aria-busy`).
*   **인라인 확인 모달 전면 표준화**: 브라우저 기본 `window.confirm` 대화상자로 인한 모달 중첩 오류를 방지하기 위해, 전 도메인(앨범, 헤드파이 기기/액세서리/판매/세팅, 청취 이력, 가사, 포지션맵 등)에서 **커스텀 인라인 확인 UI**로 전면 전환.
*   **PWA(Progressive Web App)**: 모바일/데스크탑 웹 홈 화면 추가 기능(Headphones 아이콘, Manifest 지원).

### 4.2. 앨범 라이브러리 & 다이어리 (Pop & Rock / Classic)
`album` 테이블을 공유하며 `catalogScope` (`'popular' | 'classic'`)로 **Pop & Rock**(`/albums`, `/artists`)과 **Classic**(`/classic/albums`, `/classic/artists`) 메뉴를 분리한다. 상단 `CatalogTabBar`로 Pop & Rock은 `앨범` / `아티스트`, Classic은 `앨범` / `연주자/지휘자` / `원작곡가` 탭을 전환하며, 카탈로그 탭 이동 캐시(`src/lib/catalogLibraryCache.ts`)로 동일 세션의 목록·아티스트 메타 데이터를 메모리에 캐싱하고 백그라운드로 재검증한다(60초 TTL 적용, 등록·수정·삭제 무효화 시 즉시 재조회).

*   **Pop & Rock (`/albums`)**:
    *   **목록 및 복합 필터**: 장르(`Classic` 제외, 장르1에 `Playlist` 포함), 국가, 연도(`기간 전체` 포함), 태그 버튼(`전체` / `All Time` — `All Time`은 연도를 무시), 취향 점수 구간(`~79` / `80~89` / `90~100`, 로그인 상태의 Pop & Rock 목록 한정, `ALBUM-058`), 텍스트 검색(작곡가 이름 포함), 정렬(최신 등록순 / 발매일 최신순 / 발매일 과거순) 지원.
    *   **뷰 모드**: 목록 뷰 / 무드보드 뷰 / 장르보드 뷰 전환 지원.
    *   **상단 헤더**: 다이어리(`/albums/diary`), 랜덤 추천, `+` 버튼(즉시 등록 폼 오픈). 취향 분석 버튼은 헤더에서 제거되었다(`?panel=taste` URL 진입 및 `/api/analyze-music-taste` 코드는 유지).
*   **Classic (`/classic/albums`)**:
    *   **목록 및 Classic 전용 필터**: 목록 뷰 전용(무드보드·장르보드 없음), 기본 연도 필터는 `기간 전체`. 대표 악기(`Piano`, `Violin`, `Cello`, `Orchestra`, `Vocal`, `Other`), 형식(`Orchestral`, `Concerto`, `Chamber`, `Solo/Sonata`, `Opera/Choral`, `Stage`, `Compilation`), 국가, 정렬 필터 제공.
    *   **카드 태그**: 대표 악기와 형식 칩을 표시하며 클릭 시 해당 필터를 토글한다.
    *   **작곡가 정보 (`composers` 최대 6명)**: `ComposerComboSelect`로 기존 작곡가를 선택하거나 직접 입력한다. 목록에서 선택하면 국적·시대·작곡가 위키피디아 URL을 자동 채움(비어 있는 필드는 기존 입력 유지). 첫 번째 유효 작곡가가 대표 작곡가 레거시 컬럼(`composer`, `composer_country`, `composer_era`, `composer_wiki_url`)과 함께 저장된다.
    *   **아티스트 구분**: Classic 모드는 `연주자`, `지휘자`, `기타`만 선택 가능(Pop 모드는 `솔로`, `아이돌`, `밴드`, `걸스 밴드`, `그룹`, `연주자`, `음악감독`, `기타`).
*   **물리 매체 아이콘**: `Albums` / `Classic` 목록 카드 커버 우측 상단에 `CD`, `LP`, `카세트` 보유 아이콘(`PhysicalOwnedCoverIcons`)을 표시한다.
*   **앨범 등록/수정 폼 (`AlbumForm`)**:
    *   `+` 버튼 클릭 시 검색 단계 없이 폼이 바로 열린다(MusicBrainz 검색 제거).
    *   폼 모드(`pop` / `classic`)가 메뉴별로 분리되며 장르 전환은 불가하다(Classic 모드는 장르 `Classic` 고정, Pop 모드는 `Classic` 선택 불가).
    *   **장르1 `Playlist` 및 장르2 자동 선택**: 장르1에 `Playlist`가 포함되며(`K-Pop`·`Crossover`·`기타`의 하위 장르에서 `Playlist` 제거), Pop 모드에서 선택한 장르1의 장르2 옵션이 1개뿐이면(예: `Playlist` → `Playlist`, `기타` → `Acoustic`) 장르2가 자동으로 채워지고 선택 칸이 비활성(읽기 전용)된다.
    *   **커버 이미지 Storage 업로드 및 base64 차단**: 파일 선택으로 커버를 올리면 공용 핸들러(`albumCoverUpload.ts`)가 서버 액션(`uploadAlbumCoverImage`)으로 `lyrics-covers` 버킷(`${user.id}/album-cover/...`, 5MB 이하 `png`/`jpg`/`jpeg`/`webp`/`gif`)에 업로드하고 공개 URL만 폼에 채운다. 저장 시(`saveAlbumToDB`, `updateAlbumInDB`) `cover_image_url`이 `data:`로 시작하면 저장을 차단한다.
    *   **Apple Music 가져오기 (`/api/apple-music-import`)**: 새 등록 시 폼 최상단에 애플뮤직 주소 입력 칸(자동 포커스)과 `앨범 정보 가져오기` 버튼이 배치되어 앨범명·발매일·커버·트랙리스트·Apple Music URL(Pop 모드는 아티스트·앨범 타입·기존 라이브러리 기반 아티스트 구분/국적 기본값 포함)을 자동으로 채운다. 수정 폼에서는 기존 위치에서 `커버·발매일 가져오기`로 커버·발매일·Apple Music URL만 갱신한다. 국가가 `'일본'`인 앨범은 자동 감지가 아니라 `country` 값 기준으로 일본 스토어(`jp`)에서 앨범명·트랙을 불러오며(일본 스토어에 없으면 한국 결과로 대체), `apple_music_url` 저장값은 `kr` 주소를 유지한다.
    *   **트랙리스트 탭 (`ALBUM-052`)**: 등록/수정 폼의 `트랙리스트` 탭(트랙이 있으면 `트랙리스트 (N)`)에서 한국/일본 스토어를 선택해 Apple Music 트랙을 불러오고, 곡명 수정·트랙 추가/삭제·위아래 순서 이동을 지원한다. 이미 트랙이 있으면 인라인 덮어쓰기 확인 후에만 교체하며, iTunes Lookup 곡 수가 앨범 트랙 수보다 부족하거나 0곡이면 Apple Music 웹 페이지에서 보충한다.
    *   폼 순서: (신규 시 최상단 애플뮤직 주소) → 앨범명(전체 폭) → 아티스트·아티스트 구분·국가·앨범 타입·연도·발매일·커버·물리 매체 → (수정 시 애플뮤직 주소) + 유튜브 뮤직 재생목록 → 타이틀곡 URL(Pop은 유튜브 / Classic은 Stage+ URL) + Wikipedia URL → 장르1 + 장르2(Classic은 형식 필수 + 대표 악기) → (Classic 전용) 작곡가 목록(최대 6명) → 앨범 소개·추천 리시버. 모바일에서는 세로로 쌓는다.
*   **3탭 앨범 상세 모달**:
    *   **상단 버튼**: Pop은 `TV`(타이틀곡 유튜브 영상 임베드 토글), Classic은 `title_song_url`을 외부 링크 버튼(`Stage+` / `YouTube` / `링크`)으로 새 탭 오픈. 이어서 `애플뮤직에서 열기` → `▶`(유튜브 뮤직 앨범 전체 재생) → `보관함 재생`. 각 버튼은 해당 데이터가 있을 때만 표시된다(보관함 재생은 앨범명이 비어 있지 않으면 항상 표시).
    *   **앨범 정보**: 로그인 상태에서는 정보 탭 상단에 **취향 점수 (`ALBUM-054`)**를 표시한다(메인 오늘의 앨범 카드에도 동일 점수 표시). 기본 `60`점 + 규칙 점수(최대 `40`점, 반올림 없음) = 만점 `100`점이며, 규칙 점수는 `All Time`(`+20`), 청취 횟수(`3~9회` `+1` / `10~24회` `+3` / `25~49회` `+5` / `50회 이상` `+7`, `EP`·`Single`은 곡 수가 적어 기준을 1.5배로 올려 `5회`·`15회`·`38회`·`75회`), 재방문 개월 수(`2~3개월` `+1` / `4개월 이상` `+2`), 실물 소장(`1종` `+1` / `2종 이상` `+3`), 아티스트 호감(같은 아티스트의 본인·제외 유형 제외 `All Time` 앨범 `1장` `+1` / `2~3장` `+2` / `4장 이상` `+3`), `Favorite` 아티스트(`+5`)로 구성된다. 진행 바 폭은 점수(`0~100`)를 그대로 쓰며, 앨범 타입이 `Album`(정규)·`EP`·`Single`이 아닌 앨범(OST·리메이크·리믹스·타입 미입력 포함)과 `Classic` 앨범, 비로그인 상태에서는 표시하지 않는다. Pop & Rock 상단은 1줄에 **무드 배지(장르2·태그 필과 동일 높이) + 장르2 필 + `#태그` 필**, 2줄에 **`앨범 타입 | 발매일`** 순으로 배치한다(Classic은 무드·장르2·태그 줄 미표시, `앨범 타입 | 발매일` 아래 작곡가 영역 배치). Classic 앨범은 작곡가가 **1명일 때도 포함해** 제목 헤더 없는 테두리 카드 안 3열 원형 프로필 그리드(`artists` 테이블 이미지 연동)로 표시한다(작곡가 없이 레거시 `composer_era`만 있으면 `시대:` 줄로 폴백). 그 아래 Wikipedia 요약, AI 생성 소개문, 무드보드 바로가기 연동, 접힌 `트랙리스트 (N)` 섹션(펼치면 목록 표시, 여러 디스크는 Disc별 묶음, 트랙이 없으면 미표시하며 Apple Music 주소가 있는 로그인 사용자는 빈 트랙 불러오기 가능)을 표시한다. 아티스트명·작곡가명을 클릭하면 해당 스코프의 아티스트/작곡가 뷰로 이동한다.
    *   **추천 리시버**: 수동 추천 기기 및 AI 추천 리시버(헤드폰+이어폰 확장, 추천 사유 및 새로고침 지원) 노출.
    *   **청취 이력**: 청취 일자, 소감, 날씨/온도, 감상 환경(**조합 선택 + Media + Source / Amp 1 + Amp 2 + Receiver**) 기록 및 누적 타임라인. 앨범 상세와 다이어리 폼은 공용 훅(`useListenHistoryGearForm`)으로 동일한 기기·조합 규칙을 공유한다.
        *   **조합 선택 및 `combo_id` 기록 (`GEAR-052`, `GEAR-053`)**: 보유 기기로 구성된 활성 조합을 `모델명 → 모델명 + 모델명` 형식(동일 라벨 중복 시에만 연결 정보 축약 표기)의 **가나다순** 목록에서 선택하면 Source / Amp 1 / Amp 2(스피커 조합은 Receiver까지) 칸이 한 번에 채워지고 `combo_id`가 함께 저장된다. 소스 슬롯 없이 DAP(또는 Source)가 기기 1인 단독 조합은 Amp 1이 아니라 **Source 칸**에 채워지고, 소스 단독 조합은 Source 칸만 채워진다. 기기(Source / Amp 1 / Amp 2, 스피커 조합일 때는 Receiver 포함)를 직접 변경하면 `combo_id` 선택이 자동 해제된다.
        *   **조합 선택 시 매체 자동 선택 (`GEAR-053`)**: 조합을 고르면 조합 매체에 따라 감상 매체가 자동으로 맞춰진다(`스트리밍` → `Apple Music`, `로컬 파일` → `FLAC/MP3`(저장값 `FLAC`), `CD` → `CD`, `LP` → `LP`, `Cassette` → `Cassette`). 조합 매체가 없거나 매핑이 없으면 매체를 건드리지 않는다. 매체를 직접 바꿔도 조합 선택은 유지되며, 기존 기록 수정 열기 시에는 저장된 매체를 그대로 표시한다.
        *   **Media**: `Apple Music`, `Spotify`, `YouTube Music`, `Stage+`, `CD`, `LP`, `Cassette`, `FLAC/MP3`, `기타` (필수). 저장값은 `FLAC` 그대로이고 화면 표시명만 `FLAC/MP3`.
        *   **Source**: `Source`·`DAP` 카테고리 기기에서 선택 (필수).
        *   **Amp 1 / Amp 2**: `DAC`·`AMP`·`DAC/AMP`·`기타` 카테고리 기기에서 선택 (선택).
        *   **Receiver**: `헤드폰`·`이어폰`·`무선 헤드폰`·`무선 이어폰`·`스피커` 중 선택 (필수).
        *   기기 선택 옵션과 이력 카드에는 **브랜드 없이 모델명만** 표시. 슬롯별 카테고리 규칙은 `src/lib/listenHistoryGear.ts`에서 공용 관리.
        *   이력 카드: 날짜·시간·날씨 / 소감 / 미디어·리시버 배지 / Source / Amp 1 / Amp 2 순으로 배치하며, 카드 안에서 인라인 수정 가능.
*   **무드보드 & 장르보드 & 수동 무드 재분류 (`ALBUM-033`)**: Pop & Rock에서 9가지 무드 분류 및 대표 `genre1` 기준 스택 카드 뷰 제공. AI 자동 분류 외에 사용자가 직접 앨범 무드를 드롭다운으로 변경 가능 (`/api/album-mood-set`, `mood_manually_set` 플래그로 자동분류 덮어쓰기 방지).
*   **무드 자동 분류 시점**: 신규 등록 직후 서버 백그라운드(`after()`)에서 소개 생성에 성공하면 이어서 무드를 분류한다. 그 외에는 앨범 메뉴의 소개 새로고침(소개 생성 후 `/api/album-mood-assign`)에서만 분류한다. 수정 저장과 다른 화면(아티스트, 인사이트, 다이어리 등)의 소개 새로고침은 무드를 분류하지 않으며, 수정 저장은 기존 무드를 그대로 유지한다. 분류 실패는 화면에 표시되지 않고 서버 로그(`[album-enrichment]`, `mood_name_mismatch` 등)로만 남는다.
*   **음감 다이어리 (`/albums/diary`, `ALBUM-032`)**: 날짜별로 그룹핑된 청취 일지 타임라인 제공. **리스트 뷰**와 **캘린더 카드 뷰** 토글 지원, 청취 이력 인라인 수정 및 삭제 지원. 기기 표기는 브랜드 없이 모델명만 노출.
*   **공용 리시버 콤보박스 (`ALBUM-027`)**: 검색, 최근 사용 기기, 전체보기 지원 콤보박스 UI 적용.

### 4.3. 앨범 전체 재생 & 외부 앱 연결 (`ALBUM-043`, `ALBUM-044`, `ALBUM-045`, `ALBUM-053`)
추천받은 앨범을 다른 앱에서 다시 찾지 않고 바로 듣기 위한 기능입니다.

*   **유튜브 뮤직 앨범 전체 재생 (전역 플레이어)**:
    *   앨범 폼에 유튜브 뮤직 재생목록 주소(또는 ID)를 넣으면 ID만 저장한다. 유튜브 뮤직 앨범(`OLAK5uy_…`)과 직접 만든 공개·일부 공개 재생목록(`PL…`) 모두 재생된다.
    *   상세 모달의 ▶로 재생을 시작하면 화면 하단에 **띠 플레이어**가 나타나고, 페이지를 이동해도 재생이 이어진다. 띠에는 플레이어, 앨범명·아티스트, 현재 곡 제목과 `n / 전체`, 재생/일시정지, 이전/다음, 진행 바(클릭·드래그 이동), 유튜브 뮤직에서 열기, 확장, 닫기가 있다.
    *   **확장 모달**: 좌측 섬네일 크기 플레이어(200px) + 우측 앨범 정보·컨트롤·진행 바, 아래에 트랙 목록(현재 곡 강조, 클릭 재생, 재생 중 곡 클릭 시 일시정지/재개). 띠 ↔ 확장 전환 시 재생이 끊기지 않는다.
    *   **트랙 목록**: 처음 확장할 때 곡 제목을 한 번 조회해 `album.youtube_tracks`에 저장하고 이후 바로 표시한다(로그인 사용자만 저장). 한국 앨범은 한글 원제로 표시되도록 유튜브 뮤직 카탈로그를 추가 조회하며, 실패하면 기본 제목을 쓴다.
    *   Works 플레이어와 동시에 재생되지 않는다(한쪽이 켜지면 다른 쪽이 닫힘). 임베드가 막힌 곡은 건너뛰고 "재생 불가"로 표시한다. 광고는 확인되지 않았다.
    *   **제약**: 아이폰은 첫 재생 시 띠의 재생 버튼을 한 번 더 눌러야 할 수 있고, 화면을 끄면 재생이 멈춘다. 백그라운드 재생은 **유튜브 뮤직에서 열기**로 앱(프리미엄)에서 듣는다. 이 버튼은 플레이어에만 있다.
*   **애플뮤직에서 열기**:
    *   상세 모달을 열 때 애플뮤직 주소가 비어 있으면 애플 공개 검색 API로 자동으로 찾아 저장한다(로그인 사용자만 저장). 앨범명 뒤의 ` - EP` / ` - Single` 등은 무시하고 비교한다.
    *   주소가 있는 앨범만 애플 로고 버튼이 보이며, 누르면 애플뮤직 앱/웹에서 해당 앨범이 열린다.
    *   한국 앨범은 영문 표기로 등록된 경우가 많아 못 찾을 수 있다. 이럴 때는 폼에 주소를 직접 넣으며, 직접 넣은 주소는 자동 찾기가 덮어쓰지 않는다.
    *   애플뮤직 임베드 재생(로그인해도 30초 미리듣기만 재생)과 스포티파이 연결은 제외했다.
*   **보관함 재생 (Apple 단축어, `ALBUM-053`)**:
    *   상세 모달 상단 버튼 줄 끝의 `보관함 재생`을 누르면 `shortcuts://run-shortcut?name=PlayAlbum&input=text&text={encodeURIComponent(앨범명)}`을 열어 Apple 단축어 `PlayAlbum`(상수는 `AlbumInfoSection.tsx`의 `APPLE_MUSIC_LIBRARY_PLAY_SHORTCUT_NAME`)을 실행하고, CD 리핑 업로드본을 포함한 내 Apple Music 보관함의 해당 앨범을 재생한다. Pop & Rock·Classic 공통이다.
    *   단축어 구성(기기마다 직접 생성 필요): `음악 찾기`(앨범 **포함** `[단축어 입력]`) → `음악 재생`. "일치"로 두면 `"공중무용 - EP"`처럼 접미사가 붙은 경우 찾지 못한다. 결과가 없으면 알림을 띄우고 중단하는 단계를 권장한다.
    *   주의: 보관함 앨범명이 myaudio 앨범명을 포함해야 찾는다. Mac·iPhone 브라우저(배포본)에서 동작을 확인했으며, Tauri dev 런처 웹뷰에서는 동작하지 않는다.

### 4.4. RecordShelf (실물 음반 라이브러리, `/insights?tab=recordshelf`)
*   **CD / LP / 카세트 테이프(Cassette Tape) 실물 음반 컬렉션 단독 관리**: 앨범 폼에서 `CD 보유`, `LP 보유`, `Cassette 보유`(`owns_cassette`)로 체크된 실물 음반들만 별도로 모아보는 Insights 하위 탭. 옛 주소 `/recordshelf`는 쿼리를 유지한 채 이 탭으로 넘어간다.
*   **다양한 뷰 & 필터**: 리스트뷰(카드 제목 아래 `PhysicalOwnedBadges` 텍스트 배지로 매체 구분) 및 장르보드 뷰 전환, 매체 필터(전체/CD/LP/카세트), 장르 필터 및 정렬 지원.
*   **상세 모달 연동**: 항목 클릭 시 앨범 상세 모달이 오픈되어 수정·삭제가 즉시 수행되며 배경 스크롤을 자동 잠금 처리.

### 4.5. 아티스트 라이브러리 (Pop & Rock `/artists` · Classic `/classic/artists`)
*   **애플 뮤직 스타일 2단 레이아웃**: 좌측 아티스트 필터링/검색 목록, 우측 상세 아티스트 프로필 정보 구성. 상단 `CatalogTabBar`와 카탈로그 탭 캐시를 공유.
*   **스코프 분리 & 작곡가 뷰 (`ALBUM-040`)**: Pop & Rock(`/artists`)은 아티스트 뷰만 제공하고, Classic(`/classic/artists`)은 `연주자/지휘자`와 `원작곡가`(`?role=composer`) 탭을 제공한다. `/artists?role=composer`로 접근하면 `/classic/artists?role=composer`로 리다이렉트된다. 작곡가 뷰는 `album.composer`·`album.composers` 기준으로 묶어 목록·상세·필터(검색 / 국적 / 시대 / 형식 태그)를 제공하고, 상세에서 앨범 추가 시 작곡가를 프리필한다. 작곡가 프로필은 같은 이름의 `artists` 행을 공유하고, 바이오는 작곡가 기준으로 생성하며, 위키피디아는 작곡가 위키 URL만 사용한다.
*   **URL 기반 선택**: 선택 대상은 `artist={이름}`(Classic 작곡가는 `role=composer&artist={이름}`) URL로만 결정된다. 앨범 상세 모달의 아티스트명·작곡가명, Insights 아티스트 모달의 아티스트명을 클릭하면 해당 뷰로 바로 이동하고, 새로고침·뒤로가기에도 보던 화면이 유지된다.
*   **Favorite 토글 (`ALBUM-057`)**: 로그인 상태에서 아티스트 상세 이름 앞 하트 토글(`ArtistFavoriteToggle.tsx`)로 `artists.is_favorite`를 저장(`setArtistFavorite.ts`)한다(작곡가 뷰 제외). Favorite 아티스트의 앨범(`album.artist` 정확 일치)은 취향 점수 계산 시 +5점을 받는다. 아티스트 목록 사이드바 상단 `N명` 라인 우측 끝의 하트 버튼(`ALBUM-059`)을 켜면 Favorite 아티스트만 목록에 나온다(작곡가 뷰 제외, 상태는 저장하지 않음).
*   **이름2 (`name_alt`) 지원 & 정규화**: 한국어/원어 보조이름 등록 및 NFKC 정규화 비교를 통한 중복 검사, 이름 변경 시 앨범의 `artist`와 `composer`를 함께 일괄 갱신하고 기존 아티스트 병합 처리.
*   **OpenAI Web Search 바이오**: 위키피디아와 연동 후 OpenAI Responses API + web_search 기반으로 정갈한 한국어 존대어(~습니다체) 아티스트 바이오를 자동 생성.
*   **외부 브랜드 링크 & 빠칭코 모달**: 5대 플랫폼(Apple Music, Spotify, YouTube, X, Instagram) 브랜드 SVG 인라인 수정(Apple Music은 앨범 모달과 같은 공용 로고), 아티스트 빠칭코 무작위 추천 모달(`ALBUM-021`), 유사 아티스트 가중치 스코어링 지원.

### 4.6. 가사 번역 노트 (Lyrics, `/lyrics`)
*   **AI 트랙 제목 및 가사 번역 (`LYRICSTRANSLATE-001`)**: 가사 등록 시 AI 원클릭 번역을 통해 트랙 제목과 가사 본문을 일괄 번역.
*   **3단 가사 뷰 & 유튜브 연동**: 상단 원문 제목 + 번역 제목 병기, 유튜브 영상 임베드 플레이어, 하단 원문-발음-번역 순차 가사 렌더링.
*   **Lyrics 앨범 안전 제거 (`LYRICS-005`)**: 원본 앨범(`album`) 데이터는 안전하게 보존하면서 가사/트랙리스트 데이터만 깔끔하게 분리·제거.
*   **트랙리스트 인라인 편집 (`LYRICS-006`)**: 트랙명, 순서 번호 수정 및 draft 로컬 반영 후 일괄 저장, 삭제된 트랙의 가사만 선택적 정리.
*   **앨범 트랙리스트에서 불러오기 (`LYRICS-007`)**: `album.tracks`에 저장된 트랙을 불러와 번호 순서대로(여러 디스크는 Disc 순서대로 1번부터 이어서) Lyrics 트랙을 채우거나, 편집 모드에서 같은 번호의 트랙명만 초안에 맞추고 없는 곡은 추가(기존 트랙의 가사·번역 유지).
*   **앨범 상세 트랙리스트 가사 바로가기 (`LYRICS-008`)**: 앨범 상세 모달 트랙리스트에서 곡명이 일치하는 가사 등록 곡 옆에 가사 아이콘을 표시하고, 클릭 시 `/lyrics/{albumId}/{trackId}`로 바로 이동.

### 4.7. 헤드파이 라이브러리 & 조합/세팅/판매 (Head-fi)
*   **기기 등록/수정 모달**: 상단에 브랜드, 모델명, 이미지, 카테고리 선택을 두고, 하단은 탭(**기본 정보 / 분석 / 액세서리**)으로 구성. 분석 탭은 헤드폰·이어폰 계열에서만 노출. 데스크톱은 좌우 2패널(약 3:7, 좌측 기본 정보·우측 탭 영역)이고 모바일은 단일 컬럼. 하단 저장 버튼 고정, 모달 오픈 중 배경 스크롤 잠금, 저장 후 스크롤 위치 유지. 카테고리별 유동 스펙 분기(이어폰 단자, 앰프 Vrms Single/BAL, 구동방식/Chipset/Rk 등)는 기존과 동일.
*   **헤드폰·이어폰 연결 단자 (`GEAR-051`, `connector`)**: 유선 헤드폰·이어폰 폼과 상세 스펙에 연결 단자(`4.4mm 밸런스`, `3.5mm`, `6.35mm`, `XLR4`, `2.5mm 밸런스`, `USB-C`)를 지정·표시한다(타 카테고리 저장 시 `null`). 연결 단자 변경 시 해당 기기의 매칭 캐시만 무효화하며, `USB-C` 단자 기기(폰 직결 등)는 매칭맵 행과 매칭 채점 대상에서 제외한다.
*   **보유 상태 (`status2`)**: 보유중 / 방출 / 양도. 유선 헤드폰/이어폰 폼과 상세 모달에서 음색 문자열(`temp` 온도 / `bright` 밝기)의 입력·표시는 제거했고(DB 컬럼과 기존 값은 레거시로 보존), AI·매칭·추천은 성향(`trait_warmth`, `trait_brightness`)을 대신 사용한다. 상세 모달의 구매 정보 줄에는 방출 기기에 `방출(판매가)`(판매 이력이 없으면 `방출`만), 양도 기기에 `양도`를 표시한다. 판매가는 목록 페이지에서 한 번 일괄 조회한 캐시로 전달한다. 양도·방출 기기는 보유중이 아니므로 청취 이력 선택, 매칭, 기분 추천 후보에서 빠진다.
*   **청음 평가 입력 (`GEAR-044`)**: 유선 헤드폰/이어폰의 분석 탭에서 **성능 13개(1~10 정수)**와 **성향 4개(5단계 라디오, -2~+2)**를 입력. 모든 입력은 선택이며 성능 영역에 "n/13 입력" 진행이 표시됨. 성향은 선택을 다시 눌러 해제할 수 있고 미입력(NULL)과 중립(0)은 구분 저장. 점수 기준 안내: 5=같은 가격대 평균, 7=가격대 대비 우수, 9=보유 기기 중 최상위급, 10=들어본 것 중 최고. 구 평점 7개는 폼에서 제거되며 DB 값은 보존.
*   **조합 관리 페이지 (`/headfi/combos`, `headfi_combos`, `GEAR-031`, `GEAR-053`)**:
    *   헤드파이 상단 헤더의 기존 '기기 매칭' 모달을 제거하고 별도 페이지 `/headfi/combos`('조합' 메뉴)로 분리했다. 소프트 삭제(`deleted_at`)를 지원한다.
    *   **추가 폼 (데스크톱 2줄 3열 / 모바일 세로 스택)**: 1줄 `소스(선택) | 매체(필수) | 소스 → 기기1 연결(선택)`, 2줄 `기기 1(소스 없으면 필수) | 기기1 → 기기2 연결(선택) | 기기 2(선택)`. 소스(`Source`·`DAP`), 기기 1(`DAC`·`DAC/AMP`·`AMP`·`DAP`·`Source`·`스피커`·`기타`), 기기 2(`DAC`·`DAC/AMP`·`AMP`·`DAP`·`스피커`·`기타`, 기기 1 선택 시에만 가능) 중 소스 또는 기기 1을 최소 하나 선택해야 하며 **소스 단독 조합**도 저장 가능하다(같은 기기 중복 선택 불가).
    *   **매체·연결 정보**:
        *   **매체 (`source_media`, 필수)**: 소스 유무와 무관하게 항상 활성·필수(`스트리밍`, `로컬 파일`, `CD`, `LP`, `Cassette` — `SACD` 제거; 기존 매체 미입력 조합은 수정 저장 시 입력 요구).
        *   **소스 연결 (`source_link`, 소스 선택 시)**: `USB`, `광(옵티컬)`, `동축`, `아날로그 라인아웃`, `포노 아웃`, `블루투스`, `AirPlay`.
        *   **기기 간 연결 (`device_link`, 기기 2 선택 시)**: `RCA`, `XLR`, `4.4mm to 4.4mm`, `블루투스`, `스피커 케이블`.
        *   목록에서 연결 수정 시 `연결 저장`·`취소`와 매칭 점수 초기화 안내를 표시하며, 변경 저장 시 해당 조합의 `headfi_match_cache`를 초기화한다.
    *   **매칭 대상 선택 (`is_matching`) 및 제외**: 조합별로 매칭맵 포함 여부를 체크할 수 있다. **소스 단독 조합**(기기 1 없음)과 **스피커 조합**(기기 1 또는 기기 2가 `스피커`)은 헤드폰 매칭 대상이 아니므로 매칭 체크가 비활성화(사유 표시)되고 매칭맵·일괄 채점·API 채점에서 제외된다.
*   **대표 매칭 콤보 지정 (`pairing_combo_id`, `GEAR-036`)**: 헤드폰/이어폰 등록 시 대표 매칭 조합을 지정하고(소스 단독 조합은 선택 목록에서 제외), 매칭맵에서 일치 시 마스터 궁합 가산점(+20점) 계산/표시 (`GEAR-038`).
*   **액세서리 관리 (`GEAR-039`, `GEAR-041~043`)**: 케이블, 이어팁, 무선 액세서리 등 품목 행 단위 등록/수정/삭제, 상태(`owned` 보유중 / `released` 방출 / `transferred` 양도) 저장과 필터링, 연결 기기 유무(전체 / 연결됨 / 미연결) 필터, 지출 합산. 카테고리를 바꿔 저장해도 목록에서 사라지지 않고, 저장 후에도 현재 카테고리·상태·연결 필터를 유지. 모달이 열려 있는 동안 배경 스크롤을 잠근다. 기타 케이블 카테고리는 DAC·AMP·DAC/AMP·DAP·Source·스피커 액세서리를 통합한 것.
*   **기기 ↔ 액세서리 연결 (`headfi_accessory_links`)**: 기기 모달의 액세서리 탭에서 독립 액세서리를 연결(N:M). 선택 목록은 `제품명 | 가격`, 다른 기기에 이미 연결된 경우 해당 기기(모델명만)와 방출·양도 여부를 함께 표시(방출·양도 액세서리도 선택 가능). 기기 가격 합산에는 액세서리 가격을 섞지 않으며, 구 액세서리 컬럼은 읽지 않음. 연결 데이터는 목록 페이지에서 한 번 선조회한 캐시를 상세·폼에 전달하여 모달을 열 때 재조회하지 않고, 저장 직후에는 캐시를 먼저 갱신한 뒤 상세를 연다. 로딩 중에는 스피너를 표시한다.
*   **판매 관리 시스템 (`GEAR-040`, `headfi_sales`)**: 방출 기기와 방출 액세서리의 판매 이력(판매일, 판매가 등) 통합 관리 및 카테고리 필터 지원. 양도(기기 `status2 = '양도'`, 액세서리 `transferred`)는 판매관리 대상과 선택지에서 제외한다. 모달이 열려 있는 동안 배경 스크롤을 잠근다.
*   **4탭 헤드파이 상세 모달**: 기본 정보 / 청음 평가 / 추천 앨범 / 세팅.
    *   **기본 정보**: 상세 스펙(유선 헤드폰/이어폰 연결 단자 포함), 블러 배경 헤더, 구매 정보 줄(신품/중고 / 가격 / 보유 상태, 방출은 판매가 포함).
    *   **청음 평가 (세그먼트: 청음 평가 / FR 그래프 / 외부 리뷰 / AI 분석, `GEAR-045`, `GEAR-047`)**:
        *   **청음 평가**: 성능 13축 레이더(13개를 모두 입력해야 표시, 미입력 시 "성능 n/13 입력 시 레이더가 표시됩니다" 안내, 7점 우수선), 그룹별 평균(저역/중역/고역/기술·공간/종합, 입력된 항목만 평균 + "n개 평가", 총점 없음), 성향 4줄(점 표시, 미입력은 "—", 0과 구분) 및 태그 요약.
        *   **FR 그래프**: 이미지 Upload/URL 입력 프록시 우회 및 이미지 비전 스캔을 통한 대역별 밸런스 리포트(`fr_interpretation`).
        *   **외부 리뷰**: Gemini 검색으로 기기 외부 리뷰를 요약해 저장(`ai_review_summary`, 출처 `ai_review_sources`, 수집 시각). 요약이 있으면 재검색하지 않고, 갱신은 "리뷰 갱신" 버튼으로만 수행. 모델명이 정확히 일치하는 리뷰만 사용하며 요약 길이 상한 적용. 출처는 저장만 하고 화면에는 표시하지 않음.
        *   **AI 분석**: Anthropic Claude가 기기 스펙(확정 사실) + 성능/성향 평가 + FR 해석(있을 때) + 외부 리뷰 요약(있을 때)을 종합해 음색·밸런스·잘 맞는 음악을 서술. 리뷰·FR이 없으면 해당 블록을 생략하고 점수 기준으로만 서술. 외부 리뷰와 청음 평가가 다르면 차이로 명시하고, 스펙과 충돌하면 스펙을 우선. 리뷰 요약이 비어 있으면 분석 전에 리뷰 수집을 먼저 실행(별도 두 요청).
    *   **추천 앨범**: Anthropic Claude / AI 추천 앨범 3선(추천 사유 포함) 및 수동 매칭 앨범 노출.
*   **헤드파이 목록 카드**: 매칭 정보는 카드에 표시하지 않음.
*   **리시버 게인 세팅 탭 (`GEAR-028`)**: 헤드폰/이어폰 × DAC/AMP/DAP 조합별 게인(Gain) 설정/메모 CRUD.

### 4.8. 매칭 및 포지션 맵 (Match & Position Map)
*   **앨범 매칭 추천 (`/headfi/match`)**: 보유 DAC/AMP/DAP × 유선 헤드폰/이어폰 선택 시 궁합 앨범 5개 제안.
*   **기기 궁합 매칭 맵 (Matrix, `/headfi/map?tab=match`)**: 포지션맵 페이지의 `매칭맵` 탭에서 유선 헤드폰/이어폰(행) × 매칭 체크된 활성 조합(열) 2차원 궁합 점수(300점 만점) 및 캐시/실시간 분석 표도식화, 마스터 콤보 가산점(+20점) breakdown 표시, 셀 상세 모달 인라인 재분석과 행 단위 채점을 제공한다(기존 '기기 매칭' 모달은 제거).
    *   **매칭 제외 대상**: **소스 단독 조합**과 **스피커 조합**은 열·일괄 채점·API 채점에서 제외되고, **`USB-C` 연결 단자** 유선 헤드폰/이어폰은 행과 채점 대상에서 제외된다. 보유중 기기만 후보가 된다.
    *   **매칭 채점 반영 항목 (`headfiMatchScore.ts`, `openaiHeadfi.ts`)**:
        *   후보 헤드폰의 청음 평가(저/중/고 밴드 요약, 성향 4개, Musicality, 미입력 값은 `-`)와 **연결 단자(`connector`)**를 전달한다. DAC/AMP/DAP의 Vrms가 밸런스 출력 기준임을 명시해 싱글엔드(`3.5mm`·`6.35mm`) 연결 시 실제 출력이 밸런스 대비 절반 이하임을 `drive` 평가에 반영한다.
        *   **소스 기기 반영**: 소스가 포함된 조합은 소스 스펙·청음 평가·AI 분석과 신호 경로 규칙을 함께 전달하며, 기기 1·2가 소스의 특성을 잘 살리는지 `synergy`와 총평(`comment`)에 반영한다(소스는 재생·출력 담당으로, 헤드폰 구동 주체로 해석하지 않음).
        *   **매체·연결 규칙**: 매체(LP/Cassette 아날로그 특성), 소스 연결(USB·광·동축 디지털 / 아날로그 라인아웃 / 포노 아웃의 포노 앰프·RIAA 보정 / 블루투스 / AirPlay 16bit·44.1kHz ALAC 무손실), 기기 간 연결(RCA / XLR / 4.4mm / 블루투스 송신→수신 역할 분리), 기기 1이 `Source`인 경우의 출력 스펙 및 직접 구동·라인 출력 규칙을 프롬프트에 반영한다.
*   **포지션 맵 (`/headfi/map`, `GEAR-046`)**: `포지션맵` / `매칭맵` 2탭 구성. Warm ↔ Cool / Musical ↔ Technical X·Y축 도식화, 클러스터링 팝오버, 산점도 기기 다중 선택 필터. **유선 헤드폰/이어폰 좌표는 AI가 아니라 공식으로 계산**: X는 `trait_warmth`와 `trait_brightness`, Y는 해상도·분리도·정위감 평균 대비 Musicality. 필요한 6개 값 중 하나라도 비어 있으면 계산하지 않고 기존 좌표를 유지. AI(Gemini)는 라벨 문구만 생성. DAC/AMP 좌표는 출력 스펙 기반으로 기존 방식 유지.

### 4.9. 가사 및 전역 플레이어 (Works, `/works`)
*   **가사 앨범 그리드 & 바이브 분석**: 가사 등록 앨범 탐색, AI 감정선 분석 기반 **그라디언트 HEX 코드 2종 & 이모지** 앨범 카드 비주얼 연동.
*   **전역 연속 오디오 플레이어**: Next.js 페이지 이동 시에도 Context(`LyricsPlayerProvider`)를 통해 **오디오가 중단 없이 연속 재생**되는 HTML5 오디오 플레이어 (반복, 가사 드로어, 즐겨찾기 지원). 앨범 전역 플레이어와는 동시에 재생되지 않는다.

### 4.10. 청취 통계 & 아카이브 (Insights, `/insights`, `STATS-001`)
기존 분산되어 있던 앨범 통계, 기기 사용 통계, 연간/월간 아카이브를 5개 탭으로 대통합한 종합 인사이트 대시보드입니다. (구 경로 `/albums/stats`, `/headfi/stats`, `/archive` 자동 리다이렉트 지원)
*   **청취 랭킹 탭 (`ranking`)**: 청취 랭킹 TOP20, **Weekly Hot**, 최다 청취 기기 TOP20 노출.
    *   **Weekly Hot**: 상단 바에 이름과 기간(오늘 기준 롤링 7일, 예: 10/25 ~ 10/31)을 표시하고, 아래에 독립 패널 두 개를 3 : 7로 나란히 배치(1024px 미만에서는 위아래로 쌓음). **핫 아티스트**(왕관 아이콘) 패널은 이번 주 청취 횟수를 아티스트 단위로 합산한 1위 1명을 배경 이미지 카드로 표시(Various Artist는 집계에서 제외, 동점은 청취 횟수 → 청취한 앨범 수 → 이름순)하며, 클릭하면 아티스트 모달이 열린다. **핫 앨범** 패널은 청취 횟수 TOP3를 커버 전체 오버레이 카드 3개(순위 배지 1·2·3, 하단에 제목·아티스트·횟수)로 표시.
*   **청취 추이 탭 (`trend`)**: 기간별(월별/연도별) 청취 횟수 변화를 다이내믹 SVG 그래프로 시각화.
*   **사용 통계 탭 (`usage`, 구 "기기 사용 통계")**: 리시버(HP/IEM/W-HP/W-IEM) 랭킹 TOP10, 최다 사용 **구동계**(DAC / AMP / DAC/AMP, DAP 제외 — DAP 단독 조합을 감상 기록에서 고르면 Source 칸에 채워져 기존 기록 방식과 일관) TOP10, 최다 사용 **조합** TOP10 (`STATS-003`, 기존 최다 사용 소스기기 대체, `album_listen_history.combo_id` 기준 집계·삭제된 조합은 `(삭제됨)` 표기), 최다 사용 **미디어** TOP10 제공. 월을 "전체"로 선택하면 TOP20으로 확장. 집계 기준은 청취 이력의 Receiver / Amp 1·2 / `combo_id` / Media 컬럼.
*   **Supabase 1,000행 제한 대응 (`src/lib/supabase/fetchAllRows.ts`)**: `album_listen_history`, `album` 등 1,000건을 넘을 수 있는 전체 조회는 공용 `fetchAllRows`(첫 페이지 `count: 'exact'` 후 나머지 페이지 `Promise.all` 병렬 조회)로 전체 데이터를 읽어 통계·인사이트·대시보드·다이어리·API 집계가 1,000행에서 잘리지 않도록 처리한다. (`headfi`, `headfi_combos` 등 1,000건 미만 소형 테이블은 `fetchSmallTableRows` 단일 조회 사용)
*   **장르 통계 탭 (`genre`, `STATS-002`)**: 좌우 3 : 7 목록-디테일 구조. 좌측은 장르 목록(상단 장르1 / 장르2 토글, 연/월 선택 시 TOP10, 기간 "전체" 시 TOP20)이고 항목에 순위(공동 순위 포함), 장르명, 앨범 N장, 청취 N회를 표시한다. 우측은 선택한 장르의 디테일로 장르명, 앨범 N장·청취 N회, 대표 아티스트 5명(원형), 대표 앨범 5개(사각)를 보여주며, 섬네일을 클릭하면 아티스트 모달 또는 앨범 모달(수정·저장 지원)이 열린다. 기본 선택은 1위이며 토글이나 연/월 필터를 바꾸면 선택이 1위로 초기화된다. 장르1은 `album.genre1`, 장르2는 `album.genre2` 기준이고(장르2가 비어 있는 앨범은 장르2 집계에서 제외) 순위는 해당 장르 앨범의 청취 횟수 합계 순이다. 1024px 미만에서는 토글 → 목록 → 디테일 순으로 쌓는다. 최다 청취 아티스트 구분 랭킹도 함께 제공.
*   **앨범 탭 (`albums`, `STATS-004`)**: 장르 탭 다음에 위치하며 화면 제목은 `Hall of Fame`이다. 로그인 상태에서 취향 점수(점수 대상 앨범만: 타입 Album·EP·Single, Classic 제외) 높은 순 TOP15를 보여준다. 동점은 청취 횟수 많은 순 → 발매일 오래된 순 → 앨범명 가나다순이며 공동 순위는 두지 않는다. 1~3위는 순서대로 한 줄 3개의 큰 카드(1위만 accent 테두리·글로우, 점수 큰 숫자, 장르2 옆에 실물 매체 배지), `4 – 15` 구분선 아래 4~15위는 한 줄 4개의 컴팩트 카드(순위 숫자 없음, 좌측 점수 링 + 우측 `연도·장르1` / `장르2` / 실물 매체 세 줄)로 표시한다. 카드가 순서대로 떠오르는 등장 모션(`prefers-reduced-motion`이면 생략)이 있고, 카드는 앨범 모달, 아티스트명은 아티스트 모달을 연다. 비로그인에서는 안내만 표시한다.
*   **아티스트 모달**: Insights에서 여는 아티스트 모달의 아티스트명을 클릭하면 아티스트 메뉴의 해당 아티스트로 이동한다.
*   **아카이브 탭 (`archive`)**: 연도별 월 활동(앨범 청취, 기기 구매, 가사 등록) 집계 카드 및 날짜별 상세 타임라인 스크롤, AI 월간 종합 리뷰 코멘트 제공.

### 4.11. 아티스트 그래프 (Constellation, `/constellation`, `ALBUM-067`)
*   **아티스트 그래프**: Pop & Rock 아티스트를 원으로, 공통 태그를 선으로 잇는다. 원 크기는 청취 횟수, 색은 표지 대표색이며 연결·장르·무드·색 보기로 다시 모은다.
*   **패널 & 재생 연동**: 원을 누르거나 검색하면 이어진 아티스트와 공통 태그, 앨범이 나오고 앨범 상세와 재생으로 이어진다.
*   **태그 정리**: `album.tags`는 바꾸지 않고 읽을 때만 정리한다(`src/lib/constellation/tags.ts`). 상세 규칙은 `docs/specs/constellation.md`.

---

## 5. API 연동 명세

myaudio는 AI 연동 시 **다중 AI 프로바이더 (Gemini / OpenAI / Anthropic)** 체계를 구축하고, **try/catch 예외 처리, 429 에러 retry 헬퍼, AI 한국어 응답 정규화** 등의 방어코드를 적용하고 있습니다. 모든 호출은 `src/lib` 래퍼로 모이고, 모델명 기본값은 `src/lib/aiModels.ts`에서 관리합니다. 네이티브 JSON 모드는 쓰지 않고, 프롬프트에서 JSON을 요청한 뒤 응답에서 JSON 부분을 추출해 파싱합니다.

### 5.1. AI API Route 및 역할

1.  **`/api/album-intro`**: 앨범 정보를 바탕으로 AI 웹 검색 결합 앨범 영/국문 소개 및 대표 키워드 태그 생성. (Gemini)
2.  **`/api/album-mood-assign`**: 신규 앨범 등록 직후 백그라운드와 앨범 메뉴의 소개 새로고침에서 단일 분석으로 무드보드 캐시에 동적 할당. 후보는 `album_mood_groups`의 9개 무드 중 하나로 한정. (Gemini)
3.  **`/api/album-mood-set`**: 상세 모달에서 사용자가 직접 선택한 무드를 저장하고 `mood_manually_set = true`로 설정. (AI 미사용, 로그인 필요)
4.  **`/api/album-mood-groups`**: 전체 앨범 라이브러리를 9가지 무드 기준으로 일괄 매핑 및 캐싱. (Gemini)
5.  **`/api/mood-recommend`**: 사용자 기분, 날씨, 시간대 감안 맞춤형 앨범 및 오디오 기기 제안. 헤드폰 후보의 온도/밝기는 `trait_warmth`/`trait_brightness` 사용. 앨범 메뉴 진입점은 제거되었고 API와 코드는 유지. (Gemini)
6.  **`/api/analyze-music-taste`**: 앨범 장르, 국가, 연대 분포 기반 음악적 취향 종합 분석. (Gemini)
7.  **`/api/artist-bio`**: **OpenAI (Responses API + web_search)**를 활용해 위키피디아 기반 정갈한 한국어 아티스트 생애/업적 바이오 작성. 작곡가 뷰에서는 작곡가 기준으로 생성.
8.  **`/api/headfi-recommended-genres`**: 신규 오디오 장비 등록 시 스펙 적합 추천 음악 장르 태그 분석. (Gemini, 검색)
9.  **`/api/headfi-album-recommend`**: **Anthropic Claude** 기반 기기 성향 대비 최적 궁합 보유 앨범 3선 및 추천 사유 제안. (성능/성향 평가 + FR + AI 분석 사용)
10. **`/api/headfi-sound-analysis`**: **Anthropic Claude** 기반 청음 AI 분석. 스펙(확정 사실) + 성능 13/성향 4 + FR 해석(있을 때) + 외부 리뷰 요약(있을 때)을 종합. 실패 시 기존 분석을 덮어쓰지 않음.
11. **`/api/headfi-review-summary`**: **Gemini(Google Search 연동)**로 기기 외부 리뷰를 요약해 `ai_review_*` 컬럼에 저장. 요약이 있으면 재검색하지 않고 `force`일 때만 재검색.
12. **`/api/headfi-fr-interpret`**: **Anthropic 비전**으로 FR 그래프 이미지를 스캔하여 저/중/고역 특성 리포트(`fr_interpretation`) 생성.
13. **`/api/headfi-position`**: 포지션 맵 좌표 산출. 유선 헤드폰/이어폰은 공식 좌표 + Gemini 라벨, DAC/AMP는 출력 스펙 기반 AI 추정.
14. **`/api/headfi-match-score`**: **OpenAI(Chat Completions)** 기반 기기 조합(`combo_id`, 소스·매체·연결 정보 반영) × 단일 유선 헤드폰/이어폰(`targetGearId`, 연결 단자 반영) 궁합 점수(300점 만점) 산출. 소스 단독·스피커 조합은 400, `USB-C` 단자 기기는 대상 제외.
15. **`/api/headfi-album-match`**, **`/api/album-headphone-recommend`**: 콤보 × 앨범 매칭, 앨범 → 헤드폰 추천. (Gemini)
16. **`/api/analyze-lyrics-vibe`**: 노랫말 문맥 분석 기반 **그라디언트 HEX 코드 2종 & 이모지** 산출. (Gemini)
17. **`/api/lyrics-translate`**: 가사 번역. (Anthropic)
18. **`/api/lyrics-tracklist`**: 앨범 트랙리스트 조회. (Gemini, 검색)
19. **`/api/monthly-review-comment`**: 아카이브 월별 청취 내역 및 라이브러리 종합 AI 월간 코멘트 생성. (Gemini)
20. **`/api/headfi`**, **`/api/headfi/fr-graph`**, **`/api/headfi-fr-image`**: 헤드파이 장비 등록/수정 처리, FR 그래프 이미지 업로드, 원격 FR 이미지 프록시.

### 5.2. 외부 재생·메타데이터 연동 API Route (AI 아님, 키 불필요)

1.  **`/api/apple-music-import`**: `music.apple.com` 앨범 URL과 선택 필드 `storefront` (`'kr' | 'jp'`)를 받아 iTunes Lookup API로 아티스트·앨범명·발매일·앨범 타입·고해상도 커버(`mzstatic.com` 1000/600px 도달 확인)와 `tracks` 배열을 가져온다. iTunes 곡 수가 부족하거나 0곡이면 `music.apple.com/{kr|jp}/album/{id}` 페이지에서 트랙을 보충한다. `appleMusicUrl` 반환값은 `kr` 주소를 유지한다. (로그인 필요)
2.  **`/api/apple-music-album`**: iTunes Search API로 애플뮤직 앨범 주소 찾기. US → JP 순 조회(국가당 2.5초), 접미사 제거·정규화 후 앨범 ≥ 0.72 / 아티스트 ≥ 0.50 일치 시에만 결과 반환. 저장 주소는 `music.apple.com/kr/album/…` 형태.
3.  **`/api/youtube-track-titles`**: 유튜브 재생목록의 곡 제목 조회. 유튜브 oEmbed를 서버에서 호출(동시 4개, 요청당 ID 200개 상한, 형식 검사)하고, 한국 앨범(`album.country = '한국'`)은 제목에 한글·가나·한자가 없을 때 유튜브 뮤직 카탈로그(비공식 내부 API, 타임아웃 2초)를 추가 조회해 한글 원제를 받는다. 실패 시 oEmbed 제목으로 대체하고 `[youtube-track-titles] music_fallback` 로그를 남긴다.

---

## 6. 인증 및 세션 아키텍처

myaudio는 Supabase SSR 기반 인증과 읽기 전용 UI 분기를 함께 사용합니다.

*   **Supabase SSR Client**: `src/lib/supabase/server.ts`의 `createClient()`는 쿠키 기반으로 서버 컴포넌트 환경 인증 상태 파악.
*   **미들웨어 & 세션 프록시**: `src/middleware.ts`와 `src/proxy.ts`는 `supabase.auth.getClaims()`(JWKS 로컬 JWT 검증, 레거시 대칭키 시 Auth 서버 폴백)로 쿠키 세션을 확인·갱신하며, `PROTECTED_PREFIXES`(`/albums`, `/classic/albums`, `/headfi`, `/works`, `/lyrics`, `/archive`, `/insights`) 접근 시 비로그인 사용자를 `/login`으로 리다이렉트한다. (`/`, `/artists`, `/classic/artists`, `/recordshelf`는 미들웨어 리다이렉트 대상에 포함되지 않음)
*   **접근 권한 위계**:
    *   **비로그인 (Guest)**: 미들웨어 보호 대상 외 경로(대시보드, `/artists`, `/classic/artists`)의 기본 조회, 앨범 전체 재생 및 애플뮤직·유튜브 뮤직 열기 가능(단, 트랙 목록·애플뮤직 주소는 조회만 하고 저장하지 않음).
    *   **로그인 (Owner)**: 신규 아이템 등록/수정/삭제, 청취 이력 작성/수정/삭제, 기기 조합(Combos) 및 액세서리(보유/방출/양도) 관리, 판매 관리, 게인 세팅 CRUD, AI 분석·외부 리뷰 수집 생성, 트랙 목록·애플뮤직 주소 캐시 저장 및 보호 경로 전체 접근 (쓰기/편집 권한).
    *   **Server Actions & API Route 보호**: 쓰기/수정/삭제 로직 최상단에서 서버 세션(`getCurrentUser()`)을 재검증하여 우회 입력 차단.


---

## 7. 개발 및 실행 가이드

### 7.1. 로컬 환경 변수 설정 (`.env.local`)

프로젝트 루트 디렉토리에 `.env.local` 파일을 생성하고 아래 키를 입력합니다. 유튜브·애플뮤직 연동은 별도 키가 필요 없습니다.

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_gemini_api_key
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key

# (선택) 모델명 덮어쓰기. 설정하면 src/lib/aiModels.ts 기본값보다 우선합니다.
# GEMINI_MODEL=
# ANTHROPIC_HEADFI_MODEL=
# ANTHROPIC_LYRICS_TRANSLATE_MODEL=
# OPENAI_ARTIST_BIO_MODEL=
# OPENAI_MATCH_SCORE_MODEL=
```

### 7.2. 명령어 가이드

*   **의존성 설치**:
    ```bash
    npm install
    ```
*   **개발 서버 실행**:
    ```bash
    npm run dev
    ```
*   **타입스크립트 정적 검사**:
    ```bash
    npx tsc --noEmit
    ```
*   **Next.js 빌드**:
    ```bash
    npm run build
    ```
*   **Next.js 빌드 정적 검사 전용**: 실행 중인 개발 서버의 `.next` 디렉터리를 덮어쓰지 않고 `BUILD_CHECK=true`(`.next-buildcheck`)로 컴파일을 검증한다. 개발 서버 실행 중 컴파일 검증에는 `npm run build` 대신 이 명령을 사용한다.
    ```bash
    npm run build:check
    ```
*   **코드 린트 검사**:
    ```bash
    npm run lint
    ```
*   **조합 매칭 프롬프트 스냅샷 덤프 (`scripts/snapshot-combo-prompt.ts`)**: DB를 읽지 않는 고정 픽스처로 `buildComboBaseForPrompt` 전수 조합과 대표 `candidateLine`을 키 정렬 JSON으로 출력한다(콘솔에 `cases`, `blocks`, `sha256` 요약 1줄 출력). 매칭 프롬프트 수정 전후 결과를 `diff`로 비교해 의도치 않은 문자열 변화를 검증할 때 사용한다.
    ```bash
    npm run snapshot:prompt -- <출력경로.json>
    ```

### 7.3. 운영 스크립트

`.env.local`의 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_SERVICE_ROLE_KEY`를 사용합니다.

*   **기존 앨범 트랙리스트 일괄 채우기 (`scripts/backfill-album-tracks.mjs`)**: `apple_music_url`이 있고 `tracks`가 비어 있는 앨범을 대상으로 iTunes Lookup API에서 트랙을 조회합니다. 기본 실행은 DB 쓰기 없이 `docs/reports/album-tracks-backfill-preview.json` 미리보기만 생성하고, `--apply` 시 `tracks`가 비어 있는 앨범에만 저장합니다. (`--limit N`, `--id N`, `--help`)
*   **일본 앨범 트랙리스트 원어 일괄 교체 (`scripts/rename-jp-album-tracks.mjs`)**: `country = '일본'`이고 `tracks`가 1곡 이상인 앨범을 대상으로 합니다. 기본 미리보기 실행은 `jp` 스토어(부족 시 Apple Music 일본 페이지 보충)에서 트랙을 조회해 `docs/reports/jp-track-rename-preview.json`에 저장하고, `--apply`는 Apple에 요청하지 않고 미리보기 파일만 읽어 `status=ready`이고 저장 직전 DB 트랙 수·`disc`·`no`가 일치하는 앨범의 곡명(`title`)만 교체하며 `docs/reports/jp-track-rename-apply.json`을 남깁니다(`album_name`은 변경하지 않음). (`--limit N`, `--id N`, `--help`)
*   **기존 base64 앨범 커버 Storage 이관 (`scripts/migrate-album-base64-covers.mjs`)**: `album.cover_image_url`이 `data:`로 시작하는 행을 `lyrics-covers` 버킷(`album-cover/migrated/{id}-{timestamp}.{ext}`)에 업로드하고 공개 URL로 교체합니다. 기본 실행은 dry-run(대상·예정 경로 출력, DB 변경 없음)이며 `--apply` 시 실제 업로드와 업데이트를 수행합니다.
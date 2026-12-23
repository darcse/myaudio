# 스타일·테마·반응형 스펙

> CONVENTIONS.md의 핵심 불변 규칙을 먼저 따른다.

## 스타일 규칙

- Glass 스타일: `globals.css` 유틸 클래스 사용
  - 카드: `glass-card`
  - 헤더: `glass-header`

- 커스텀 클래스: `@layer utilities` 필수 (Tailwind v4)
- 앨범·아티스트 메뉴 탭(`CatalogTabBar`)은 알약 없이 글자 + 아래 2px 밑줄이며, 활성은 `--active`, 비활성은 `--muted`다. 선택된 버튼·필터·탭은 모든 테마에서 `src/lib/toggleStyles.ts`의 `SELECTED_BUTTON_STYLE`(옅은 `--accent` 배경·글자·테두리) 하나를 같이 쓴다. 앨범 목록(라이브러리 태그·보기 전환·RecordShelf 매체)뿐 아니라 Insights 탭, 통계·다이어리·Head-fi(포지션맵·매칭맵·사용 통계·지출 통계·청음 성향 입력·매칭 선택)의 필터·탭, 태그 구름, 아티스트 장르2 필터, 랜덤 추천 칩이 포함된다. 작은 필터 칩은 같은 파일의 `filterToggleStyle(active)`(12px, 비선택은 `--badge-bg` 배경·`--border` 테두리)를 쓰고 사본을 만들지 않는다. 순위 배지·정보 알약·탭 밑줄처럼 선택 버튼이 아닌 것은 대상이 아니다.

## 메인 카드 스타일

- **메인 카드 스타일**: 메인 카드는 `.card-glass`(`--card-bg`에서 `--glass-end`로 가는 그라디언트, 우상단 accent 글로우, 다크는 어둡게), 카드 안 항목은 `.tile-glass`를 쓴다. `.card-apple`은 다른 페이지가 계속 쓰므로 바꾸지 않는다. 타일 하단 줄은 왼쪽에 상대 날짜(오늘·어제·N일 전, 30일 이상 M/D), 오른쪽에 횟수 배지(청취만)를 둔다. `--gold`(점수·강조색)는 `--glass-end`와 같이 `:root`·시스템 다크·`theme-light`·`theme-dark` 네 곳에 선언한다. 홈의 오늘의 앨범·이번 주는 카드 상자 없이 배경 위에 두고(구분선으로 나눔), 보유 기기·최근 청취·최근 등록·최근 구매 구역은 `.card-glass`를 쓴다. 오늘의 앨범의 앨범 대표색은 표지 뒤의 흐린 빛 레이어로 쓴다. 홈 전용 유틸은 `.home-label`(구역 제목 왼쪽 3px `--gold` 막대)과 `.home-vinyl`(레코드판 그라디언트, 무채색만)이다. 36칸 점수 눈금은 `src/components/ScoreMeter.tsx` 하나를 홈 오늘의 앨범과 Insights Artists·Albums가 같이 쓰며(작은 크기는 `size="small"`), 사본을 만들지 않는다.

## 다크 팔레트

- **다크 팔레트(와인·로즈 / 인디고·앰버 / 심야 청음실)**: 라이트는 항상 와인·로즈이고, 다크에서만 `<html data-palette="indigo">`이면 인디고·앰버, `<html data-palette="night">`이면 심야 청음실 토큰이 적용된다. 각 팔레트는 `globals.css`의 `:root.theme-dark[data-palette="…"]`와 시스템 다크용 `:root:not(.theme-light)[data-palette="…"]` 두 블록에 같은 값으로 둔다. 새 색 토큰을 추가하면 와인(기본 블록)과 인디고·심야 블록을 같이 점검한다(`--glass-end`, `--match-score-gray-*`는 `--card-bg`에서 계산되므로 팔레트 블록에서 덮어쓰지 않는다. 즐겨찾기 하트·danger는 팔레트와 무관). 설정은 `palette-mode`(localStorage): `auto`(기본, 서울 날짜 하루 번호가 홀수면 인디고, 짝수면 와인. 심야는 고르지 않는다) / `wine` / `indigo` / `night`, 알 수 없는 값은 `auto`. 규칙은 `src/lib/theme.ts`의 `resolvePalette`·`applyPalette`와 `layout.tsx` 인라인 스크립트에 같은 로직이 두 번 있으므로 바꿀 때 둘 다 수정한다. 와인이면 `data-palette`를 지운다. 헤더의 `PaletteToggle`이 auto → wine → indigo → night 순으로 돌린다. 포지션맵 밀폐형 헤드폰 점은 `--dot-closed-hp`(라이트 `#1E3A8A`, 다크 전체 `#5B7CFA`)이며 `--gold`처럼 `:root`·시스템 다크·`theme-light`·`theme-dark` 네 곳에 두고 팔레트 블록에는 넣지 않는다. Tailwind `dark:` 변형은 `globals.css`의 `@custom-variant dark`로 앱 테마를 따른다(`theme-dark`이면 적용, `theme-light`이면 적용 안 함, 클래스가 없으면 시스템 다크일 때만 적용).
- **심야 전용 토큰**: `--active`(선택 탭 글자·밑줄, 기본 `--foreground`), `--meter-start`(점수 막대 그라디언트 시작색, 기본 `--accent`, 끝은 `--gold`), `--album-modal-bg`(앨범 상세 모달 패널 배경, 기본 `--card-bg`), `--page-glow`(`body::before` 고정 배경 빛, 기본 `none`, 그라디언트만 쓰고 이미지 금지), `--chart-bar`(홈 이번 주 막대 차트의 오늘 외 막대, 기본 `color-mix(in srgb, var(--foreground) 48%, transparent)`, 심야 `#5b8496`), `--score-mid`(매칭맵 점수 260~269·245~259 단계와 평균 막대 중간 단계 색, 기본 `--accent`, 심야 `#7fb0c6`. 심야는 `--gold`와 `--accent`가 같아 최고 단계와 구분되지 않기 때문), `--score-mid-fg`(`--score-mid` 50% 칸 위 글자, 기본 `--accent-fg`, 심야 `--foreground`). 상단 메뉴의 활성 링크는 데스크톱에서 아래 지름 5px `--active` 점으로 표시하고 데스크톱·모바일 모두 `aria-current="page"`를 단다. 기본값은 `:root` 한 곳에만 두고 심야 두 블록에서만 덮으므로 다른 테마의 화면은 바뀌지 않는다. 컴포넌트에는 심야 전용 분기나 hex를 넣지 않고 토큰만 쓴다. `--accent` 배경 위 글자는 `--accent-fg`를 쓴다(심야 앰버 위 흰 글자는 읽히지 않는다).

## 반응형 확인 폭

- **반응형 레이아웃 변경 시**: 폭 390 / 800 / 1024 / 1440px에서 렌더링을 확인하고, 텍스트 잘림과 컨테이너 넘침이 없는지 본다. 이미지는 `object-fit`과 고정 상한으로 무한정 커지지 않게 한다.

## Artists 화면 레이아웃 예외

- **Artists 화면 레이아웃 예외**: 데스크톱(1024px 이상)은 좌측 목록 sticky 고정 + 우측 페이지 스크롤이며, 이 화면에서만 글로벌 푸터를 숨긴다. 우측에 내부 스크롤을 두지 않는다. 모바일(1024px 미만)은 목록을 항상 마운트하고 상세를 전체 화면 오버레이로 띄운다. 목록에서 직접 연 경우만 `router.push` 후 닫기 시 `back`, 딥링크·외부 진입·새로고침 후에는 `replace`로 `artist` 쿼리를 제거한다(페이지 이탈 금지). 오버레이 안 유사 아티스트 선택은 `replace`로 내용만 교체한다.
- **아티스트 히어로**: 아티스트 상세 상단은 카드 상자 없이 `--accent` 9%를 섞은 `--card-bg` 그라디언트 히어로이고, 프로필 사진은 장식으로 한 번만 깔아 mask로 배경에 녹인다(넓으면 오른쪽 50%, 원본 짧은 변 400px 미만이면 16rem / 좁으면 위쪽 15rem). 넓은·좁은 배치는 패널이 데스크톱 우측·모바일 오버레이·Insights 모달·Classic에서 폭이 다르므로 뷰포트가 아니라 컨테이너 쿼리(`@container`, `@xl` = 36rem)로 가른다. 사진이 없거나 로드에 실패하면 사진 자리 없이 이름·메타(가운뎃점으로 잇는 글 한 줄)·통계(세로 구분선 숫자 3개)만 보이며, 글자는 토큰 색만 쓴다.

## 모달 stale state

- 모달 상태 관리: stale state 방지를 위해 API 응답 후 `setViewingItem`과 `setLibrary` 동시 업데이트

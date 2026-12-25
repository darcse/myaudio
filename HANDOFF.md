# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-25 / 에이전트: claude

## 현재 상태

- **T-251(ALBUM-068)** Constellation 연결 개선: 배포 완료. 에고 라이트(로컬 개발 서버, 로그인, 1440px)로 ILLIT·大森靖子·椎名林檎·윤하의 연결 목록과 쓸 태그가 없는 Erich Kunzel의 패널을 확인했다. 선이 늘어난 화면이 읽기 괜찮은지는 JW의 답이 남아 passes는 false다
- 다음 일: **인맥 연결(2차)**. JW가 새 세션에서 하기로 했다(2026-12-25)

### 인맥 연결에 필요한 사실

- 출처는 music-studio 의견이다. 앨범 태그가 아니라 별도 관계 데이터로 관리하자는 제안이고, 예로 든 관계는 大森靖子 ↔ ZOCX / THE PINK MINDS(프로듀스), 椎名林檎 ↔ 東京事変(솔로·밴드)다. 관계의 사실 여부는 아직 확인하지 않았다
- 제안한 모양은 `ConstellationLink`에 `kind: 'tag' | 'relation'`과 라벨을 두는 것이다. D-086에 따라 아직 만들지 않았고, `buildConstellationGraph`에서 태그 연결과 합치면 된다
- `buildLinks`는 두 아티스트 사이에 선을 하나만 둔다. 大森靖子–ZOCX, 椎名林檎–東京事変은 이미 태그로 이어져 있어, 같은 쌍에 관계가 겹칠 때 어떻게 보일지 정해야 한다
- 정할 것: 관계 데이터를 둘 곳(DB 테이블 또는 코드 파일), 관계 종류, 입력 방법, 선 모양과 패널 문구, 그래프에 없는 아티스트의 처리

- 미커밋으로 남는 것: `.claude/`, `docs/prototype/artist-graph/index.html`(아래 주의사항)

## 핵심 결정 (최근)

- D-073·D-074 Constellation: 아티스트가 점, 공통 태그가 선. 태그는 DB를 바꾸지 않고 읽을 때만 정리한다. 메뉴는 옛 RecordShelf 자리
- D-084~D-086 Constellation 연결: music-studio 의견을 검토해 genre2 편입, 앨범 비중, 동점 기준, 넓은 태그 5개 제외를 반영했고 후보는 4개로 뒀다. 솔로·밴드·프로듀스 같은 관계 연결은 2차이며 관계 데이터가 정해지면 `buildConstellationGraph`에서 합친다
- D-081 T-250 다음부터 코드 검수는 Codex(`--agent codex --model gpt-6.2-sol --effort medium`)에게 맡기고 사고 수준은 JW가 따로 말하지 않는 한 medium으로 한다(Gemini를 쓸 때도 Neon medium). Antigravity는 늘 느리다(JW, 2026-12-25). 사용량 부족으로 실패하면 JW에게 알린다
- D-068·D-071 이미지 업로드 한도는 4MB이고 검사는 `src/lib/imageUploadFile.ts`를 화면·서버가 함께 쓴다(앨범 표지, 헤드파이 이미지, Works 표지). Works 표지는 용량만 검사한다. 배포 환경은 서버 액션이 던진 문구를 가리므로 사용자 안내는 화면에서 먼저 한다
- D-067 앨범 상세·수정 창의 상태와 핸들러는 `src/app/albums/_hooks/useAlbumDetailEditor.ts`를 쓴다(인사이트 3곳·다이어리). 청취 통계·가사는 그대로, 홈·아티스트는 해당 화면을 고칠 때 옮긴다
- 앨범 기간 필터는 2025년 이후를 연도별로 유지하고 묶지 않는다. 앨범 메뉴는 앨범이 있는 최신 연도로 연다(JW, 2026-12-25). D-054~D-057은 T-239 검수의 거절·보류
- 랭킹 스냅샷은 `src/lib/listenStatsCache.ts`에 따로 둔다. 공유 캐시에는 기기 정보와 청취별 헤드폰이 없고, 넓히면 앨범·아티스트 화면까지 영향을 준다. 비우기·삭제 표시는 `catalogLibraryCache.ts`의 두 함수가 함께 한다
- D-049·D-050·D-052 보류(T-238 검수), D-053 재방문 로딩 표시 제거
- D-044 Insights Artists·Albums는 1위 무대 + 4~15위 가로형 3열 + 16~30위 접힌 2열. 표시 요소는 `src/app/insights/_components/HallOfFame.tsx`, 36칸 눈금은 `src/components/ScoreMeter.tsx`를 홈과 같이 쓴다
- D-045 보류: 사진 없는 Artists 1위의 글 폭 제한. D-046(버튼 중첩)은 T-236에서 정리했고, 순위 항목은 바깥 div의 onClick + `RankName`의 `onActivate`(실제 버튼)로 만든다
- D-047·D-048 보류: 빈 앨범명의 접근성 이름, 아티스트 버튼 초점선 잘림
- D-041 심야 매칭맵은 최고 단계만 앰버, 그 아래는 청회색(`--score-mid`). 심야는 `--gold`와 `--accent`가 같은 색이라 둘로 단계를 나누면 구분되지 않는다
- D-042 선택된 필터·탭은 모든 테마에서 `src/lib/toggleStyles.ts`의 `SELECTED_BUTTON_STYLE`·`filterToggleStyle`을 쓴다. 라이트에서 차이가 약한 편이지만 JW가 보고 그대로 확정했다
- D-043 포지션맵 밀폐형 점은 `--dot-closed-hp`(라이트 남색, 다크 밝은 파랑)
- D-031 심야는 세 번째 다크 팔레트이고 매일 교대에는 넣지 않는다. 배치 변경은 모든 테마에 적용한다
- D-036 홈 레코드판 그림은 LP 소장 여부와 관계없이 모든 앨범에 상징으로 표시한다(D-032의 LP 전용을 대체)
- D-039 아티스트 상세는 사진이 배경으로 이어지는 A안. 넓은·좁은 배치는 패널 폭 기준(컨테이너 쿼리 36rem)이고 짧은 변 400px 미만 사진은 덜 확대한다(`ArtistProfileImage.tsx`)
- D-040 아티스트 목록에 얼굴 사진은 넣지 않는다(보류). 원본 용량이 커서 스크롤 부담이 크다
- D-038 앨범 목록 카드의 장르·연도는 칩 대신 글 한 줄, 표지 모서리 4px, 탭은 밑줄, 선택 버튼은 D-042를 따른다
- D-037 홈 오늘의 앨범 아래 공백은 앨범 소개 3줄로 채우고 lg 이상에서만 보인다
- D-032 홈 배치, D-033 7일 막대 차트와 서울 기준 날짜, D-034 Classic·RecordShelf에도 같은 모양 적용(시안 README의 "Classic에 번지지 않게"보다 우선)
- 심야 분위기의 강도(배경 빛·앰버 양)는 JW가 1단계 화면을 보고 이대로 확정했다
- 시안에만 있는 기능(취향 점수순·청취 횟수순 정렬, 격자/목록 버튼)은 만들지 않는다. 글꼴은 Pretendard 유지
- 색은 토큰으로만 쓴다. 심야에서만 다른 값이 필요하면 `:root` 기본값 + night 두 블록에서 덮는다(`docs/specs/ui.md`)

## 주의사항

- **`docs/prototype/artist-graph/index.html`은 절대 커밋하지 않는다**(저장소가 공개이고 비공개 청취 횟수가 들어 있다. gitignore에 없으니 파일을 명시해 add한다). 그 폴더에서는 `source/tags.mjs`만 커밋한다
- 에고 라이트로 그래프를 캡처할 때 화면이 멈춰 있으면 15초에 끊긴다. `pre.js`의 `wake()`를 쓴다. 왼쪽 아래 '연결' 버튼은 개발 표시에 가리므로 `evaluate`로 누른다
- `AlbumForm`에서 폼이 바뀌었는지는 `formTarget`(수정은 앨범 id, 신규는 selectedItem 객체)으로 판단한다. 신규 항목 객체를 렌더마다 새로 만들면 업로드·가져오기가 버려진다
- 라우트를 지운 뒤 `npx tsc --noEmit`이 `.next/types/validator.ts`에서만 실패하면 낡은 생성 파일 때문이다. 개발 서버의 `.next`는 지우지 말고, `.next`를 뺀 임시 복사본에서 tsc·build:check를 돌린다(T-240)
- Vercel 하루 배포 한도에 2026-12-23 한 번 걸렸다(`1fc4536` 배포 실패). 푸시는 기능 단위로 묶고, 푸시 뒤 `gh api repos/{owner}/{repo}/commits/{sha}/status`로 배포 성공을 확인한다
- 이전 값을 먼저 보여주는 화면에서 앨범을 수정할 때는 폼을 열기 전에 최신 행을 다시 받는다. `updateAlbumInDB`가 폼 전체를 덮어써 옛 값이 저장된다
- 에고 라이트의 `page.evaluate`는 15초에서 끊긴다. 스피너를 셀 때는 떠나는 화면의 것과 구분한다
- Tailwind `dark:`는 `globals.css`의 `@custom-variant dark`로 앱 테마를 따른다(시스템 설정이 아님). 정의를 지우면 테마와 시스템이 다를 때 어긋난다
- 통계 헤드파이 추이의 2023년 10월 칸은 사진 주소가 있는데 하얗게 보인 적이 있다(로딩 지연인지 깨진 주소인지 미확인)
- 삭제 표시는 새 조회 결과에 그 앨범 id가 없을 때만 지운다(`reconcileCatalogAlbumDeletedMarks`). fresh·stale·ensure·revalidate 결과를 화면에 적용하는 경로는 `filterDeletedAlbumsFromCatalog`를 거친다. 새 적용 경로를 만들면 같은 필터를 쓴다
- 요청 번호 가드(`fetchRequestIdRef`)는 마지막 요청만 `isLoading`·`isRefreshing`을 끈다. silent 재조회가 최초 로딩을 덮어도 플래그가 굳지 않게 `clearFetchFlags`에서 둘 다 끈다
- `loading.tsx`는 하위 라우트에도 상속된다. 구조가 다른 하위 화면(다이어리·통계·가사 편집 등)에는 null을 반환하는 `loading.tsx`를 둔다. 새 하위 라우트를 추가하면 확인한다
- 홈 `page.tsx`의 Promise는 reject하지 않아야 한다(`use()`가 던지면 오류 경계로 간다). 렌더마다 새 Promise를 만들지 않는다
- TASK.json은 워커가 갱신하므로 쓰기 전에 항상 다시 읽는다(수정됨 오류가 반복됐다)
- `feature_list/UX.json`은 4칸 들여쓰기가 섞여 있다. python json.dump로 통째로 다시 쓰지 말고 `"passes"` 문자열만 바꾼다
- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(`--agent cursor --worktree current --keep-open`)에 넘긴다. TASK.json은 먼저 쓴 뒤에 워커를 띄운다. 같은 feature 후속은 직전 워커에 `send`
- 반박·보류 지적은 같은 커밋에 `docs/decisions.tsv`로 남긴다(회고 등급 standard)
- 브라우저 확인은 건마다 JW 승인 후 에고 라이트로. 개발 서버는 JW가 띄운다
- 파이썬 heredoc에 한글이 들어가면 인코딩 오류가 난 적이 있다. 스크립트는 파일로 쓰고(`# -*- coding: utf-8 -*-`) 실행한다
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru(My Library)
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023). ALBUM-055의 passes: false는 폐기 항목
- 이 프로젝트 개발 서버는 2026-12-25 기준 `localhost:3000`이다. 포트는 바뀔 수 있으니 확인한다
- 에고 라이트로 비로그인 화면을 볼 때는 `127.0.0.1` 주소를 쓰면 로그아웃하지 않아도 된다. 앨범 모달은 열기만 해도 애플뮤직 주소를 찾아 저장하므로 점검 때는 `/api/apple-music-album` 응답을 막는다. 로그인 홈은 추천 리시버가 없는 오늘의 앨범이면 AI 추천을 자동 생성하므로 GET이 아닌 요청도 막는다
- 에고 라이트 탭을 여러 개 동시에 띄우면 Supabase 조회가 10~20초대로 늦어져 시간 초과가 난다. 앨범 화면은 2개 이하로 돌린다. 뒤에 있는 탭은 색 전환 효과가 멈춰 이전 색이 측정되므로 transition을 끄고 잰다
- 에고 라이트 탭 2개로 `/insights`를 동시에 열었을 때 한쪽이 DB 요청 없이 "로딩 중..."에 멈춘 적이 1회 있다(`useAuthState`가 null). 탭 하나로는 재현되지 않았고 원인은 미확인이다
- 비로그인은 청취 기록이 0건으로 조회돼 홈 7일 차트가 나오지 않는다(정상). 차트는 로그인 상태에서 확인한다
- 아티스트를 바꾸면 새 `artistRecord`가 올 때까지 이전 사진이 잠깐 남는다(기존 동작, JW 확인 후 그대로 둠)

## 다음 첫 액션

1. ALBUM-068: JW가 통과라고 했는지 확인하고, 했으면 passes를 true로 바꿔 커밋한다. 선이 빽빽하다고 하면 `graph.ts`의 강한 연결 후보 수(`slice(0, 4)`)를 3으로 줄이는 안이 있다(슈게이즈 무리가 더 쪼개진다)
2. 인맥 연결: `docs/specs/constellation.md`와 `src/lib/constellation/graph.ts`를 읽고, 위 "정할 것"을 JW에게 번호로 묻는다. 정해지면 새 feature와 TASK.json(T-252)을 쓴다

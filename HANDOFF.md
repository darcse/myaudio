# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2027-01-01 / 에이전트: claude

## 현재 상태

- **T-258(STATS-004)** 앨범 순위 2~15위에도 청취 횟수를 표시했다. JW 화면 확인 대기(통과하면 STATS-004 passes를 true로). 그 밖에 진행 중인 작업은 없다
- **T-257(STATS-006)** 아티스트 순위의 앨범 수·청취 횟수를 전체 기준으로 바꾸고 2·3위에도 넣었다. T-256(점수 5장 기준 평균)과 함께 JW 통과 확인
- **T-255(ALBUM-070)** Constellation을 가만히 두면 떠다니는 연출, **T-254(ALBUM-068·ALBUM-069)** 연결 안정화: 모두 JW 통과 확인. 모바일 기기에서 떠다니는 연출의 부담은 재지 않았다
- 관계를 추가할 때는 `src/lib/constellation/relations.ts`에 한 줄 넣는다. 이름은 DB의 `album.artist`와 정확히 같아야 하며(다르면 오류 없이 빠진다) 넣기 전에 DB와 대조한다

- 미커밋으로 남는 것: `.claude/`, `docs/prototype/artist-graph/index.html`(아래 주의사항)

## 핵심 결정 (최근)

- D-107 아티스트 순위의 표시 합계(`totalAlbumCount`·`totalListenCount`)와 점수용 합계(`albumCount`·`listenCount`)는 다른 값이다. 점수·동점 순서에는 점수용만 쓴다
- D-104 아티스트 점수: 5장 미만이면 빈자리를 70점과 본인 평균 중 낮은 값으로 채운다. 같은 식이 `~/vibe/my/music-studio/scripts/sync-gear.mjs`에 복제돼 있어 점수 규칙을 바꾸면 두 곳을 같이 고치고 동기화 스크립트로 `my-taste.md`를 다시 만든다
- D-073·D-074 Constellation: 아티스트가 점, 공통 태그가 선. 태그는 DB를 바꾸지 않고 읽을 때만 정리한다. 메뉴는 옛 RecordShelf 자리
- D-089·D-090 Constellation 인맥 연결: 늘 금색 선(A안), 데이터는 코드 파일, 겹치는 쌍은 선 하나. 심야는 금색과 강조색이 같아 고른 원의 태그 선을 본문색으로 그린다
- D-084~D-086 Constellation 연결: music-studio 의견을 검토해 genre2 편입, 앨범 비중, 동점 기준, 넓은 태그 5개 제외를 반영했고 후보는 4개로 뒀다. 관계 연결은 T-252에서 더했다
- D-091~D-093 Constellation 연결(T-253): Dance는 넓은 태그, Dance Pop과 겹치면 뺀다. genre1이 같으면 순서만 1.3배, 강한 연결은 곱하기 전 유사도 0.2 이상. 약한 연결은 곱하지 않은 점수로 고른다.
- D-101~D-103 떠다니는 연출(T-255): 폭과 속도는 `constellationEngine.ts`의 `DRIFT`와 draw의 sin·cos 계수로 바꾼다. 폭을 키우면 원 사이 최소 간격 6을 넘어 겹칠 수 있다. 이름표 겹침은 멈춘 좌표로 판정하고, 글자 폭은 글꼴이 늦게 불려 와서 캐시하지 않는다
- D-094~D-100 Constellation(T-254): 동점은 이름 쌍 해시, 1팀 특징은 절반, 나뉜 섬은 강한 후보가 있을 때만 잇는다. 강한 선 인력은 유사도에 비례한다. 선 교차 수는 배치마다 편차가 커서(표준편차 약 117) 한 번의 배치로 비교하지 말고 여러 배치의 평균으로 본다. Pop Punk 같은 파생 태그 제한은 보류(D-097)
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
- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(`--agent cursor --worktree current`, 끝나면 창이 닫히게 `--keep-open`은 붙이지 않는다)에 넘긴다. TASK.json은 먼저 쓴 뒤에 워커를 띄운다. 같은 feature 후속은 직전 워커에 `send`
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

1. T-258 화면 확인 결과를 받아 `feature_list/STATS.json`의 STATS-004를 처리한다. 그다음 정해진 작업은 없다. JW에게 묻는다. 후보는 아티스트 노트 연동 재개(D-016, 헤르메스 draft 노트 작업이 끝났는지 먼저 확인)다

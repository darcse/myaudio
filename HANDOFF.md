# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-14 / 에이전트: claude

## 현재 상태

- **BUG-019 수정 완료·JW 확인**(T-224, passes true): 이어폰의 볼륨 구동력·구동 타입이 저장되지 않던 문제. `src/app/headfi/actions.ts`의 `mapHeadfiData` 이어폰 분기. 수정 전에 저장한 이어폰은 빈 값이라 다시 입력해야 한다(데이터 보정은 범위 밖)
- **화면 로딩 개선 4건 완료·JW 확인**: T-220~T-223(feature UX-013~016, passes true). 근거 보고서는 `docs/reports/perf-load-review.md`(Codex 6.3 astra 조사)
  - T-220: 라우트 `loading.tsx` 스켈레톤(`RouteSkeleton.tsx`), 메뉴 클릭 즉시 진행 바, Pop & Rock·Classic 메뉴 호버·포커스 선조회(`prefetchCatalogLibrary`, 로그인 확정 시에만)
  - T-221: 캐시 stale이면 같은 사용자의 이전 목록을 먼저 보여주고 뒤에서 갱신(`getStaleCatalogLibrarySnapshot`), 삭제 표시(`deletedAlbumIds`)로 삭제 앨범 재출현 방지, "목록 갱신 중…" 표시
  - T-222: 홈 `page.tsx` 조회를 counts·headfiCategories·weekly·today 네 Promise로 나눠 동시 시작, `DashboardHomeSlots.tsx`에서 영역별 Suspense·`use()`
  - T-223: 추첨·취향·가사 폼 모달 동적 로드(idle 미리 import), 표지 img 4곳 lazy, 글꼴 CDN preconnect
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)
- 0.1초 달성 여부는 **측정 전**이다. 개발 서버 수치는 라우트 컴파일이 섞여 판단에 쓸 수 없다

## 핵심 결정 (최근)

- 0.1초 목표는 ① 셸 표시 ② 캐시·선조회 적중 시 첫 행 ③ 최신 데이터 완료로 나눠 본다. ③은 서버 응답(D-023: 연속 약 0.2초, 유휴 뒤 첫 응답 0.8~0.9초)이 하한이라 코드로 못 줄인다
- 선조회 대상은 Pop & Rock·Classic 메뉴 링크만이다. 아티스트 링크는 같은 카탈로그 캐시라 이미 데워진다(D-027 거절)
- `ensureCatalogLibrary`·`revalidateCatalogLibrary` 본문은 바꾸지 않았다. 세대 불일치 저장·계정 전환 중 이전 응답 적용은 기존 동작이라 보류(D-028, D-029)
- 홈 오늘의 앨범 null일 때 레이아웃 이동은 높이 예약을 두지 않았다(D-030 거절). 자주 보이면 재검토
- 홈 오류는 이제 영역별 기본값(0·빈 배열·null)으로 삼킨다. 개수 3개는 개별, 인기 아티스트 사진 실패는 사진만 null
- 글꼴 로컬화는 패키지 추가가 필요해 미착수(JW 별도 승인 필요). 지금은 preconnect만 했다

## 주의사항

- 삭제 표시는 새 조회 결과에 그 앨범 id가 없을 때만 지운다(`reconcileCatalogAlbumDeletedMarks`). fresh·stale·ensure·revalidate 결과를 화면에 적용하는 경로는 `filterDeletedAlbumsFromCatalog`를 거친다. 새 적용 경로를 만들면 같은 필터를 쓴다
- 요청 번호 가드(`fetchRequestIdRef`)는 마지막 요청만 `isLoading`·`isRefreshing`을 끈다. silent 재조회가 최초 로딩을 덮어도 플래그가 굳지 않게 `clearFetchFlags`에서 둘 다 끈다
- `loading.tsx`는 하위 라우트에도 상속된다. 구조가 다른 하위 화면(다이어리·통계·가사 편집 등)에는 null을 반환하는 `loading.tsx`를 둔다. 새 하위 라우트를 추가하면 확인한다
- 홈 `page.tsx`의 Promise는 reject하지 않아야 한다(`use()`가 던지면 오류 경계로 간다). 렌더마다 새 Promise를 만들지 않는다
- TASK.json은 워커가 갱신하므로 쓰기 전에 항상 다시 읽는다(수정됨 오류가 반복됐다)
- `feature_list/UX.json`은 4칸 들여쓰기가 섞여 있다. python json.dump로 통째로 다시 쓰지 말고 `"passes"` 문자열만 바꾼다
- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(`--agent cursor --worktree current --keep-open`)에 넘긴다. TASK.json은 먼저 쓴 뒤에 워커를 띄운다. 같은 feature 후속은 직전 워커에 `send`
- 검수는 TASK의 review(codex, `--model gpt-6.3-astra`로 사용). 반박·보류 지적은 같은 커밋에 `docs/decisions.tsv`로 남긴다(회고 등급 standard)
- 브라우저 확인은 건마다 JW 승인 후 에고 라이트로. 개발 서버는 `localhost:3000`(JW가 띄움)
- 파이썬 heredoc에 한글이 들어가면 인코딩 오류가 난 적이 있다. 스크립트는 파일로 쓰고(`# -*- coding: utf-8 -*-`) 실행한다
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru(My Library)
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023). ALBUM-055의 passes: false는 폐기 항목

## 다음 첫 액션

1. 배포 환경에서 첫 방문·5분 유휴 뒤·60초 내 재방문·저장 직후를 나눠 p50·p95 측정(보고서 4절 방식). 측정 후 남은 후보를 정한다
2. 남은 개선 후보(보고서 3절): 4번 앨범 요약·이력 캐시 분리(규모 대), 5번 가사 번역 개수 집계, 6번 headfi·works 목록 열 축소, 글꼴 로컬화(패키지 추가 승인 필요)
3. 포지션 맵 프롬프트에 새 스펙 반영은 JW가 "다음에"로 보류. 다음 작업은 JW가 새 세션에서 정한다

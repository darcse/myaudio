# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-12 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- **Classic 추가 아티스트(`album.co_artists`) 1~2단계 완료·JW 확인**: T-212~T-217(feature CLASSIC-005·006, passes true). 스펙은 `docs/specs/album.md` '추가 아티스트' 절이 원본이다
  - T-212 폼·상세·검색, T-213 별도 탭(기본 정보 → 협연 연주자/지휘자 → 작곡가 정보 → 트랙리스트), T-214 콤보 후보 Classic 한정·국가-구분 순서, T-215 상세 표시·Classic 연주자 메뉴 집계(`buildArtistSummaries`의 `includeCoArtists`), T-216 상세 협연 아티스트/작곡가 제목 블록(작곡가 얼굴 제거)·폼 이름·국가/구분(시대)·위키 두 줄 배치, T-217 위키 읽기·프로필 필드 수정·이름 변경·병합·AI 소개 입력
  - DB: `album.co_artists` jsonb nullable 추가(`docs/sql/261212_T-212.sql`, 비파괴). 데이터 형태 `[{name, artist_type, country, wiki_url}]`, Classic 앨범에서만 저장
- **남은 것: CLASSIC-007(통계에 추가 아티스트 반영, passes false)**. Top 아티스트·청취 통계·주간 인기 등에서 추가 아티스트를 앨범 1건으로 집계. 점수(Favorite 가산점·취향 점수)는 제외(Classic은 점수 없음)
- 매칭 평가 채점 개편은 마무리 상태(T-209~T-211, 재채점 완료). 평균이 기준 225보다 28 높은 점은 JW가 추가 조정 안 함
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님). 이번 작업 커밋은 모두 푸시됨

## 핵심 결정 (최근)

- `album.artist`는 대표 1인으로 유지하고 추가 연주자·지휘자·악단은 `co_artists`에 둔다. 정규화 테이블·배열 컬럼은 쓰지 않았다(작곡가 `composers` jsonb 패턴과 일관, 이름 변경·RLS 영향 최소)
- 작곡가와 연주자는 별개 필드다. 같은 사람이어도 각각 입력하며 콤보 후보에 작곡가를 합치지 않는다(JW 확정). 이름 변경은 기존부터 같은 이름의 작곡가 항목도 함께 바꾼다
- 아티스트 상세의 국가·구분·위키는 대표 등록 값 우선, 없으면 `co_artists` 값(최빈값, 위키는 첫 비어 있지 않은 값). 콤보 자동 채움은 작곡가와 같은 최빈값이며 대표 우선순위는 적용하지 않는다(D-025)
- 서버 액션의 대표와 같은 이름 중복 검증은 두지 않는다. 클라이언트에서 막고 서버는 행간 중복만 조용히 제거(D-026 보류)
- 상세 링크: 협연 아티스트 `/classic/artists?artist=이름`, 작곡가 `/classic/artists?role=composer&artist=이름`. 이름 정규화 비교는 Classic 범위에서만 쓴다(Pop & Rock 정확 일치 유지)
- 이름 변경·병합 순서: `album.artist` 갱신 → `co_artists` 갱신(새 대표와 겹치는 추가 항목 제거, 추가끼리 중복 제거, 국가·구분·위키 유지). 낙관적 갱신(`applyAlbumNameRetarget`)과 서버 결과가 같아야 한다
- 매칭 채점 관련 결정(기준점 75·하드 캡·새 스펙 입력)은 `src/lib/geminiHeadfiMatchScore.ts`·`headfiMatchScore.ts`와 D-024가 원본이다. 상수 `HARD_CAP_*`와 프롬프트 숫자는 항상 같아야 한다

## 주의사항

- `docs/specs/album.md`의 다른 절은 `composers` 다중 작곡가 이전 문구가 남아 있을 수 있다(작곡가 4컬럼 설명). 작곡가 코드는 `composersFromAlbum`이 원본이다
- `feature_list/CLASSIC.json`은 4칸 들여쓰기 형식이다. python json.dump로 통째로 다시 쓰면 전체 diff가 생기니 항목만 덧붙이거나 `"passes"`만 문자열로 바꾼다
- 비Classic으로 저장하면 `co_artists` 키는 payload에서 빠지지만 DB의 기존 값은 남는다. 이름 변경은 남은 값도 함께 바꾸고, AI 소개 생성은 Classic 앨범만 읽는다
- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(`--agent cursor --worktree current --keep-open`)에 넘긴다. TASK.json은 먼저 쓴 뒤에 워커를 띄운다(병렬로 묶지 않는다). 같은 feature 후속은 직전 워커에 `send`로 보낼 수 있다
- 검수는 TASK의 review(codex). 반박·보류 지적은 같은 커밋에 `docs/decisions.tsv`로 남긴다(회고 등급 standard)
- 파이썬 heredoc에 한글이 들어가면 인코딩 오류가 난 적이 있다. 스크립트는 파일로 쓰고(`# -*- coding: utf-8 -*-`) 실행한다
- 프롬프트·채점 로직을 바꿀 때는 최근 DB·폼에 추가된 입력이 프롬프트에 연결돼 있는지 먼저 대조한다. 점수 규칙(`artistTasteScore.ts`, `albumTasteScore.ts`) 상수를 바꾸면 music-studio `scripts/sync-gear.mjs`의 같은 상수도 고친다
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru(My Library). 비파괴 DDL은 실행 후 SQL 전문을 docs/sql/에 저장한다
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023). ALBUM-055의 passes: false는 폐기 항목

## 다음 첫 액션

1. CLASSIC-007 착수 여부는 JW 판단. 하면 `grep -rn "\.artist\b" src/app/albums/stats src/app/insights src/lib/weeklyHot.ts`로 아티스트 집계 지점을 확인하고, Classic 앨범만 `getAlbumArtistNames`(`src/app/albums/utils.ts`)로 대표+추가를 집계하도록 TASK.json(T-218, feature CLASSIC-007)을 쓴다. `ArtistDetailModal`(Insights)은 `buildArtistSummaries` 옵션이 꺼진 상태라는 점에 주의
2. 포지션 맵 프롬프트에 새 스펙 반영은 JW가 "다음에"로 보류
3. 다음 작업은 JW가 새 세션에서 정한다

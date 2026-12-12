# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-11 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- T-201 / STATS-007(Artists·Albums Top 30, 16~30위는 접힘 한 줄 목록 `RankListSection.tsx`): 확인 완료. 아티스트 랭킹은 구분이 음악감독·지휘자·기타인 앨범을 제외한다(앨범 단위)
- T-198~T-200 / STATS-006(Insights Artists 탭, 아티스트 점수 랭킹): 확인 완료(passes true). 점수는 상위 5장 평균 + 보유·청취 가산, 3장 미만 제외
- T-196 / ALBUM-066, T-197 / UX-012: 확인 완료
- T-195 / BUG-018, T-193 / GEAR-029, T-192 / BUG-017: 확인 완료. 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023)
- music-studio 연동: `~/vibe/my/music-studio/scripts/sync-gear.mjs`가 `data/my-taste.md`에 아티스트 점수 랭킹·Genre1/2 청취 랭킹(Playlist 제외)을 쓰고, AGENTS.md·GEMINI.md가 이를 참조하게 했다(0db5a25 이후 후속 커밋)
- 매칭 점수 전체 재채점은 끝났다(JW 확인). 보류: 매칭 맵 1:1 비교
- ALBUM-055의 passes: false는 폐기 항목이라 남은 일이 아니다
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 인사이트 지표는 DB에 저장하지 않고 화면에서 즉석 계산한다. 다른 에이전트가 쓸 값은 music-studio sync 스크립트가 같은 규칙으로 따로 계산한다(점수 상수 복제)
- 아티스트 랭킹 제외 규칙에 artist_type(음악감독·지휘자·기타)을 앨범 단위로 추가했다. music-studio `sync-gear.mjs`에도 같이 반영(d96cd50). 아티스트 단위 제외가 필요하면 대표 구분 값 기준으로 바꾼다
- 아티스트 점수를 앨범 전체 평균 대신 상위 5장 평균으로 바꾼 이유: 앨범 많은 아티스트가 불리해지는 문제(T-200, JW 결정 2026-12-10)
- Supabase Pro 전환 보류 D-023. 간헐 지연은 코드보다 서버(Free Nano 메모리 swap) 쪽이 유력
- 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 일괄 저장하지 않는다
- 모델명 라벨은 항상 표시를 유지한다(D-022)
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 점수 규칙(`src/lib/artistTasteScore.ts`, `albumTasteScore.ts`의 상수)을 바꾸면 music-studio `scripts/sync-gear.mjs`의 같은 상수도 같이 고친다
- 구현은 cursor 워커(--agent cursor --worktree current --keep-open), 검수는 TASK의 review(codex). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- 신규 기능 TASK는 review·reason·origin 필수
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행

## 다음 첫 액션

1. JW에게 다음 작업을 묻는다. (music-studio my-taste.md는 다음 sync 실행 때 새 제외 규칙으로 갱신된다. 이번엔 sync를 돌리지 않았다)
2. 지연이 거슬린다고 하면 액세서리·감상 기록·취향 점수를 이전 값 먼저 보여주고 뒤에서 갱신하는 작업을 제안한다. 느림 조사를 처음부터 다시 하지 않는다(D-023).

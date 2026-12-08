# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-08 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 다음 작업: T-190 / GEAR-063 포지션 맵 개편. TASK.json 작성만 끝났고 구현 전
- 화면 확정안: docs/prototype/position-map/index-v3.html (index.html·index-v2.html은 이전 안)
- 직전 완료: T-187~T-189 리팩터링 묶음(docs/tasks/ 참조)
- 지식 아카이브: 포지션 맵 개편 결정은 구현 완료 시점에 함께 제출한다(아직 미제출)
- 12/5 기준 대기분: 매칭 점수 전체 재채점(JW, 활성 조합 19 × 유선 31). 이후 진행은 headfi_match_cache를 조회해 확인한다
- 보류: 매칭 맵 1:1 비교, ArtistDetailPanel 지연 조회
- 미커밋: docs/prototype/position-map/ (맥미니 로컬에만 있음). 레포가 PUBLIC이고 파일에 기기 보유 목록·평점이 들어 있어 JW 확인 전에는 커밋하지 않는다. .claude/는 커밋 대상 아님

## 핵심 결정 (최근)

- 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 일괄 저장하지 않는다. 12/8 조회에서 유선 66개 중 저장 좌표는 5개(보유중 31개 중 4개)였고, 보유중 31개는 모두 계산 가능했다
- 기존 '기기 선택'(체크한 기기만 표시)은 검색으로 대체, 좌표 삭제 버튼은 제거(자동 계산이라 삭제해도 다시 보임). 전체 새로고침은 유지. 이 셋은 플래너 제안에 JW가 이의 없이 "이대로 구현"한 것
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 구현은 cursor 워커(--agent cursor --worktree current --keep-open), 검수는 TASK의 review(codex). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- GEAR 기존 항목 중 포지션 맵의 '기기 선택' 팝오버·클러스터링을 검증하는 steps는 T-190으로 낡는다. 구현 확인 때 플래너가 문구를 고친다(항목 삭제 금지)
- 같은 화면을 여러 번 다듬는 UI 작업이므로 CONVENTIONS 하네스 예외에 따라 커밋만 하고 푸시는 JW 확인 뒤로 미룰 수 있다
- 모델명 라벨을 항상 표시하므로 겹침이 생길 수 있다. 화면 확인 때 JW에게 확인한다
- 전체 새로고침은 저장 좌표가 있는 기기만 다시 만든다(API 동작, 변경 대상 아님)
- 신규 기능 TASK는 review·reason·origin 필수
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행

## 다음 첫 액션

1. TASK.json(T-190, status todo)을 읽고 cursor 워커를 띄워 구현을 맡긴다. 지시문에 docs/prototype/position-map/index-v3.html을 읽을 문서로 넣는다.
2. 워커 완료 후 diff 검토 → codex 검수 → 플래너 최종 검수 → 커밋.
3. JW에게 개발 서버 주소를 확인하고 GEAR-063 steps 확인을 요청한다.

# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-08 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- T-190 / GEAR-063 포지션 맵 개편: 구현·codex 검수·플래너 검수·커밋 완료. 푸시는 JW 화면 확인 뒤(미푸시 커밋 있음)
- passes는 false. JW 화면 확인 전
- 화면 확정안: docs/prototype/position-map/index-v3.html
- 지식 아카이브: 포지션 맵 개편 결정은 JW 확인·푸시 시점에 제출한다(아직 미제출)
- 12/5 기준 대기분: 매칭 점수 전체 재채점(JW, 활성 조합 19 × 유선 31). 이후 진행은 headfi_match_cache를 조회해 확인한다
- 보류: 매칭 맵 1:1 비교, ArtistDetailPanel 지연 조회
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 일괄 저장하지 않는다
- 기존 '기기 선택'은 검색으로 대체, 좌표 삭제 버튼 제거, 전체 새로고침 유지
- T-190 검수 반박·보류: D-020(새로고침 대상), D-021(좌표 없는 기기 카드)
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 구현은 cursor 워커(--agent cursor --worktree current --keep-open), 검수는 TASK의 review(codex). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- GEAR 기존 항목 중 포지션 맵의 '기기 선택' 팝오버·클러스터링을 검증하는 steps는 T-190으로 낡았다. 구현 확인 때 플래너가 문구를 고친다(항목 삭제 금지)
- 모델명 라벨을 항상 표시해 겹칠 수 있다. 대안은 TASK.json result에 있고 JW 확인 후 결정한다
- 신규 기능 TASK는 review·reason·origin 필수
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행

## 다음 첫 액션

1. JW에게 개발 서버 주소를 확인하고 /headfi/map에서 GEAR-063 steps 확인을 요청한다.
2. 수정 요청이 있으면 새 TASK로 처리한다. 확인되면 푸시, passes 변경, 낡은 GEAR steps 문구 수정.
3. archive-submit으로 포지션 맵 개편 결정을 제출한다.

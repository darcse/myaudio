# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-09 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- T-195 / BUG-018(아이폰 청취 소감 칸의 연락처 자동 완성): T-194는 효과 없음. name에 search를 넣어 재시도, JW 아이폰 확인 전
- T-193 / GEAR-029(구동계 랭킹에 DAP 단독 사용 포함): 확인 완료(passes true)
- T-192 / BUG-017(액세서리·감상 기록·취향 점수 표시 속도): 확인 완료(passes true, JW 지시 2026-12-08). 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023)
- T-190·T-191 / GEAR-063 포지션 맵 개편: 확인 완료
- 매칭 점수 전체 재채점은 끝났다(JW 확인)
- 보류: 매칭 맵 1:1 비교
- ALBUM-055의 passes: false는 폐기 항목이라 남은 일이 아니다
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- Supabase Pro 전환 보류 D-023. 간헐 지연은 코드보다 서버(Free Nano 메모리 swap) 쪽이 유력
- 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 일괄 저장하지 않는다
- 기존 '기기 선택'은 검색으로 대체, 좌표 삭제 버튼 제거, 전체 새로고침 유지(필터 아래줄 오른쪽)
- 모델명 라벨은 항상 표시를 유지한다(D-022)
- T-190 검수 반박·보류: D-020(새로고침 대상), D-021(좌표 없는 기기 카드)
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 구현은 cursor 워커(--agent cursor --worktree current --keep-open), 검수는 TASK의 review(codex). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- 신규 기능 TASK는 review·reason·origin 필수
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행

## 다음 첫 액션

1. BUG-018 아이폰 확인 결과를 받는다. 계속 뜨면 Receiver 라벨 등 주변 글자 영향을 좁혀 본다.
2. 지연이 거슬린다고 하면 액세서리·감상 기록·취향 점수를 이전 값 먼저 보여주고 뒤에서 갱신하는 작업을 제안한다. 느림 조사를 처음부터 다시 하지 않는다(D-023).

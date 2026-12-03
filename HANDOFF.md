# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-163·T-164(GEAR-054) — 헤드폰 모달 매칭 조합을 모델명만('기기1 + 기기2 / gain')으로 표시. DAC·AMP·DAC/AMP·DAP 모달 '매칭 모델'은 '조합 기기(위 작은 글씨) + 리시버(아래 굵게)' 묶음 카드(샘플 B안). 커밋됨, JW 화면 확인 대기
- GEAR-054 passes: false — JW 확인 후 플래너가 true로 변경
- 미커밋 변경: 없음

## 핵심 결정

- 역방향 조회는 src/app/headfi/fetchMatchedHeadphonesForGear.ts 하나로 모으고 4곳(헤드파이 메뉴·대시보드·앨범 통계·헤드파이 사용 통계)이 호출한다
- 조합의 source_id로만 들어간 기기는 매칭 모델에 넣지 않는다(DAP 포함). 삭제된 조합도 포함한다(GEAR-037: 삭제 조합 참조 헤드폰의 매칭 표시 유지)
- 레거시 matching 컬럼 경로는 유지하고 id로 중복 제거한다. 리시버당 카드 1개(pairing_combo_id가 하나뿐), 두 경로에 걸리면 조합 라벨 우선. 레거시 라벨은 현재 기기 모델
- 역방향을 '리시버 단독'이 아니라 '조합+리시버'로 묶은 이유: DAC·AMP 단독으로는 그 리시버와 맞지 않을 수 있다(JW)
- 모달 매칭 라벨(resolvePairingComboLabel)만 줄였다. 조합 관리·매칭맵·청취 이력 라벨은 그대로다

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md를 먼저 읽고, 작업 대상의 docs/specs 파일도 읽는다
- 신규 기능·스키마·이관 TASK는 TASK.json에 review·reason·origin을 넣는다
- 순수 문서 작업은 HARNESS 역할표상 Antigravity 담당이다

## 다음 첫 액션

1. JW에게 GEAR-054 steps 화면 확인 결과를 묻는다. 통과면 feature_list/GEAR.json의 GEAR-054 passes를 true로 바꾸고 grep 확인 후 커밋
2. 실패 항목이 있으면 BUG 항목 추가 후 새 TASK

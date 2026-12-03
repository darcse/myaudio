# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-162 — CONVENTIONS.md(601줄)를 195줄 핵심 규칙 + docs/specs/*.md 5개(album, player, headfi, dashboard-insights, ui)로 분할. 원본 줄별 행선지 대조표는 docs/reports/T-162-conventions-split.md
- 미커밋 변경: 없음

## 핵심 결정

- 화면·기능 스펙은 docs/specs/로 옮기고, 여러 화면에 걸친 규칙만 CONVENTIONS.md '## 핵심 불변 규칙'에 둔다. 같은 규칙을 두 곳에 쓰지 않는다
- 에이전트가 스펙 파일을 놓치지 않도록 CONVENTIONS.md '## 스펙 문서' 표(작업 대상 → 파일)를 두고, 플래너가 TASK.json context에 읽을 스펙 파일을 적는다
- 정리하며 고친 내용: 채팅 답변 오염 삭제(재생바·앨범 삭제 규칙 2줄은 player.md로 보존), Favorite 점수 +3(코드 기준)으로 통일, 랜덤 추천 규칙은 ALBUM-037 방식으로 단일화, 낡은 'Recharts 대신 SVG' 규칙 삭제(레이더·Library 탭 모두 recharts 사용)
- 폴더 구조 절은 삭제(코드로 확인 가능)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md를 먼저 읽고, 작업 대상의 docs/specs 파일도 읽는다
- 신규 기능·스키마·이관 TASK는 TASK.json에 review·reason·origin을 넣는다
- 순수 문서 작업은 HARNESS 역할표상 Antigravity 담당이다. 다른 워커를 쓰면 시작 시 JW에게 알린다
- 규칙에 '왜'가 붙은 문장(되돌린 이유, 버그 이력)은 분할·정리 시 지우지 않는다

## 다음 첫 액션

1. JW에게 다음 작업을 묻는다
2. 새 TASK를 쓸 때 CONVENTIONS.md '## 스펙 문서' 표에서 해당 스펙 파일을 찾아 context에 적는다

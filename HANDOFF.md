# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-04 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: GEAR-056 매칭 맵 개편(T-168~T-174), passes true. TASK.json은 T-174(done) 그대로
- 다음 작업(미착수, 논의 중): DAC·AMP·DAP 등록 폼에 출력 수치 계산 기능 추가 — GEAR-057로 등록 예정, feature_list·TASK 아직 없음
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 다음 작업 맥락 (출력 수치 계산기)

- 기존 필드(DAC·AMP·DAC/AMP·DAP 공통, 라벨은 src/app/headfi/dacAmpSpec.ts HEADFI_DAC_AMP_LABELS):
  - 정합 임피던스 (Rk) → DB `output_impedance`(Ω)
  - Vrms@32Ω → DB `vrms_bal`(V), Vrms@300Ω → DB `vrms_single`(V) — 컬럼명은 예전 BAL/Single 시절 이름(GEAR 이력 참고)
- 폼 위치: src/app/headfi/_components/HeadfiFormDacAmpSection.tsx, HeadfiFormDapSection.tsx, 입력칸은 HeadfiFormSharedFields.tsx의 HeadfiFormVrmsField
- 이 값들은 포지션맵·매칭 점수 Gemini 프롬프트에도 들어간다(formatDacAmpSpecsForPrompt)
- 플래너가 JW에게 제안한 계산:
  - ① mW@부하 → Vrms: V = √(P[W] × R). 예 1000mW@32Ω → 5.66V, 300mW@300Ω → 9.49V (정확)
  - ② 무부하 전압 + Zout → 부하 전압: V = Voc × RL/(RL+Zout) (추정 — 저부하는 전류 한계로 과대 추정 가능, '추정' 표시 권장)
  - ③ Rk 참고 표시: 1/8 법칙, 권장 리시버 임피던스 8×Rk Ω 이상
- JW 답을 받아야 할 질문(아직 미답):
  1. 범위: ①만 / ①+②(추정 표시) — 플래너 추천 ①+②
  2. 입력 방식: A 각 Vrms 칸 옆 '계산' 팝오버(부하 32/300 미리 채움, mW 입력 → V 채움) / B 폼 하단 계산기 영역 — 추천 A
  3. 밸런스·싱글 중 어느 출력을 @32/@300 칸에 넣어 왔는지(기준을 안내 문구에 반영)
  4. '정합 임피던스(Rk)'가 앰프 출력 임피던스를 뜻하는지(맞으면 ③ 추가 가능)
  5. 원문 스펙('1000mW@32Ω') 저장 여부 — 추천: 저장 안 함, 스키마 변경 없음
- JW는 시각 결정 전에 HTML 샘플을 원할 수 있다(A/B 계산기 모양)

## 핵심 결정 (최근)

- 매칭 맵: 헤드폰|이어폰|조합 탭 카드 + 평균 순위 패널(A안) + 2패널 점수 모달. 채점은 기존 AI 프로세스, 수동 입력 없음. 상세는 feature_list/GEAR.json GEAR-056, docs/decisions.tsv D-003~D-005
- 매칭맵 데이터 원본(다른 앱 참고용): headfi_match_cache + headfi_combos + headfi(pairing_combo_id·status2)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs/headfi.md도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 이번 작업은 신규 기능이라 review codex 권장
- 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인한다(같은 병렬 호출로 묶다가 두 번 사고)
- 계산 로직은 순수 함수(예: src/app/headfi/dacAmpSpec.ts 또는 새 유틸)로 두고 폼은 호출만

## 다음 첫 액션

1. 세션 시작 절차 후 JW에게 위 질문 1~5 답을 받는다(필요하면 계산기 A/B HTML 샘플 먼저)
2. feature_list/GEAR.json에 GEAR-057 추가 → TASK.json을 docs/tasks/T-174.json으로 보관 → T-175 작성 → Cursor 워커(새 feature라 새로 띄움, --worktree current --keep-open)

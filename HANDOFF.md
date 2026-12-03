# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-176 GEAR-058 헤드폰·이어폰 감도 단위 자동 환산(dB SPL/V ↔ dB/mW) 구현·codex 검수·커밋. passes는 JW 브라우저 확인 대기(false)
- 그 전: T-175 GEAR-057 출력 수치 계산기 passes true
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 계산기 = JW 스프레드시트 이식. 입력 P32·Phigh·Rhigh, 출력 Rk·Vrms@32·Vrms@300·구동방식/등급. 수식·경계값은 feature_list/GEAR.json GEAR-057
- Rk는 앰프 출력 임피던스가 아니라 전류·전압 한계 교차 부하(Vmax/Imax). 1/8 법칙 안내는 넣지 않는다
- 원문(P32 등) 저장 안 함, 스키마 변경 없음. 계산기 입력은 폼 로컬 state
- 판정은 소수 2자리 반올림 값 기준
- Source 카테고리도 DAC/AMP 폼을 공유하므로 계산기 노출 유지(docs/decisions.tsv D-006)
- DAP 폼·상세에 구동방식/등급 추가, DAP 저장에 amp_type 포함(actions.ts)
- 기존 데이터: M23·M33 R2R·ZEN DAC 3 amp_type 보정(docs/sql/261203_T-175.sql). Go Link·TA-66은 수치 부족으로 그대로
- 매칭 맵(GEAR-056): 탭 카드 + 평균 순위 패널, 상세는 docs/decisions.tsv D-003~D-005
- 감도 환산: dB SPL/V = dB/mW + 10·log10(1000/Z), 계산 칸만 정수 반올림, 임피던스 변경 시 마지막 입력 감도 기준(로컬 state, 카테고리 전환 시 db1로 초기화 — D-007). src/app/headfi/sensitivityUnit.ts

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs/headfi.md도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수
- 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인한다
- Fosi DS2·SK02는 Vrms@300 < Vrms@32로 시트 수식과 다른 출처 값. 계산기로 다시 넣으면 값이 바뀔 수 있음

## 다음 첫 액션

1. JW에게 GEAR-058 steps 브라우저 확인 결과를 받는다(유선 헤드폰 폼, Z 40 + dB/mW 98 → 112)
2. 통과면 feature_list/GEAR.json GEAR-058 passes true → grep 확인 → 커밋·푸시. 실패면 BUG 추가 후 새 TASK

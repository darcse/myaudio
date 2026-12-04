# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-04 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-178 GEAR-060 매칭 맵 채점 변별력 개선(Gemini 3.8 flash 전환·루브릭·상한 규칙·responseSchema·DAC/AMP 성향 입력+AI 초안·점수색 구간) 구현·codex 검수·커밋. passes는 JW 확인 대기(false)
- 남은 일: headfi_match_cache 전체 삭제(523건, 옛 기준 점수) — JW 확인 후 플래너가 SQL 실행, docs/sql/에 전문 저장
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 채점 모델: GEMINI_MATCH_SCORE_MODEL(기본 gemini-3.8-flash, temperature 0, thinkingLevel LOW — MINIMAL은 400). 다른 Gemini 기능은 flash-lite 유지. OpenAI 채점은 "한번 써보자"였을 뿐이라 제거(openaiArtistBio는 유지)
- 2027-01-01부터 gemini-4-hydrogen으로 교체(D-011, 1월부터 비용 동일). 구글 캘린더 1/1 10:00 알림 등록. 교체 시 캐시 다시 비우고 재채점 → 전체 재채점은 1월에 한 번만, 지금은 조합 2~3개로 분포만 확인
- 루브릭: 무난=75 기준, 90+는 근거 필요. 상한 ① 평판형·150Ω+ 후보 × 직결 단 '저전력 효율형' 또는 Vrms(밸런스)<2V → drive≤82 ② 밝음 중복 synergy≤82 ③ 고감도 저임피던스 이어폰 × '광대역 전력형' drive -5~-10
- 응답 스키마 cons→pros→점수→comment(근거 먼저). cons/pros는 저장 안 함
- DAC/AMP 계열(DAC·AMP·DAC/AMP·DAP·Source) 성향은 JW 직접 입력 + AI 초안(저장은 사용자). 25대 모두 비어 있어 synergy 변별력의 핵심
- 점수색 270/255/235/210, 평균 막대 180~270 — 추정치. 재채점 분포 보고 재조정

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs/headfi.md도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- 채점: src/lib/geminiHeadfiMatchScore.ts(analyzeHeadfiMatchScore·성향 초안), 프롬프트 재료 src/lib/headfiMatchScore.ts, API src/app/api/headfi-match-score/route.ts·headfi-trait-draft/route.ts
- 성향 입력 UI: src/app/headfi/_components/HeadfiFormDacAmpTraits.tsx·HeadfiFormTraitInputs.tsx

## 다음 첫 액션

1. JW 확인 받고 `delete from headfi_match_cache;` 실행 → docs/sql/261204_T-178.sql 저장·커밋
2. JW가 DAC/AMP 성향 입력(AI 초안) 후 매칭 맵에서 조합 2~3개 재채점 → 점수 분포 SQL로 확인, 색 구간 재조정 필요 여부 판단
3. GEAR-060 steps 확인 결과로 passes 갱신

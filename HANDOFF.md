# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-04 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-183 GEAR-062 노트 기반 외부 리뷰 요약 + AI 분석에 '확인되지 않은 항목' 전달 + 청음 평가 탭 글자 확대. 커밋·푸시 완료, JW 브라우저 확인 대기(passes false)
- 일괄 스크립트로 보유 유선 HP/IEM 31대 외부 리뷰를 노트 기반으로 재생성 완료(OK 31 / FAIL 0, ai_review_origin='note', 출처 최소 8건, 인용번호·URL 누출 0)
- T-184: AI 분석 일괄 스크립트(scripts/headfi-sound-analysis-batch.ts, 입력은 src/lib/headfiSoundAnalysisInput.ts로 API와 공용)로 31대 재생성 완료(OK 31). AI 분석 본문 글자는 외부 리뷰와 같은 text-sm
- 매칭 점수 전체 재채점 진행 예정(JW, 오늘): 활성 조합 19 × 유선 31. 매칭 평가 화면 조합별 점수 목록의 일괄 다시 채점(force)으로 덮어쓰기 — 캐시 삭제 불필요. 현재 캐시 62행(조합 2개)
- GEAR-061 노트 적재: 보유 기기 노트 46개(무선·스피커·범용 Source 19대는 노트 없음)
- 뮤직스튜디오용 update_headfi_traits(p_token, p_id, p_patch) RPC: 성향 4축만 수정(-2~2·null), 값 변경 시 해당 기기 매칭 캐시 삭제. SQL docs/sql/261204_studio-headfi-traits.sql
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 외부 리뷰: 노트가 있으면 노트만 사용(웹 검색과 합치지 않음 — 비용·모델명 혼입 위험). 노트 없으면 기존 Gemini 검색. 모델 gemini-3.8-flash(GEMINI_REVIEW_NOTE_MODEL), temperature 0, thinking LOW, maxOutputTokens 4096
- 노트 요약 입력은 한줄 요약·소리 성향·국내외 평가·장점과 주의점·맞는 사용자·결론 절만. 주요 사양은 DB 확정 사실과 충돌 방지로 제외
- 노트 기반 일괄 재생성은 스크립트로만 허용(scripts/headfi-review-from-notes.ts, 실행: ./node_modules/.bin/tsx --env-file=.env.local scripts/headfi-review-from-notes.ts [--dry-run] [--ids=8,14]). npx tsx는 rtk 훅 때문에 npm 스크립트로 오인됨
- headfi.ai_review_origin('note'|'search') 컬럼 추가(docs/sql/261204_T-183.sql)
- 채점 모델: GEMINI_MATCH_SCORE_MODEL(기본 gemini-3.8-flash). 2027-01-01부터 gemini-4-hydrogen으로 교체(D-011), 교체 시 캐시 비우고 재채점
- 루브릭: 무난=75 기준, 90+는 근거 필요. 상한 규칙은 docs/specs/headfi.md
- DAC/AMP 계열 성향은 보유 25대 모두 입력 완료(UP PLAY 기타 제외)
- 노트는 headfi 컬럼이 아닌 별도 테이블 headfi_notes. 옵시디안 삭제는 DB에 반영 안 됨(삭제 RPC 없음)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs/headfi.md도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- Supabase MCP는 delete가 들어간 SQL(함수 본문 포함)을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행
- 노트 Sources 형식이 '[n] URL — 설명', 'n. URL', '- [n] 설명 — URL', '[n] 설명. URL' 등으로 섞여 있음. 파서는 src/lib/headfiNotes.ts extractSourcesFromNote
- 노트 파싱·조회: src/lib/headfiNotes.ts / 요약: src/lib/gemini.ts summarizeHeadfiReviewFromNote / API: src/app/api/headfi-review-summary·headfi-sound-analysis
- 채점: src/lib/geminiHeadfiMatchScore.ts, 프롬프트 재료 src/lib/headfiMatchScore.ts

## 다음 첫 액션

1. 매칭 재채점 결과 분포를 확인한다(점수색 270/255/235/210 재조정 여부). JW 브라우저 확인 결과도 받는다(GEAR-062 steps: HD600 외부 리뷰 '노트 기반' 배지, 노트 없는 기기 웹 검색, AI 분석 재생성 시 미확인 항목 단정 안 함, 청음 평가 탭 글자 크기). 통과 시 GEAR-062 passes true 후 커밋
2. 그 뒤 다음 작업은 JW에게 묻는다(보류: 매칭 맵 1:1 비교)
3. Antigravity 브라우저 위임은 필요 시 JW에게 먼저 묻는다(메모리)

# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-04 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-178 GEAR-060 채점 개선 커밋, 캐시 전체 삭제(docs/sql/261204_T-178.sql), T-179 점수 색 구간 270/260/245/225 + C안 토큰 색(골드→버건디→흐린 버건디) 커밋. passes true
- JW 성향 12대 반영(docs/sql/261204_T-179-traits.sql) 후 재채점: 밝은 체인(ZEN Air DAC 2+GIGAS 1)은 어두운 헤드폰이, 따뜻한 체인(ZEN DAC 3+CAN 3)은 밝은 헤드폰이 synergy 상위 — 성향 반영 확인, synergy 루브릭 보강 불필요
- T-180 GEAR-038 마스터 페어링 +20 가산점 폐지, M 배지만 유지, 정렬·평균 모두 원점수(D-012). GEAR-038 passes false로 되돌림
- GEAR-061 헤르메스 옵시디안 기기 노트 적재 완료(passes true). headfi_notes + upsert_headfi_note·list_headfi_notes RPC(studio_access 토큰 = 뮤직스튜디오 ALBUM_META_TOKEN 값). 노트 8개 적재, 수정 재적재 확인. SQL docs/sql/261204_studio-headfi-notes.sql 보유 기기 노트 46개 적재 완료(무선·스피커·범용 Source 19대는 노트 없음)
- 뮤직스튜디오용 update_headfi_traits(p_token, p_id, p_patch) RPC 추가: 성향 4축만 수정(-2~2·null), 값 변경 시 해당 기기 매칭 캐시 삭제. SQL docs/sql/261204_studio-headfi-traits.sql (delete 포함이라 Orca에서 거절 → JW가 SQL Editor 실행)
- 보류: 매칭 맵 1:1 비교, 노트 활용 방안(JW가 보유 기기 노트를 다 쓴 뒤 결정)
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 채점 모델: GEMINI_MATCH_SCORE_MODEL(기본 gemini-3.8-flash, temperature 0, thinkingLevel LOW — MINIMAL은 400). 다른 Gemini 기능은 flash-lite 유지. OpenAI 채점은 "한번 써보자"였을 뿐이라 제거(openaiArtistBio는 유지)
- 2027-01-01부터 gemini-4-hydrogen으로 교체(D-011, 1월부터 비용 동일). 구글 캘린더 1/1 10:00 알림 등록. 교체 시 캐시 다시 비우고 재채점 → 전체 재채점은 1월에 한 번만, 지금은 조합 2~3개로 분포만 확인
- 루브릭: 무난=75 기준, 90+는 근거 필요. 상한 ① 평판형·150Ω+ 후보 × 직결 단 '저전력 효율형' 또는 Vrms(밸런스)<2V → drive≤82 ② 밝음 중복 synergy≤82 ③ 고감도 저임피던스 이어폰 × '광대역 전력형' drive -5~-10
- 응답 스키마 cons→pros→점수→comment(근거 먼저). cons/pros는 저장 안 함
- DAC/AMP 계열(DAC·AMP·DAC/AMP·DAP·Source) 성향은 JW 직접 입력 + AI 초안(저장은 사용자). 보유 25대 모두 입력 완료(UP PLAY 기타 제외). 뮤직스튜디오도 RPC로 수정 가능
- 점수색 270/255/235/210, 평균 막대 180~270 — 추정치. 재채점 분포 보고 재조정
- 노트는 headfi 컬럼이 아닌 별도 테이블(headfi select('*') 9곳 부담 회피), 원문 그대로 저장·가공은 myaudio 쪽. 앱 코드는 아직 headfi_notes를 읽지 않음. 옵시디안 삭제는 DB에 반영 안 됨(삭제 RPC 없음, 필요 시 추가)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs/headfi.md도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- 채점: src/lib/geminiHeadfiMatchScore.ts(analyzeHeadfiMatchScore·성향 초안), 프롬프트 재료 src/lib/headfiMatchScore.ts, API src/app/api/headfi-match-score/route.ts·headfi-trait-draft/route.ts
- 성향 입력 UI: src/app/headfi/_components/HeadfiFormDacAmpTraits.tsx·HeadfiFormTraitInputs.tsx

## 다음 첫 액션

1. 다음 작업은 JW에게 묻는다(보류: 매칭 맵 1:1 비교, 노트 활용)
2. 노트 활용 후보: ai_review_summary(1500자 상한, AI 분석·매칭·추천 앨범·포지션 라벨로 전파, HP는 매칭 캐시 무효화) / DAC·AMP 성향 초안(headfi-trait-draft) 입력 / 스펙 표
3. Antigravity 브라우저 위임은 필요 시 JW에게 먼저 묻는다(메모리)

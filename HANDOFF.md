# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-05 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-185 ALBUM-064 아티스트 노트 버튼·모달. 커밋·푸시 완료, JW 브라우저 확인 대기(passes false). 확인 대상은 cephalo 아티스트 상세의 '노트' 버튼과 노트 모달(steps는 feature_list/ALBUM.json ALBUM-064)
- artist_notes 테이블·RPC 적용 완료(docs/sql/261205_T-185.sql). cephalo 1행은 헤르메스 토큰이 없어 service role 스크립트로 직접 적재했다. 다른 아티스트는 아직 없다
- 이전 작업 대기분: GEAR-062(T-183·T-184) JW 브라우저 확인 결과, 매칭 점수 전체 재채점(JW, 활성 조합 19 × 유선 31, 매칭 평가 화면 일괄 다시 채점 force) 결과 분포 확인
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 아티스트 노트는 기존 AI 소개를 건드리지 않고 소개 머리줄의 '노트' 버튼 → 별도 모달로 보인다. 노트가 없거나 작곡가 뷰면 버튼이 없다
- 노트는 status가 reviewed인 것만 올린다. RPC가 p_status != 'reviewed'를 거절한다. 현재 reviewed는 cephalo·Black Sabbath뿐이고 마이오디오 앨범에 있는 건 cephalo(3장)뿐이다
- 매칭은 artist_notes.match_keys(이름·한글명·별칭 lower(trim))와 아티스트명 비교. 노트 파싱은 src/lib/artistNotes.ts, 모달은 ArtistNoteModal.tsx, 버튼은 ArtistBioSection.tsx
- 모달 표시: 요약·개요·활동 연혁·멤버·장르·디스코그래피·출처 링크. 메모·연결된 앨범 임베드는 숨기고 위키링크·span·[n] 인용번호는 정리한다
- 노트가 reviewed에서 draft로 되돌아가도 DB에서 지우지 않는다(삭제 RPC 없음). 필요하면 JW 요청 때만 처리
- 노트 기반 외부 리뷰·AI 분석 결정(T-183·T-184)은 docs/specs/headfi.md와 docs/tasks/T-183·T-184.json 참조. 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012
- 워커는 기본 방식(--agent cursor --worktree current --keep-open)으로 띄운다. 터미널 pane·--terminal 방식은 신뢰·승인 프롬프트를 JW가 눌러야 해서 폐기(메모리 반영)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs 파일도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 My Library(egxhkexlowgnexwstmru)
- artist_notes RLS는 authenticated select만이라 비로그인에서는 노트 버튼이 안 뜬다. 비로그인에도 보이게 하려면 anon select 정책 SQL이 필요(JW 결정 대기)
- 헤르메스의 upsert_artist_note 호출은 아직 실제로 시험되지 않았다(토큰·reviewed 거절 경로). 첫 적재 때 확인한다
- Codex는 2026-12-05에 사용량 한도에 걸렸다(14:35 KST 해제). 검수는 antigravity로 대체했고 T-185 result에 기록했다
- 노트 파서는 출처가 '[n] 제목 | 매체 | URL' 형식이라고 가정한다(노트 16개 73줄 모두 해당). 헤드파이 노트 Sources 형식은 별개(src/lib/headfiNotes.ts)
- tsx는 npx가 아니라 ./node_modules/.bin/tsx --env-file=.env.local 로 실행(rtk 훅이 npx tsx를 npm 스크립트로 오인)

## 다음 첫 액션

1. JW 브라우저 확인 결과를 받는다. cephalo 아티스트 상세에서 노트 버튼·모달(## 표기 없음, 출처 링크, 모달만 닫힘)이 통과하면 ALBUM-064 passes true로 바꾸고 파일을 다시 읽어 확인한 뒤 커밋·푸시
2. 로그인 없이 보는 경우가 있는지 JW에게 확인하고, 필요하면 artist_notes anon select 정책 SQL을 docs/sql에 저장하고 실행
3. 헤르메스가 upsert_artist_note로 다른 reviewed 노트를 적재하도록 안내한다(인자: p_token, p_slug, p_content, p_match_names[], p_status='reviewed', p_note_path, p_note_updated)
4. 매칭 재채점 결과 분포와 GEAR-062 확인 결과를 받은 뒤 다음 작업은 JW에게 묻는다

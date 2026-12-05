# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-05 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-185 ALBUM-064 아티스트 노트 버튼·모달(passes true). T-186 ALBUM-065 후보 조회 RPC list_artist_candidates(docs/sql/261205_T-186.sql) — 봇(으나·엄지·신비)의 후보 제시, reviewed 적재, 수정 재적재, draft 미적재까지 확인되어 passes true
- artist_notes 8행: blankenberge, cephalo, cocteau-twins, deafheaven, for-tracy-hyde, my-bloody-valentine, nirvana, seiko-oomori. 전부 vault 파일과 길이·md5 일치(12/5). vault의 reviewed 중 마이오디오 DB에 아티스트가 없는 8건(Bauhaus·Black Sabbath·Blur·Pavement·R.E.M·Ramones·Slint·The Beatles)은 적재 대상 아님
- GEAR-062(T-183·T-184)는 JW 확인 통과로 passes true. 대기분: 매칭 점수 전체 재채점(JW, 활성 조합 19 × 유선 31, 매칭 평가 화면 일괄 다시 채점 force). 12/5 14시 기준 5개 조합 완료(155행)
- 보류: 매칭 맵 1:1 비교
- 미커밋 변경: 없음

## 핵심 결정 (최근)

- 아티스트 노트는 기존 AI 소개를 건드리지 않고 소개 머리줄의 '노트' 버튼 → 별도 모달로 보인다. 노트가 없거나 작곡가 뷰면 버튼이 없다
- 노트는 status가 reviewed인 것만 올린다. RPC가 p_status != 'reviewed'를 거절한다. 현재 reviewed는 cephalo·Black Sabbath뿐이고 마이오디오 앨범에 있는 건 cephalo(3장)뿐이다
- 매칭은 artist_notes.match_keys(이름·한글명·별칭 lower(trim))와 아티스트명 비교. 노트 파싱은 src/lib/artistNotes.ts, 모달은 ArtistNoteModal.tsx, 버튼은 ArtistBioSection.tsx
- 모달 표시: 요약·개요·활동 연혁·멤버·장르·디스코그래피·출처 링크. 메모·연결된 앨범 임베드는 숨기고 위키링크·span·[n] 인용번호는 정리한다
- 헤르메스 운용(D-017·D-018): 후보는 list_artist_candidates로 읽고 JW 승인 후 작업, reviewed인 노트만 노트 단위로 upsert, 이미 올라간 노트는 reviewed일 때만 갱신·draft는 그대로, 옵시디안에서 삭제돼도 DB 행은 둔다(삭제 RPC 없음). 아티스트 노트만 대상, 앨범 노트는 별도 작업
- artist_notes 매칭은 DB 표기와 한 글자라도 다르면 버튼이 안 뜬다. p_match_names에 마이오디오 정확한 표기(예: Blankenberge, 끝 e)를 넣는다
- 노트 기반 외부 리뷰·AI 분석 결정(T-183·T-184)은 docs/specs/headfi.md와 docs/tasks/T-183·T-184.json 참조. 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012
- 워커는 기본 방식(--agent cursor --worktree current --keep-open)으로 띄운다. 터미널 pane·--terminal 방식은 신뢰·승인 프롬프트를 JW가 눌러야 해서 폐기(메모리 반영)

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs 파일도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 My Library(egxhkexlowgnexwstmru)
- artist_notes는 로그인 사용자에게만 보인다(authenticated select만, anon 정책 추가 안 함, D-015)
- D-016(전체 보류)은 D-017로 대체됐다. 토큰·list_artist_candidates 정상 호출은 확인됐고, RPC의 reviewed 외 status 거절 경로만 실호출로 시험하지 않았다(스크립트가 draft를 먼저 SKIP)
- 헤르메스 적재는 ~/.hermes의 artist_upsert.py(본체·euna·umji·sinbi 4곳 동일)로만 한다. 노트 name_en·name_ko·aliases가 DB artist·name_alt와 일치해야 매칭되고, 옵시디안 속성 화면에서 속성 하나만 고쳐도 프론트매터가 블록 목록(`  - 항목`)으로 다시 쓰이는데(Seiko Oomori에서 발생), 12/5에 artist_upsert.py가 블록 목록도 읽도록 고쳤다. 읽을 수 없는 형식은 'frontmatter format not supported (키)'로 멈춘다
- 봇 SOUL.md의 의견 요청 규칙에 '아티스트 노트 후보' 예외 문장이 있어야 후보 흐름이 켜진다(12/5 반영)
- Codex는 2026-12-05에 사용량 한도에 걸렸다(14:35 KST 해제). 검수는 antigravity로 대체했고 T-185 result에 기록했다
- 노트 파서는 출처가 '[n] 제목 | 매체 | URL' 형식이라고 가정한다(노트 16개 73줄 모두 해당). 헤드파이 노트 Sources 형식은 별개(src/lib/headfiNotes.ts)
- tsx는 npx가 아니라 ./node_modules/.bin/tsx --env-file=.env.local 로 실행(rtk 훅이 npx tsx를 npm 스크립트로 오인)

## 다음 첫 액션

1. JW가 새 아티스트 노트를 요청하면(봇에게 "아티스트 노트 후보 줘") 후보 표→JW 선택→draft→reviewed→artist_upsert.py 적재 순으로 가고, 적재 뒤 artist_notes를 vault와 길이·md5로 대조한다.
2. 재채점이 19개 조합까지 끝나면 headfi_match_cache 분포를 다시 본다. 5개 조합 기준: 평균 246.9, 범위 203~279, 조합 평균 239.8~256.6, 구간 비율 골드(270+) 9%·260대 15%·245대 35%·225대 29%·225 미만 12%. 점수색은 코드 기준 270/260/245/225(matchMapScoreUi.tsx)이고 재조정 필요 없어 보임. 조회는 읽기 전용 SQL(drive+synergy+genre)
3. 그 뒤 다음 작업은 JW에게 묻는다(보류: 매칭 맵 1:1 비교)

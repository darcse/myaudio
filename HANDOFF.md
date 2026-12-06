# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-06 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: simplify 검수에서 나온 리팩터링 묶음 T-187·T-188·T-189와 검수 반영 커밋(43d53b1). 동작 변경 없는 정리이며 feature passes 변동 없음. 세부는 docs/tasks/T-187~T-189.json
  - T-187: 노트 Sources 파서를 src/lib/markdownNotes.ts로 통합, 리뷰 생성 파이프라인을 src/lib/headfiReviewFromNote.ts로 공용화(route note 분기와 scripts/headfi-review-from-notes.ts가 공유)
  - T-188: 헤드파이 배치 스크립트 공용 모듈 scripts/lib/headfiBatch.ts 추출
  - T-189: 헤드파이 노트·행 조회 Promise.all 병렬화, 노트 synced_at 조회는 리뷰 탭이 보일 때만, 배치 입력 재사용
- 12/5 완료분(참고): ALBUM-064 아티스트 노트 버튼·모달, ALBUM-065 후보 조회 RPC list_artist_candidates(docs/sql/261205_T-186.sql), GEAR-062(T-183·T-184) 모두 passes true
- artist_notes는 12/5 기준 8행(blankenberge, cephalo, cocteau-twins, deafheaven, for-tracy-hyde, my-bloody-valentine, nirvana, seiko-oomori), vault와 길이·md5 일치. 이후 적재 여부는 DB를 직접 조회해 확인한다
- 12/5 기준 대기분: 매칭 점수 전체 재채점(JW, 활성 조합 19 × 유선 31, 매칭 평가 화면 일괄 다시 채점 force). 12/5 14시에 5개 조합 완료. 이후 진행은 미확인이니 headfi_match_cache를 조회해서 확인한다
- 보류: 매칭 맵 1:1 비교, ArtistDetailPanel 지연 조회(T-189 후속 보류)
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 아티스트 노트는 기존 AI 소개를 건드리지 않고 소개 머리줄의 '노트' 버튼 → 별도 모달. 노트가 없거나 작곡가 뷰면 버튼이 없다
- 노트는 status가 reviewed인 것만 올린다. RPC가 p_status != 'reviewed'를 거절한다
- 매칭은 artist_notes.match_keys(이름·한글명·별칭 lower(trim))와 아티스트명 비교. 노트 파싱은 src/lib/artistNotes.ts, 모달은 ArtistNoteModal.tsx, 버튼은 ArtistBioSection.tsx
- 헤르메스 운용(D-017·D-018): 후보는 list_artist_candidates로 읽고 JW 승인 후 작업, reviewed인 노트만 노트 단위로 upsert, 이미 올라간 노트는 reviewed일 때만 갱신·draft는 그대로, 옵시디안에서 삭제돼도 DB 행은 둔다. 아티스트 노트만 대상, 앨범 노트는 별도 작업
- artist_notes 매칭은 DB 표기와 한 글자라도 다르면 버튼이 안 뜬다. p_match_names에 마이오디오 정확한 표기를 넣는다
- D-019(보류): 통합 파서가 헤드파이 출처 줄에서도 URL 정규식에서 '|'를 제외하고 제목의 '|'를 공백으로 바꾼다. headfi_notes에 '|' 포함 URL·줄이 0건이라 분기 없이 둔다. 발생하면 옵션으로 분리
- 노트 기반 외부 리뷰·AI 분석 결정(T-183·T-184)은 docs/specs/headfi.md와 docs/tasks/T-183·T-184.json 참조. 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012
- 워커는 기본 방식(--agent cursor --worktree current --keep-open)으로 띄운다. 터미널 pane·--terminal 방식은 폐기

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md 먼저, 작업 대상의 docs/specs 파일도 읽는다
- 신규 기능 TASK는 review·reason·origin 필수. 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 My Library(egxhkexlowgnexwstmru)
- artist_notes는 로그인 사용자에게만 보인다(authenticated select만, anon 정책 추가 안 함, D-015)
- 헤르메스 적재는 ~/.hermes의 artist_upsert.py(본체·euna·umji·sinbi 4곳 동일)로만 한다. 노트 name_en·name_ko·aliases가 DB artist·name_alt와 일치해야 매칭된다. 프론트매터가 블록 목록으로 다시 쓰인 형식도 읽도록 12/5에 고쳤고, 읽을 수 없는 형식은 'frontmatter format not supported (키)'로 멈춘다
- 봇 SOUL.md의 의견 요청 규칙에 '아티스트 노트 후보' 예외 문장이 있어야 후보 흐름이 켜진다
- 노트 파서는 출처가 '[n] 제목 | 매체 | URL' 형식이라고 가정한다. 헤드파이 노트 Sources도 이제 같은 파서(markdownNotes.ts extractNoteSources)를 쓴다
- 배치 스크립트(scripts/headfi-*.ts)는 환경변수·AI API가 필요해 T-188·T-189에서 실제 실행(--dry-run 포함)을 검증하지 못했다. 다음에 돌릴 때 먼저 --dry-run으로 확인한다
- Codex는 사용량 한도에 걸릴 수 있다(12/5 사례). 걸리면 검수를 antigravity로 대체하고 result에 기록한다
- tsx는 npx가 아니라 ./node_modules/.bin/tsx --env-file=.env.local 로 실행(rtk 훅이 npx tsx를 npm 스크립트로 오인)

## 다음 첫 액션

1. 새 작업이 TASK.json에 없으니 JW에게 다음 작업을 묻는다(TASK.json은 T-189 done 상태).
2. JW가 새 아티스트 노트를 요청하면 후보 표→JW 선택→draft→reviewed→artist_upsert.py 적재 순으로 가고, 적재 뒤 artist_notes를 vault와 길이·md5로 대조한다.
3. 재채점이 남아 있다면 headfi_match_cache로 진행도를 먼저 조회한다. 5개 조합 기준(12/5): 평균 246.9, 범위 203~279, 점수색 기준 270/260/245/225(matchMapScoreUi.tsx)는 재조정 필요 없어 보였다

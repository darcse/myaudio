# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-12 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- T-202·T-203 / GEAR-064(DAC·DAC/AMP·AMP·DAP·Source 등록 스펙 확장): 확인 완료(passes true). T-202가 기능, T-203이 입력 항목 순서 재배치다
- 새 DB 컬럼 `headfi.p32_mw`·`phigh_mw`·`rhigh_ohm`·`spec_detail`(jsonb)은 이미 적용됨(docs/sql/261212_T-202.sql). 코드는 `src/app/headfi/`(dacAmpSpec.ts, _components/HeadfiFormDacAmpSpecBlock.tsx 등)
- 새 스펙 값(출력 SE/BAL·토폴로지·출력 임피던스·게인)은 입력·저장·상세 표시까지만 됐다. 매칭 점수·AI 프롬프트·포지션 API·music-studio sync는 아직 읽지 않는다(JW가 다음에 할 예정)
- T-201 / STATS-007, T-198~T-200 / STATS-006, T-196 / ALBUM-066, T-197 / UX-012, T-195 / BUG-018, T-193 / GEAR-029, T-192 / BUG-017: 모두 확인 완료
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023)
- ALBUM-055의 passes: false는 폐기 항목이라 남은 일이 아니다
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 새 스펙은 JSONB 한 컬럼(`spec_detail`)에, P32·Phigh·Rhigh는 숫자 컬럼 3개에 둔다. Rk·Vrms·구동방식은 기존 컬럼(`output_impedance`·`vrms_bal`=Vrms@32·`vrms_single`=Vrms@300·`amp_type`)을 유지한다
- `output_impedance`는 Rk(정합 임피던스)다. 새 '출력 임피던스'는 `spec_detail.output_z`로 별개 값이다
- 토폴로지는 DAC/AMP·AMP만 저장한다. `headfi.gain` 문자열 컬럼은 헤드폰·이어폰용으로 그대로 두고, DAC 계열 게인은 `spec_detail.gain`(이름+dB, dB는 null 허용)을 쓴다
- Rk·Vrms 자동 계산은 P32·Phigh·Rhigh를 직접 수정할 때만 돈다. 폼을 열기만 하거나 저장해도 기존 값을 덮어쓰지 않는다
- 인사이트 지표는 DB에 저장하지 않고 화면에서 즉석 계산한다. 다른 에이전트가 쓸 값은 music-studio sync 스크립트가 같은 규칙으로 따로 계산한다(점수 상수 복제)
- 아티스트 점수는 상위 5장 평균(T-200). 아티스트 랭킹은 구분이 음악감독·지휘자·기타인 앨범을 제외한다
- Supabase Pro 전환 보류 D-023. 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 저장하지 않는다. 모델명 라벨은 항상 표시(D-022)
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 점수 규칙(`src/lib/artistTasteScore.ts`, `albumTasteScore.ts`의 상수)을 바꾸면 music-studio `scripts/sync-gear.mjs`의 같은 상수도 같이 고친다
- 구현은 cursor 워커(--agent cursor --worktree current --keep-open), 검수는 TASK의 review(codex, 기본값 gpt-6.1-sol medium). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- 같은 feature를 이어 고치는 새 TASK는 직전 Cursor 워커에 send로 보낸다(TASK.json 보관·작성 후 "새로 읽고 이전 scope는 잊고 시작" 지시)
- 신규 기능 TASK는 review·reason·origin 필수
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru. 컬럼 추가 같은 비파괴 DDL은 apply_migration으로 실행하고 SQL 전문을 docs/sql/에 저장한다
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행
- feature_list/GEAR.json은 4칸 들여쓰기 형식이다. python json.dump로 통째로 다시 쓰면 전체 diff가 생기니 항목만 덧붙인다

## 다음 첫 액션

1. JW에게 다음 작업을 묻는다. 후보: 새 스펙 값(출력·토폴로지·출력 임피던스·게인)을 매칭 점수·AI 프롬프트·music-studio sync에 반영하는 작업(JW가 따로 하겠다고 한 것)
2. 지연이 거슬린다고 하면 액세서리·감상 기록·취향 점수를 이전 값 먼저 보여주고 뒤에서 갱신하는 작업을 제안한다. 느림 조사를 처음부터 다시 하지 않는다(D-023).

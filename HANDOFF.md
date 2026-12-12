# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-12 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- T-204·T-205·T-206 / GEAR-065(유선 헤드폰·이어폰 볼륨 구동력·구동 타입 자동 계산): T-204 구현·검수(codex 지적 0), T-205는 이어폰 확장(review none). 둘 다 JW 화면 확인 대기(passes false). 규칙은 `src/app/headfi/driveProfile.ts`, 이어폰 타입2 직렬화는 `earphoneType2.ts`
- 유선 헤드폰 폼 배치 변경(타입1·2 라디오, 임피던스·db·연결단자 한 줄, 구분선 아래 구입일·구매가·구매 형태·보유 상태 → 기타 → 특징, 유닛 입력 삭제)은 TASK 없이 플래너가 직접 구현해 별도 커밋했다. JW 화면 확인 대기. T-205로 유선 이어폰도 같은 배치(유닛 삭제, 타입2 체크박스)로 바꿨다. 무선 이어폰 폼은 그대로
- T-202·T-203 / GEAR-064(DAC 계열 스펙 확장·입력 순서): 확인 완료. 새 스펙 값(출력·토폴로지·출력 임피던스·게인)은 매칭 점수·AI 프롬프트·포지션 API·music-studio sync에 아직 반영 안 됨(JW가 다음에 할 예정)
- T-201 / STATS-007, T-198~T-200 / STATS-006, T-196 / ALBUM-066, T-197 / UX-012, T-195 / BUG-018, T-193 / GEAR-029, T-192 / BUG-017: 모두 확인 완료
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023). ALBUM-055의 passes: false는 폐기 항목
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 헤드폰 자동 계산은 타입2·임피던스·db SPL/V·db/mW를 바꿀 때만 돈다(onChange). 폼을 열거나 저장할 때, 수정 모드로 열 때는 기존 volume·volume_type을 덮어쓰지 않는다. 이어폰도 T-205부터 대상이다
- 볼륨 구동력 등급 기준은 헤드폰(116/106/100/95)과 이어폰(125/120/113/105)이 다르다(T-206). 이어폰 평판형 하향은 C를 바닥으로 C·D는 유지, 헤드폰은 C→D까지 내려간다. 헤드폰 기존 기기는 빈 값 2건(HD505 Cooper Edition, HD620S)만 백필했다(docs/sql/261212_headphone-drive-backfill.sql). 이어폰은 JW가 직접 입력했다. 값이 있으나 규칙 결과와 다른 6건(LCD-2 Classic, JT7, Edition XS, HE1000 Stealth, HD490 PRO, HD660S2)은 JW 결정 대기라 건드리지 않았다
- 이어폰 타입2는 DD·BA·Planar·EST·BCD(골전도)·MEMS·PZT(압전)·기타 중복 선택이고 ' + '로 이은 문자열로 저장한다. 이어폰 평판형 규칙은 Planar 단독일 때만, EST는 전용 처리하지 않는다. 기존 Over-ear/Under-ear 값은 마이그레이션하지 않고 둔다. 리스트 타입2 필터는 값 일치 방식이라 중복 값이 안 걸리는데 이어폰엔 그 필터가 없어 당장 문제 없음
- 정전형은 임피던스·감도가 비어 있어도 구동 타입 '전용 앰프', 볼륨 구동력 '전용'을 즉시 채운다(두 옵션을 셀렉트에 새로 추가). 그 외는 임피던스>0이고 db 두 값이 유효할 때만 계산한다
- '전용'·'전용 앰프'는 AI 프롬프트(anthropicHeadfi.ts, headfiSoundAnalysisInput.ts)에 문자열 그대로 들어간다. 검증은 없으나 AI가 S~D·전압/전류/혼합만 가정하면 해석이 흐려질 수 있어 JW 판단 대기
- 새 스펙은 JSONB 한 컬럼(`spec_detail`)에, P32·Phigh·Rhigh는 숫자 컬럼 3개에 둔다. `output_impedance`는 Rk(정합 임피던스)이고 새 '출력 임피던스'는 `spec_detail.output_z`다
- 인사이트 지표는 DB에 저장하지 않고 화면에서 즉석 계산한다. 다른 에이전트가 쓸 값은 music-studio sync 스크립트가 같은 규칙으로 따로 계산한다(점수 상수 복제)
- Supabase Pro 전환 보류 D-023. 포지션 맵 좌표는 표시할 때 공식으로 계산하고 DB에 저장하지 않는다. 모델명 라벨은 항상 표시(D-022)
- 아티스트 노트는 reviewed만 적재, 매칭은 artist_notes.match_keys. 헤르메스 운용은 D-017·D-018
- 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012

## 주의사항

- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(--agent cursor --worktree current --keep-open)에 넘긴다. 이번 세션에서 배치 변경을 직접 짠 것은 규칙 위반이었고 JW가 다음부터 지키라고 했다
- 검수는 TASK의 review(codex, gpt-6.1-sol medium). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록
- 같은 feature를 이어 고치는 새 TASK는 직전 Cursor 워커에 send로 보낸다(TASK.json 보관·작성 후 "새로 읽고 이전 scope는 잊고 시작" 지시)
- 신규 기능 TASK는 review·reason·origin 필수
- 점수 규칙(`src/lib/artistTasteScore.ts`, `albumTasteScore.ts`의 상수)을 바꾸면 music-studio `scripts/sync-gear.mjs`의 같은 상수도 같이 고친다
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru. 비파괴 DDL은 apply_migration으로 실행하고 SQL 전문을 docs/sql/에 저장한다
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- tsx는 ./node_modules/.bin/tsx --env-file=.env.local 로 실행
- feature_list/GEAR.json은 4칸 들여쓰기 형식이다. python json.dump로 통째로 다시 쓰면 전체 diff가 생기니 항목만 덧붙인다

## 다음 첫 액션

1. JW에게 화면 확인 결과를 묻는다: 헤드폰 폼 배치, GEAR-065 자동 계산(GEAR.json steps). 통과하면 GEAR-065 passes를 true로 바꾸고 파일을 다시 읽어 확인한 뒤 커밋
2. 위 6건을 규칙 값으로 덮어쓸지 JW에게 확인한다(덮어쓰면 SQL을 docs/sql/에 저장). 무선 헤드폰·이어폰 폼은 JW가 기존 유지로 정했다
3. 조회 모달: 유선 유닛 항목은 제거했고 유선 이어폰에도 구동력을 표시한다. 무선 조회 모달의 유닛은 남겼다(무선 폼에 유닛 입력이 있음) — 지울지는 JW 미결
4. 후보: 새 스펙 값을 매칭 점수·AI 프롬프트·music-studio sync에 반영하는 작업(JW가 따로 하겠다고 한 것)

# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-12 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- **매칭 평가 채점 개편(진행 중)**: T-209(55690fd)·T-210(e5a4e70)·T-211(516b10f) 완료·푸시. 새 DAC/AMP 스펙을 프롬프트 입력·해석 규칙에 연결했고, 기준점을 75(합계 225)로, 앵커 숫자를 90~95/82~89/75~81/65~74/64 이하로 통일, synergy 하드 캡을 72로 낮췄다
- **재채점 완료(JW)**: `headfi_match_cache` 194행, 합계 평균 252.7(기준 225), 96점 이상 0건, synergy 72 캡 0건, drive 69 1건(Timeless II·Go Blu Air, 의도대로). 270 이상 6건, 229 이하 5건. 평균이 기준보다 28 높은 점은 JW가 추가 조정 안 함
- 이번 세션 조정(a356f28·e4a15b7·c3e5ff8~760534d, 1012296): 이어폰 drive 캡의 평판형 판정은 `type2 === 'Planar'` 단독만(하이브리드 제외), 평균 막대 폭은 190~270, 막대 색은 전용 `averageScoreBarColor`(240/246/251/256 accent 농도 단계, 261 이상 gold, 240 미만 muted). 셀 배경·글자색 구간(270/260/245/230)은 그대로. JW 확인 완료
- T-207(6a6e6cb) 매칭 조합 체크의 헤드폰·이어폰 분리: 완료·JW 확인. feature_id를 GEAR-031로 썼으나 맞는 항목이 아니라 passes는 올리지 않았다. GEAR-066 새 항목 또는 GEAR-031 step 추가는 JW가 보류("일단 냅둬")
- 셀 색상 구간은 270/260/245/230(229 이하) 확정(22028d8)
- ZEN Air DAC 2 brightness를 +1에서 0으로 JW가 직접 수정 → 그 DAC 체인 12건이 synergy 72 캡에서 풀렸다. 캡 적용 시 코멘트가 점수보다 낙관적으로 남는 문제는 JW가 그대로 두기로 했다
- T-204~T-206 / GEAR-065(볼륨 구동력·구동 타입 자동 계산), T-202·T-203 / GEAR-064(DAC 계열 스펙 확장), T-201 / STATS-007 등 이전 항목은 모두 확인 완료
- 간헐 지연은 서버 쪽 원인으로 남아 있다(D-023). ALBUM-055의 passes: false는 폐기 항목
- 미커밋 변경: 없음(.claude/는 커밋 대상 아님)

## 핵심 결정 (최근)

- 매칭 채점은 drive·synergy·genre 각 100점 단순 합(300점 만점), 기준점 항목당 75(합계 225). 프롬프트는 `src/lib/geminiHeadfiMatchScore.ts`, 입력 조립과 하드 캡은 `src/lib/headfiMatchScore.ts`(`applyMatchScoreHardCaps`), 호출은 `/api/headfi-match-score`
- 하드 캡: ① 평판형/150Ω 이상 + 최종 구동단 저전력 효율형 또는 사용 단자 Vrms<2V → drive 69 ② 체인·후보 brightness 둘 다 +1 이상 → synergy 72 ③ 체인의 DAC·AMP 각각 W≥1 AND B≤-1이고 후보도 같으면 → synergy 72. 상수는 `HARD_CAP_DRIVE_MAX`·`HARD_CAP_SYNERGY_MAX`이고 프롬프트 [상한·감점 규칙] 숫자와 항상 같아야 한다. 캡 72는 기준점 75 아래, 앵커 65~74(단점 뚜렷) 안에 두려는 값이다. 규칙 4(고감도 IEM 광대역 전력형 -6~-12)는 프롬프트에만 있다
- 성향 특화형 앵커는 새 구간과 겹쳐도 유지한다: synergy 78~84, genre 78~83. 96~100점 앵커는 정의하지 않는다(100점 허용, D-024 보류). 재채점 분포에서 96점 이상이 많으면 "96점 이상은 거의 부여하지 않는다" 문구를 추가한다
- 새 스펙 입력(T-210): 값이 있는 항목만 `출력임피던스(Zout)`·`토폴로지`·`게인`·`지원단자`·`출력(mW)` 라벨로 스펙 줄에 붙고 빈 항목은 생략한다. 해석 규칙은 프롬프트 핵심 해석 규칙 2~5번(Zout·게인·토폴로지·지원단자). `output_impedance`는 Rk(정합 임피던스)이고 Zout는 `spec_detail.output_z`다. 포지션 맵 입력(`buildDacAmpPositionPromptInput`)은 기존 5키만 쓰며 새 스펙은 아직 안 넣었다
- `source_link`가 디지털(USB·광·동축·블루투스·AirPlay 등)이면 소스 스펙·성향·청음을 프롬프트에서 빼고 트랜스포트 한 줄만 보낸다(`isDigitalSourceLink`, `buildDigitalTransportBlock`). 새 스펙도 나오지 않는다. 연결 빈칸 조합 행은 삭제된 구버전이라 JW가 상관없다고 확정했다
- 조합의 매칭 대상은 category로 가른다: 헤드폰은 `is_matching`, 이어폰은 `is_matching_earphone`(`comboMatchesTargetCategory`). 이어폰 매칭은 아직 새 프롬프트로 채점된 값이 없을 수 있다(재채점 범위는 JW가 정한다)
- 헤드폰·이어폰 볼륨 구동력 등급 기준은 서로 다르다(T-206). 이어폰 타입2는 중복 선택을 ' + '로 이은 문자열로 저장한다
- 새 스펙은 JSONB 한 컬럼(`spec_detail`)에, P32·Phigh·Rhigh는 숫자 컬럼 3개에 둔다. 인사이트 지표는 DB에 저장하지 않고 화면에서 즉석 계산한다
- 검수는 codex로 돌렸고 이번 한 번만 gpt-6.3-astra를 썼다. 지적 1건(96~100 앵커 공백)은 보류(D-024)
- Supabase Pro 전환 보류 D-023, 모델명 라벨 항상 표시 D-022, 노트 파서 '|' 처리 보류 D-019, 채점 모델 교체 D-011, 마스터 페어링 폐지 D-012, 헤르메스 운용 D-017·D-018

## 주의사항

- 프롬프트·채점 로직을 바꿀 때는 최근 DB·폼에 추가된 입력이 프롬프트에 연결돼 있는지 먼저 대조하고, 안 돼 있으면 시작 때 JW에게 알린다(이번에 새 스펙 미연결을 늦게 알려 오해가 생겼다)
- 매칭 평가(`/headfi/match-map`)와 포지션 맵(`/headfi/map`)은 다른 화면이다. 앨범 매치(`/headfi/match`)는 같은 캐시를 읽어 배지 색만 영향받는다. 점수 기준이 바뀌면 캐시가 섞이므로 `headfi_match_cache` 재채점 또는 초기화가 필요하다(초기화는 JW가 SQL Editor에서 실행)
- 임시 검증·재채점 스크립트는 프로젝트 안에 두고 `node --env-file=.env.local node_modules/.bin/tsx`로 돌려야 모듈이 풀린다. 실행 후 삭제한다. `.env.local`은 열지 않는다
- 한 줄 수정이 아니면 직접 구현하지 않는다. TASK.json을 쓰고 Cursor 워커(`--agent cursor --worktree current --keep-open`)에 넘긴다. TASK.json은 먼저 쓴 뒤에 워커를 띄운다(병렬로 묶지 않는다)
- 검수는 TASK의 review(codex, 기본 gpt-6.1-sol medium). Codex 한도에 걸리면 antigravity로 대체하고 result에 기록. 반박·보류 지적은 같은 커밋에 `docs/decisions.tsv`로 남긴다(회고 등급 standard)
- 신규 기능 TASK는 review·reason·origin 필수
- 점수 규칙(`src/lib/artistTasteScore.ts`, `albumTasteScore.ts`의 상수)을 바꾸면 music-studio `scripts/sync-gear.mjs`의 같은 상수도 같이 고친다. 새 DAC 스펙은 sync 스크립트와 무관하다고 JW가 확인했다(sync-gear.mjs는 손대지 않는다)
- Supabase MCP는 delete가 들어간 SQL을 Orca에서 자동 거절 → JW가 SQL Editor에서 실행. 프로젝트 id는 egxhkexlowgnexwstmru. 비파괴 DDL은 apply_migration으로 실행하고 SQL 전문을 docs/sql/에 저장한다
- artist_notes는 로그인 사용자에게만 보인다(D-015). 적재는 ~/.hermes의 artist_upsert.py로만 한다
- 배치 스크립트(scripts/headfi-*.ts)는 T-188·T-189 이후 실행 검증을 못 했다. 다음에 --dry-run부터 확인
- feature_list/GEAR.json은 4칸 들여쓰기 형식이다. python json.dump로 통째로 다시 쓰면 전체 diff가 생기니 항목만 덧붙인다

## 다음 첫 액션

1. 매칭 채점 개편은 마무리 상태다. 평균이 기준 225보다 높은 점(28)을 추가 조정할지는 JW 판단 대기(기준점·앵커 변경이면 `geminiHeadfiMatchScore.ts` 프롬프트와 `HARD_CAP_*` 상수 동기화 후 재채점)
2. T-207의 feature 연결(GEAR-066 추가 또는 GEAR-031 step)은 JW가 정하면 반영한다
3. 그 외: 새 스펙의 포지션 맵 프롬프트 반영은 JW 판단 대기. 무선 헤드폰·이어폰 폼은 기존 유지. 다음 작업은 JW가 새 세션에서 정한다

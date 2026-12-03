# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 진행 중 feature: GEAR-056 매칭 맵 화면 개편(스티치 샘플 배치). passes false
- 직전 완료: T-168 — 요약 카드 3개, 툴바(검색·평가 완료 모델만·연결 방식·카테고리·등급 범례), 조합 열 머리 2줄+정렬, 행 메타(카테고리·평균). codex 검수 반영 후 커밋. 이어 T-169(JW 피드백)로 툴바를 검색·평가 완료·연결·카테고리 한 줄 + 범례 한 줄로 합치고 열 머리 라벨 잘림 수정. T-170으로 툴바 위아래 구분선, 상단 '조합 관리' 링크 제거, 3번 카드를 '평가 진행률'→'평균 최고 헤드폰'으로 교체. JW 재확인 전
- 다음: T-171 — 순위 사이드 패널(헤드폰 기준/조합 기준 탭) + 1:1 비교(행 2개 선택). GEAR-056 steps 5·6, 모바일은 패널을 표 아래로
- 미커밋 변경: 없음

## 핵심 결정

- 스티치 샘플은 배치만 참고한다(JW, A안). 채점은 기존 AI 프로세스(드라이브+시너지+장르, 마스터 조합 +20) 그대로. 수동 점수 입력·'새 청음 기록'·Master 체크 없음
- 등급 색은 기존 5단계(285/270/240/210) 유지. 색·폰트는 마이오디오 CSS 변수(스티치 토큰·Material 아이콘 미사용, 아이콘은 lucide)
- 연결 그룹: device_link XLR → XLR / source_media LP·CD·Cassette 또는 source_link 광·동축·포노 아웃 → LP·CD·광 / 그 외 USB (스트리밍·BT·AirPlay도 USB). match-map/_components/connectionGroup.ts
- 요약 카드 3개(최고 매칭 조합·평균 최고 조합·평균 최고 헤드폰) 대상: 보유중 유선 헤드폰·이어폰 전체 × 채점 가능 조합(방출·매칭 제외 조합 빼고), displayTotal 기준
- '평가 완료 모델만'은 평가 셀 1개 이상인 모델(전 조합 완료 기준은 조합 추가 시 전부 빠져서 버림). 기본 꺼짐
- 검색: 헤드폰 이름에 맞으면 행, 조합 라벨·연결 문구에 맞으면 열을 거른다
- 매칭맵 데이터 원본(다른 앱 참고용): headfi_match_cache(점수) + headfi_combos(조합) + headfi(pairing_combo_id·status2). 화면 개편은 DB·점수 계산을 바꾸지 않는다

## 주의사항

- 매칭맵 코드는 src/app/headfi/match-map/_components/ (MatchMapTab·MatchMapSummaryCards·MatchMapToolbar·connectionGroup). MatchMapTab이 1100줄대라 T-171 패널·비교는 새 파일로 분리시킨다
- 캐시 조회는 cacheByKey Map을 쓴다. runRowBatch는 cacheRef 선형 조회를 의도적으로 유지
- headfiMatchScore.ts·headfiComboUtils.ts·점수 API는 가져다 쓰기만 한다
- 신규 기능 TASK는 review·reason·origin 필수, 반박 지적은 docs/decisions.tsv

## 다음 첫 액션

1. JW가 /headfi/match-map에서 T-168~T-170 화면을 확인했는지 묻고('평가 완료 모델만' 토글 존치 여부도 확인 — JW는 결국 전부 평가할 예정) 피드백 반영 여부 판단
2. TASK.json을 docs/tasks/T-170.json으로 보관하고 T-171(GEAR-056, review codex) 작성 → T-168 Cursor 워커에 send로 이어 보내기(같은 feature 예외)

# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-04 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 완료: GEAR-056 매칭 맵 개편(T-168~T-174). JW 확인 완료, passes true. 매트릭스 표는 없어졌고 헤드폰|이어폰|조합 탭 카드 + 오른쪽 평균 순위(상위 10) + 2패널 점수 모달 구조
- 다음: 정해진 작업 없음. JW가 쓰면서 문제 나오면 BUG 항목·새 TASK로 처리
- 보류: 1:1 비교(나머지 완료 후 재논의하기로 함), 조합 모달 안 연결 필터(넣지 않음)
- 미커밋 변경: 없음

## 핵심 결정

- 스티치 샘플은 배치만 참고(JW). 채점은 기존 AI 프로세스(드라이브+시너지+장르, 마스터 조합 +20) 그대로, 수동 점수 입력 없음. 색·폰트는 마이오디오 CSS 변수, 등급 5단계(285/270/240/210)
- 요약 카드: 베스트 매칭(최고 셀, 조합 이름 강조) · 베스트 구동 조합(조합 평균 최고) · 베스트 매칭 리시버(리시버 평균 최고). 조합 이름은 연결 정보 없이 truncate, 평균 점수는 등급 글자색
- 사이드 패널은 A안(현재 탭 기준 평균 순위표, 클릭 시 같은 모달). B안(선택 미리보기)은 클릭 의미가 폭마다 달라져 버림
- 카드 막대는 평가 진행률이 아니라 평균 점수 막대(진행률은 전부 채점하면 의미 없음). 평가 수는 '평균 X · 평가 n/N' 텍스트
- 채점은 모달에서만. md 이상 좌목록·우상세 2패널, 모바일은 줄 펼침. 일괄 채점은 리시버·조합 양방향(useMatchBatch), 상태는 MatchMapTab에 있어 모달을 닫아도 진행. 진행 중 칸·실행 중 키는 동기 ref로 중복 방지
- 연결 그룹: device_link XLR → XLR / LP·CD·Cassette 또는 광·동축·포노 아웃 → LP·CD·광 / 그 외 USB (connectionGroup.ts)
- 매칭맵 데이터 원본(다른 앱 참고용): headfi_match_cache(점수) + headfi_combos(조합) + headfi(pairing_combo_id·status2)

## 주의사항

- 매칭맵 코드: src/app/headfi/match-map/_components/ (MatchMapTab, SummaryCards, Toolbar, ReceiverCard, ComboCard, RankingPanel, ScoreListModal, ScoreDetail, useMatchBatch, matchMapScoreUi, connectionGroup)
- headfiMatchScore.ts·headfiComboUtils.ts·점수 API는 가져다 쓰기만 했다
- lint 경고 no-img-element 3건(썸네일 <img>)은 기존 HeadfiList와 같은 패턴이라 허용
- 워커 지시 전 TASK.json 쓰기 성공을 먼저 확인한다(같은 병렬 호출로 묶다가 두 번 사고)
- 신규 기능 TASK는 review·reason·origin 필수, 반박 지적은 docs/decisions.tsv(D-003~D-005가 이번 개편분)

## 다음 첫 액션

1. 세션 시작 절차 후 JW에게 다음 작업을 묻는다
2. 매칭맵 버그 제보가 오면 feature_list/GEAR.json에 BUG 항목 추가 → TASK.json 작성(docs/tasks/T-174.json 다음 번호 T-175)

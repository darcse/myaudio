# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 진행 중 feature: GEAR-056 매칭 맵 개편 — 스펙이 '표 → 리시버|조합 탭 카드 + 오른쪽 순위 패널 + 채점 모달'로 바뀜(feature_list/GEAR.json). passes false
- 완료: T-168~T-170(요약 카드·툴바·평균 최고 헤드폰 카드), T-171(리시버·조합 점수 목록 모달, 일괄 채점 양방향 일반화 useMatchBatch, 표 행 메뉴·열 정렬 제거), T-172(점수 모달 md 이상 좌목록·우상세 2패널, 모바일은 줄 펼침, 상세는 MatchMapScoreDetail 공유), T-173(일괄 채점 버튼을 모달 헤더 오른쪽으로). 표는 임시로 남아 있고 모델명·열 머리 클릭이 모달을 연다
- 다음: T-174 — 표 제거, 리시버|조합 탭 카드(이름순·썸네일·평균·최고·평가 수·일괄 진행 표시), 오른쪽 순위 패널, 툴바 정리('평가 완료 모델만' 토글 제거, 필터를 탭별로), 셀 상세 모달 정리
- 미결: 사이드 패널 방식 — 샘플(chat-scratch matchmap-cards-panel-a41.html)로 A(평균 순위표, 플래너 추천)·B(선택 항목 미리보기) 제시, JW 답 대기. 1:1 비교는 나머지 완료 후 재논의
- 미커밋 변경: 없음

## 핵심 결정

- 스티치 샘플은 배치만 참고한다(JW, A안). 채점은 기존 AI 프로세스(드라이브+시너지+장르, 마스터 조합 +20) 그대로. 수동 점수 입력·'새 청음 기록'·Master 체크 없음
- 등급 색은 기존 5단계(285/270/240/210) 유지. 색·폰트는 마이오디오 CSS 변수(스티치 토큰·Material 아이콘 미사용, 아이콘은 lucide)
- 연결 그룹: device_link XLR → XLR / source_media LP·CD·Cassette 또는 source_link 광·동축·포노 아웃 → LP·CD·광 / 그 외 USB (스트리밍·BT·AirPlay도 USB). match-map/_components/connectionGroup.ts
- 채점은 모달에서만: 줄 펼침 상세(모달 위 모달 금지), 일괄 채점 상태는 MatchMapTab에 있어 모달을 닫아도 진행. 진행 중 칸·실행 중 키는 동기 ref로 중복 방지
- 요약 카드 3개(최고 매칭 조합·평균 최고 조합·평균 최고 헤드폰) 대상: 보유중 유선 헤드폰·이어폰 전체 × 채점 가능 조합(방출·매칭 제외 조합 빼고), displayTotal 기준
- '평가 완료 모델만'은 평가 셀 1개 이상인 모델(전 조합 완료 기준은 조합 추가 시 전부 빠져서 버림). 기본 꺼짐
- 검색: 헤드폰 이름에 맞으면 행, 조합 라벨·연결 문구에 맞으면 열을 거른다
- 매칭맵 데이터 원본(다른 앱 참고용): headfi_match_cache(점수) + headfi_combos(조합) + headfi(pairing_combo_id·status2). 화면 개편은 DB·점수 계산을 바꾸지 않는다

## 주의사항

- 매칭맵 코드는 src/app/headfi/match-map/_components/ (MatchMapTab·MatchMapSummaryCards·MatchMapToolbar·MatchMapScoreListModal·useMatchBatch·matchMapScoreUi·connectionGroup). 카드·패널은 새 파일로 분리
- 캐시 조회는 cacheByKey Map. 일괄 대상 선정은 getCache() 선형 조회 유지
- headfiMatchScore.ts·headfiComboUtils.ts·점수 API는 가져다 쓰기만 한다
- 신규 기능 TASK는 review·reason·origin 필수, 반박 지적은 docs/decisions.tsv

## 다음 첫 액션

1. JW에게 T-171~T-173 모달 화면 확인 결과와 사이드 패널 A/B 답을 받는다
2. TASK.json을 docs/tasks/T-173.json으로 보관하고 T-174(GEAR-056, review codex) 작성 → 구현 워커(Cursor, 같은 feature 워커 계열)에 send

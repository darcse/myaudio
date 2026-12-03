# HANDOFF — 세션 인계 스냅샷

> 갱신은 기능 단위 커밋·푸시 또는 기기·에이전트 전환 시점에만 한다. 통째로 덮어쓰고 누적하지 않는다. 50~100줄 이내.
> 순서: TASK.json 갱신 → 이 파일 덮어쓰기 → 같은 커밋·푸시. 상태값·명세는 적지 않고 TASK id·feature id·경로로 가리킨다.

- 갱신: 2026-12-03 / 기기: 맥미니 / 에이전트: claude

## 현재 상태

- 직전 완료: T-161 · ALBUM-063 — 앨범 추천 리시버를 '베스트 매칭'(헤드파이 조합 1개 + 리시버 1개)으로 개편. 커밋·푸시 완료, JW 브라우저 확인 대기(passes false)
- 미커밋 변경: 없음

## 핵심 결정

- 베스트 매칭 미지정 앨범은 감상 기록의 (combo_id, headphone_id) 쌍별 최다 사용을 자동 표시, 동점은 최신 listened_at. combo만 null인 기록은 포함, 둘 다 null은 제외
- 기존 수동 추천 1순위를 album.best_match_headphone_id로 이관(774건, docs/sql/261203_T-161.sql). 2순위는 버림
- album.manual_recommended_headphone_ids는 DB에 레거시로 남김(앱에서 읽기·쓰기 없음). DROP은 JW 확인 후 별도 단계
- 헤드파이 상세 '등록 앨범'은 best_match_headphone_id 기준. 감상 기록 자동 매칭은 포함하지 않음(JW 결정)
- 앨범·헤드파이 상세용 조회를 페이지별 복사본에서 모달 내부(src/app/albums/_hooks/useAlbumBestMatch.ts, HeadfiMatchedAlbumsSection.tsx)로 통합
- Codex 검수 반박 2건: 1,000행 제한(앨범당 감상 기록 최대 61건, 전체 앨범 864장) — 데이터가 커지면 재검토

## 주의사항

- 세션 시작 시 HARNESS.md·CONVENTIONS.md를 반드시 먼저 읽는다(T-161에서 누락해 review·reason 필드, SQL 실행 주체를 놓쳤다)
- 신규 기능·스키마·이관 TASK는 TASK.json에 review(codex 등)·reason·origin을 넣는다
- AlbumDetailModal의 recommendedHeadphones, HeadfiDetailModal의 registeredAlbums prop은 삭제됨. 새 호스트 페이지에서 넘기지 않는다

## 다음 첫 액션

1. JW가 feature_list/ALBUM.json의 ALBUM-063 steps를 브라우저에서 확인하면 passes를 true로 바꾸고 grep으로 확인 후 커밋·푸시
2. 확인 중 문제가 나오면 새 TASK(T-162, reason: rework)로 넘긴다

# 화면 로딩 100ms 검토

## 1. 결론 요약

**같은 세션 안에서 탭을 눌렀을 때 100ms 안에 선택 상태와 화면 틀을 표시하고, 캐시가 있으면 실제 목록도 함께 보여주는 것**을 목표로 권한다. 첫 방문부터 최신 데이터와 표지까지 항상 100ms에 완성하는 보장은 어렵다. D-023의 과거 관측만 해도 연속 DB 응답 약 200ms, 5분 유휴 후 첫 응답 800~900ms였다. 1~7초 간헐 지연의 메모리·swap 원인은 추정이며 요금제 전환은 보류 상태다(docs/decisions.tsv:24). 이번 검토는 코드 분석이며 아래 효과는 실측치가 아니다.

T-033 당시의 탭마다 전체 재조회 문제(docs/catalog-tab-loading-investigation.md:8,128)는 일부 해결됐다. 공유 캐시와 진행 중 요청 공유, 60초 재검사 간격이 이미 있다(src/lib/catalogLibraryCache.ts:32-39,131-153,180-189). **우선순위는 캐시 무효화 직후의 빈 화면 해소, 홈의 직렬 대기 분리, 목록용 데이터 축소**다. 첫 진입과 재방문은 따로 측정해야 한다.

## 2. 화면별 병목과 근거

아래 경로는 별도 표기가 없으면 저장소 루트 기준이다.

### 공통 경로

- src/app/layout.tsx:36-48의 서버 레이아웃이 children을 AppShell에 전달한다. src/components/AppShell.tsx:1-16,25-40,47-70은 경로·재생 상태를 사용하므로 클라이언트 경계에 이유가 있다. 앨범 플레이어는 이미 지연 로드한다. 전역 가사 플레이어는 정적 import다. 하위 서버 페이지까지 전부 클라이언트 코드라고 볼 근거는 없다.
- src/middleware.ts:1, src/proxy.ts:20-21,44-53,60-62의 넓은 경로 매칭과 getClaims 대기는 라우트 요청 비용 후보이다. 호출마다 외부 통신한다고 단정할 수 없다. 인증 검사는 유지한다. src/components/Navigation.tsx:87,109,165,230,300과 src/app/insights/_components/InsightsTabNav.tsx:48은 Link를 쓴다. 라우트 사전 로딩만으로 마운트 후 effect 쿼리까지 준비되지는 않는다(예시 src/app/albums/_components/AlbumsLibraryContent.tsx:229-231).
- 주요 page는 서버 래퍼와 Suspense를 두지만 아래 Content의 effect가 시작한 DB 요청은 그 경계에서 기다리지 않는다. 예컨대 src/app/works/page.tsx:6-8과 src/app/works/_components/LyricsLibraryContent.tsx:54,76-85,494는 라우트 fallback과 목록 로딩이 별개다. 조사한 src/app 트리에는 loading.tsx가 없고 주요 초기 조회에서 unstable_cache, 명시적 route revalidate, fetch 강제 캐시 사용을 찾지 못했다. 서버 캐시 설정만 바꿔도 브라우저의 직접 조회가 공유되지는 않는다.
- src/lib/supabase/fetchAllRows.ts:3,39-58은 첫 1,000행과 정확한 개수를 받은 뒤 나머지 페이지를 병렬 조회한다. 1,000행을 넘으면 최소 두 단계다. 작은 표용 함수는 첫 범위만 가져온다(:73-78). 아래 핵심 목록 경로에서 행마다 요청하는 전형적인 N+1은 발견하지 못했다. 전체 행 조회와 의존 단계가 더 뚜렷하다.
- src/app/layout.tsx:35-38의 외부 Pretendard CSS는 첫 페인트의 추가 네트워크 의존점이다. 시스템 대체 글꼴은 있다(src/app/globals.css:40). src/app/albums/_components/albumBoardShared.tsx:99,179와 src/app/lyrics/_components/LyricsTranslateLibraryContent.tsx:330,409는 원본 URL을 일반 img에 지정하고 지연 로드 속성이 없어 화면 밖 표지도 요청 경쟁 후보이다.

### 홈 /

src/app/page.tsx:13,49-83은 force-dynamic 서버 페이지다. 첫 여섯 조회는 병렬이며 head:true인 별표 조회는 행 본문 없이 개수만 요청한다. 주간 이력과 후보 수를 받은 뒤 주간 앨범과 오늘의 앨범을 병렬 조회하고, 인기 아티스트가 있으면 사진까지 기다린 후 DashboardContent를 반환한다(:87-140). 최대 세 묶음이 순차로 이어지며 페이지 분할 비용은 별도다. 오늘의 앨범도 무관한 주간 이력 완료를 기다린다. 하단은 이미 클라이언트로 분리했다(src/app/_components/DashboardContent.tsx:2,214, src/app/_components/useDashboardBelowFold.ts:73-107).

### /albums · /artists · /classic

- src/app/albums/page.tsx:1-8과 src/app/artists/page.tsx:10-21은 서버 진입점이다. 후자는 쿼리 해석과 조건부 리다이렉트가 있다. src/app/classic/page.tsx:4는 앨범으로 보내며 src/app/classic/albums/page.tsx:6-8과 src/app/classic/artists/page.tsx:6-8은 같은 Content에 classic 범위를 전달한다.
- src/app/albums/_components/AlbumsLibraryContent.tsx:1,94-100,200-231과 src/app/artists/_components/ArtistsLibraryContent.tsx:1,372-420은 세션 확인 후 유효한 캐시를 먼저 적용한다. 60초 경과 자체는 표시 차단 사유가 아니다. 반면 명시적 무효화 후 getFresh가 실패하면 두 화면 모두 force:true로 기다린다. 캐시 내부의 이전 값 반환 경로를 건너뛴다(src/lib/catalogLibraryCache.ts:63-65,79-82,135-152,180-189,217-219).
- 첫 조회는 전 장르 album 전체 열, 전체 청취 이력 두 열, 아티스트 메타 세 열을 병렬로 묶는다(src/lib/catalogLibraryCache.ts:97-126). youtube_tracks와 album_intro도 포함될 수 있다(src/app/albums/types.ts:66,72). 앨범 목록은 결과 중 앨범과 메타만 적용하면서 이력까지 기다린다. 아티스트는 이력 인덱스와 프로필 맵을 다시 만들고 즐겨찾기 이름은 별도 effect로 가져온다(위 AlbumsLibraryContent.tsx:201-217, ArtistsLibraryContent.tsx:372-385,422-435). Classic 전용 쿼리로 나누면 장르 간 캐시 재사용이 줄어드는 점도 고려한다.
- 앨범의 추첨·취향·상세 모달이 정적 import다(src/app/albums/_components/AlbumsLibraryContent.tsx:14-19). 초기 번들 기여도는 측정 전이다. 다이어리도 별도로 앨범 전체 열·이력·기기를 병렬 조회한다(src/app/albums/diary/_components/AlbumDiaryContent.tsx:146-162).

### /recordshelf

src/app/recordshelf/page.tsx:2-8은 같은 앨범 UI에 physicalOwnedOnly를 준다. src/app/albums/_components/AlbumsLibraryContent.tsx:170-200은 공유 캐시 진입 전에 CD·LP·카세트 소유 조건을 DB에서 적용하고 앨범 전체 열과 아티스트 이름을 병렬 조회한다. 전 장르 전체를 매번 받는 경우와 구분해야 한다. 이미 완전한 동일 사용자 앨범 캐시가 있다면 소유 조건을 로컬에서 적용할 여지가 있다.

### /headfi

src/app/headfi/page.tsx:6-8 아래 src/app/headfi/_components/HeadfiLibraryContent.tsx:1,111-169,172-195에서 기기·액세서리·연결 정보·판매 내역을 별도 effect로 시작한다. 기기와 액세서리, 판매는 전체 열이다. 로그인 시 조합도 조회하며 기타 보유 기기 이름을 별도 조회한다. 기기 로딩 해제는 기기 요청만 기다린다(:149-153). 부가 요청은 직렬 차단보다 동시 부하 문제다. 판매가 표시에 최근 판매 정보가 필요하다(docs/specs/headfi.md:44). 저장 경로에는 API 호출 뒤 목록과 단건을 다시 읽는 비용도 있다(같은 Content:513-542).

### /insights · /archive

- src/app/insights/page.tsx:27-80은 searchParams에 따라 서버에서 탭 하나를 선택한다. 모든 탭이 동시에 조회된다고 볼 수 없다. 순위·추세는 src/app/albums/stats/_components/AlbumStatsContent.tsx:1,278-298,373-375에서 album 전체 열, 이력, 프로필, 기기를 병렬 조회한다. 기기 통계는 src/app/headfi/stats/_components/HeadfiUsageStatsContent.tsx:74-89의 이력·기기·조합 병렬 조회다.
- src/app/insights/_components/ 아래 GenreStatsContent.tsx:337-349, AlbumsTopContent.tsx:318-320, ArtistsTopContent.tsx:268-275도 각자 album 전체 열을 요청한다. 취향 입력은 이력과 즐겨찾기를 일괄 병렬 조회한다(src/lib/albumTasteScoreInputs.ts:49-58). LibraryStatsContent.tsx:284-285,297-317은 열을 제한하고 인증·앨범 확인 뒤 점수를 별도로 가져온다. 이 점수 대기는 첫 목록과 분리되어 있다.
- src/app/archive/page.tsx:8-11과 src/app/archive/[year]/[month]/page.tsx:8-14는 연·월을 보존해 추세 탭으로 보낸다. 독립 DB 조회는 없다. 기존 URL 호환은 유지하고 내부 이동은 최종 주소로 연결하면 중간 경로 처리를 피할 수 있다.

### /lyrics · /works

- src/app/lyrics/page.tsx:6-8 아래 src/app/lyrics/_components/LyricsTranslateLibraryContent.tsx:2,40-66,99는 트랙과 앨범 요약을 병렬 조회한 뒤 전체 트랙 ID를 한 번의 in 조건에 담아 번역 여부를 받는다. 행별 요청은 없지만 두 번째 응답까지 로딩이 지속된다. 검색도 별칭 일치 시 후속 조회가 있다(:134-162). 같은 디렉터리의 AlbumTrackListContent.tsx:174-205는 앨범·트랙 다음 번역 전체 열을, LyricsViewContent.tsx:39-56은 트랙·번역 다음 앨범명을 조회한다. LyricsEditContent.tsx:41-43의 두 조회는 이미 병렬이다.
- src/app/works/page.tsx:6-8 아래 src/app/works/_components/LyricsLibraryContent.tsx:1,30-31,74-85는 마운트 후 lyrics 전체 열을 한 번 읽고 폼과 상세 모달을 정적 import한다. 같은 파일:222-226,263-289에서 삭제·저장 후 목록을 재조회하고 수정 시 단건도 다시 읽는다. 서버 액션(src/app/works/actions.ts:1)은 이 변경 경로에 해당한다. 첫 진입의 직접 조회와 구분한다.

## 3. 개선 우선순위

예상 체감 효과와 적용 범위 기준이다. 소는 한 화면 국소 변경, 중은 여러 컴포넌트 또는 조회 계약 변경, 대는 여러 화면의 데이터·무효화 규칙 조정을 뜻한다.

| 순위 | 제안과 근거 | 예상 효과 | 위험과 대응 | 규모 |
|---|---|---|---|---|
| 1 | 공용 내비게이션에서 클릭 즉시 진행 표시, 대상 셸과 첫 행 자리 표시. 자주 가는 링크의 포커스·포인터 진입 때 라우트와 동일 사용자 데이터 요청을 중복 없이 준비(src/components/Navigation.tsx:87-109, src/lib/catalogLibraryCache.ts:131-153) | 전환 반응에서 네트워크 대기를 제외하고 적중 시 실제 목록까지 앞당김 | 모든 링크 선조회는 DB 부하 증가. 한 대상만 준비하고 취소·실패 시 진행 표시 해제. 선택값은 URL 유지(CONVENTIONS.md:185-191) | 중 |
| 2 | 기존 카탈로그 캐시에서 저장 결과를 먼저 반영하고 동일 사용자 이전 값만 표시한 뒤 재검사. 보유반은 완전한 캐시가 있을 때만 파생(src/lib/catalogLibraryCache.ts:63-92,146-152, src/app/albums/_components/AlbumsLibraryContent.tsx:170-217) | 저장 직후 탭 전환과 보유반 재방문의 차단 조회 제거 | 삭제 항목 재등장, 계정 혼입 방지. 로그아웃·계정 변경 시 폐기 유지(src/hooks/useAuthState.ts:10-16, src/components/Navigation.tsx:59). 인증 미확정 시 재사용 금지 | 중 |
| 3 | 홈의 제목·틀을 먼저 반환하고 주간·오늘·개수 영역에 독립 Suspense 적용. 각 선행 결과가 나오는 즉시 후속 조회를 시작하고 사진은 별도 표시(src/app/page.tsx:61-140) | 첫 셸에서 최대 세 묶음 대기 분리. 느린 주간 조회가 오늘 영역에 미치는 영향 감소 | 영역별 표시 시점 차이와 레이아웃 이동. 날짜 기준과 영역 크기 고정 | 중 |
| 4 | 앨범 요약·프로필·이력 캐시를 분리해 목록은 이력을 기다리지 않게 하고 통계에서는 필요한 열만 공유. 상세·편집·재생 시 원본 확보(src/lib/catalogLibraryCache.ts:97-126, src/app/albums/stats/_components/AlbumStatsContent.tsx:278-298) | 첫 전송량, JSON 처리, 통계 탭별 재조회 감소. 이력이 여러 페이지이면 추가 대기 제거 가능 | 재생 필드 누락, 기기 ID·즐겨찾기 없는 이력 재사용 오류. 요약 타입 분리 및 변경별 무효화 필요 | 대 |
| 5 | 가사는 앨범별 번역 개수를 관계 조회나 집계 RPC로 반환하거나 카드를 먼저 그리고 배지만 갱신(src/app/lyrics/_components/LyricsTranslateLibraryContent.tsx:44-66,99) | 첫 카드에서 후속 한 단계와 긴 ID 목록 제거 가능 | 미확인과 번역 0건 구별. 집계는 RLS·결과 건수 검토 필요 | 중 |
| 6 | 기기는 목록 필수 열과 최근 판매가 우선, 나머지는 해당 탭·폼 진입 때 조회. 작품은 목록용 열만 읽고 저장 응답으로 해당 행 갱신(src/app/headfi/_components/HeadfiLibraryContent.tsx:111-195, src/app/works/_components/LyricsLibraryContent.tsx:76,263-289) | 동시 요청·본문 크기 및 저장 후 왕복 감소 | 상세 진입 지연, 판매가 누락, 저장 실패 시 복원 필요 | 중 |
| 7 | 추첨·취향·작품 편집 UI를 열 때 import하고 화면 밖 표지만 lazy 및 썸네일 적용. Pretendard는 사용 굵기 위주 로컬 제공 검토(src/app/albums/_components/AlbumsLibraryContent.tsx:14-19, src/app/works/_components/LyricsLibraryContent.tsx:30-31, src/app/albums/_components/albumBoardShared.tsx:99,179, src/app/layout.tsx:35-38) | 첫 JS 실행과 이미지·외부 CSS 경쟁 완화 | 첫 모달 지연과 글꼴 교체 시 이동. 첫 화면 대표 이미지는 즉시 요청 | 소~중 |

정적 생성 후보는 사용자와 무관한 셸이다. 홈의 날짜별·인증별 결과나 개인 이력을 전역 정적 캐시에 넣지 않는다(src/app/page.tsx:49-99, src/proxy.ts:44-53, CONVENTIONS.md:29-31). 훅과 이벤트를 쓰는 Content에서 단순히 use client를 제거할 대상은 확인하지 못했다. 서버에서 첫 요약을 전달하는 경우 동일한 마운트 조회를 생략하고 필터·편집·플레이어 경계만 클라이언트에 남긴다(src/app/albums/_components/AlbumsLibraryContent.tsx:156-168,229-242, src/components/AppShell.tsx:25-40).

## 4. 100ms 달성 가능성

| 상황 | 판단 |
|---|---|
| 앱 내 이동, 셸과 JS 준비 완료 | 클릭부터 다음 화면 제목·선택 반응까지 100ms를 목표로 할 수 있다. 로컬 피드백이 있는 경우에 한한다. |
| 동일 세션 캐시 또는 선조회 적중 | 실제 첫 행도 가능성이 있다. 아티스트 인덱스 재계산과 DOM 렌더 비용은 확인해야 한다(src/app/artists/_components/ArtistsLibraryContent.tsx:372-385). |
| 브라우저 첫 접속·유휴 후 요청·강제 새로고침 | 응답 자체가 100ms를 넘는 관측 조건에서는 최신 데이터 완료가 물리적으로 불가능하다(docs/decisions.tsv:24). 첫 HTML도 네트워크를 기다리므로 셸조차 보장할 수 없다. |
| 최신 데이터와 모든 이미지 완료 | 별도 완료 지표로 관리한다. 이전 값을 표시할 때는 갱신 중임을 알리고 오류 시 마지막 값과 실패 상태를 구분한다. |

후속 측정은 배포 환경에서 첫 방문, 5분 유휴 후, 60초 이내 재방문, 저장 직후를 구분한다. 직접 진입은 탐색 시작, 앱 내 이동은 클릭을 기준으로 ① 대상 셸 첫 페인트 ② 실제 첫 행·핵심 카드 표시 ③ 최신 데이터 반영을 각각 p50·p95로 기록한다. 스켈레톤은 ①에만 포함한다. 같은 시점에 인증·DB 요청 수와 소요 시간, 응답 바이트, 캐시 적중 여부, 긴 메인 스레드 작업을 대조하면 우선순위를 다시 정할 수 있다.

## 5. 확인하지 못한 것

브라우저·개발 서버·빌드·검증 명령·DB 접근 없이 주요 진입점과 데이터 함수만 검토했다. 실제 사용자별 행 수, 요청 상한과 누락 여부, 실행 계획과 인덱스, RLS 비용, 인증 외부 왕복 빈도, 배포 리전과 콜드 스타트, D-023 원인과 현재 재현율은 미확인이다. 실제 라우트별 번들 크기, 자동 prefetch 적중률, 이미지 전송 크기, 글꼴 캐시와 페인트 시간도 측정하지 않았다. 하위 지도·매칭·모달 등 모든 상호작용 경로의 N+1 부재까지 보증하지 않는다. 실행 계획 없이 특정 인덱스 추가나 요금제 변경을 권하지 않는다.

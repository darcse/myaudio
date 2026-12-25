# Constellation 스펙

아티스트를 원, 공통 태그를 선으로 보여주는 그래프(`/constellation`, ALBUM-067). 결정은 D-073·D-074, 연결 계산은 D-084~D-086(ALBUM-068).

## 데이터

- `catalogLibraryCache`의 앨범·청취 이력·아티스트 정보만 쓴다. 이 화면만의 Supabase 조회는 없다.
- 대상은 Pop & Rock 앨범이다. Classic, Playlist, 빈 아티스트, Various Artist(s), V.A.는 뺀다.
- 계산은 `src/lib/constellation/`의 순수 함수가 맡는다. 난수·현재 시각을 쓰지 않아 같은 입력이면 같은 배치가 나온다.
- 구독 알림으로 온 캐시는 `filterDeletedAlbumsFromCatalog`만 거친다. `reconcileCatalogAlbumDeletedMarks`는 새로 조회한 결과에만 부른다.

## 태그와 연결

- `album.tags`는 바꾸지 않고 읽을 때만 정리한다(`tags.ts`). `DROPPED_TAGS`는 빼고, `MERGED_TAGS`는 합치고, `SOFT_TAGS`는 절반만 친다.
- 앨범의 특징은 정리한 태그와 `genre2`(`/`로 나눠 같은 정리를 거침)를 합친 것이다. 겹치면 한 번만 센다.
- 아티스트의 특징은 그 특징을 가진 앨범 수 / 전체 앨범 수로 친다(`tagShares`).
- 점수가 같으면 genre2, genre1, 무드가 맞는 쪽을 먼저 고른다. 아티스트당 강한 연결 후보는 4개다.
- 강한 연결 후보는 겹치는 특징이 2개 이상이고 그중 하나 이상이 `SOFT_TAGS`가 아니어야 한다. 드문 태그일수록 점수가 높다.
- 강한 연결이 없는 아티스트는 약한 연결(점선)로 잇는다.

## 화면

- 보기는 연결·장르·무드·색 4개다. 보기를 바꾸면 선택을 풀고 전체에 맞춘다.
- 원 크기는 청취 횟수, 색은 표지 대표색이다. 비로그인은 청취 횟수가 없어 모두 같은 크기다.
- 원을 누르거나 검색으로 고르면 패널에 이어진 아티스트와 공통 태그, 앨범이 나온다. 641px 이상은 오른쪽, 그 아래는 아래쪽 패널이다.
- 앨범 상세와 재생은 `AlbumPlayerContext`의 `openAlbumDetail`·`playAlbum`을 쓴다.
- Escape는 검색어가 있으면 검색어만 지운다. 앨범 상세나 재생바 확장 모달이 열려 있거나 한글 조합 중이면 패널을 닫지 않는다.
- 이 화면은 Footer를 표시하지 않는다. 높이는 헤더(테두리 1px 포함)와 재생바를 뺀 값이다.
- 위치·카메라·hover는 `constellationEngine.ts` 안에 두고, React state는 보기와 선택한 아티스트 이름만 가진다.

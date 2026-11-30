# 리팩터링 후보 조사 보고서 (T-119~T-125)

- 작성일: 2026-11-30
- 성격: **읽기 전용 조사**. 소스·설정·TASK·feature_list는 변경하지 않았고 이 보고서만 생성했다.
- 조사 범위: `git diff 2fb4633^..HEAD --stat`에 포함된 `src/`, `scripts/` 변경(README·docs·TASK·feature_list 제외).
- 중점 범위: 헤드파이 조합, 감상 기록 조합 폼, 매칭 점수, 인사이트 조회 통합, 앨범 커버 Storage 업로드.

> 표준 항목: **위치 / 문제 / 제안 방식 / 위험도 / 규모 / 검증 / 동작 변경 위험**. 위험도는 상·중·하, 규모는 소·중·대로 표기한다.

---

## 요약 (상위 5개)

| # | 우선순위 | 후보 | 위험도 | 규모 | 한줄 |
|---|---|---|---|---|---|
| R1 | 높음 | `fetchSmallTableRows` 1,000행 무음 절단 정책 확인·정리 | 중 | 중 | 현재 최적화가 데이터 증가 시 누락을 정상 결과처럼 보이게 한다. |
| R2 | 중간 | 조합·기기 옵션 로더 2벌 통합 및 오류 표면화 | 중 | 중 | 거의 같은 Supabase 조회가 두 훅에 있고 오류가 버려진다. |
| R3 | 중간 | `HeadfiComboManageSection` 책임 분리 | 중 | 중 | 추가 폼, 목록 조회, 연결 수정, 매칭, 삭제가 한 컴포넌트에 공존한다. |
| R4 | 낮음 | 앨범 커버 이관 스크립트의 고아 Storage 객체 방지 | 중 | 소 | 업로드 뒤 조건부 DB 갱신이 실패·경합으로 무효가 되면 파일이 남는다. |
| R5 | 낮음 | 감상 기록 공용 훅의 중복 타입 제거 | 하 | 소 | 구조가 같은 옵션 타입을 두 이름으로 유지한다. |

---

## 높음

### R1. `fetchSmallTableRows`의 1,000행 상한을 호출 의도와 맞추기 — 위험도 **중** · 규모 **중**

**위치**:

- `src/lib/supabase/fetchAllRows.ts:72-83` — `fetchSmallTableRows`가 첫 1,000행만 반환하고 전체 개수·초과 여부를 호출자에게 전달하지 않음.
- T-121에서 전체 조회에서 소형 조회로 바뀐 대표 호출: `src/app/headfi/_components/HeadfiLibraryContent.tsx:147-153, 183-189`, `src/app/headfi/map/_components/HeadfiMapContent.tsx:64-91`, `src/app/albums/_hooks/useListenHistoryComboOptions.ts:33-43`, `src/app/headfi/useHeadfiComboOptions.ts:21-29`.
- 같은 전환은 헤드파이 통계·매칭·앨범 통계 등에도 넓게 적용됨: `src/app/headfi/stats/_components/HeadfiUsageStatsContent.tsx:84-90`, `src/app/albums/stats/_components/AlbumStatsContent.tsx:299-304`.

**문제**:

- 함수 이름과 달리 최대 행 수를 확인하거나 초과를 알리지 않는다. `headfi`, `headfi_combos`가 1,000행을 넘으면 라이브러리·조합 선택·매칭 맵은 뒤쪽 행을 조용히 누락한다.
- 호출부가 반환한 `error`만 볼 수 있고, `data.length === 1000`은 정확히 1,000행인 정상 경우와 초과 경우를 구별할 수 없다. 따라서 누락이 발생해도 UI는 빈 목록/불완전 목록을 정상 데이터로 처리한다.

**제안 방식**:

- 먼저 현재 사용자 기준 `headfi`, `headfi_combos` 및 이 헬퍼를 쓰는 테이블의 최대 예상 행 수를 확인한다.
- 상한을 보장할 수 없다면 이 화면들은 `fetchAllRows`로 되돌리거나, `fetchSmallTableRows`가 정확한 count/`truncated` 정보를 반환해 호출부에서 전체 조회로 폴백하도록 계약을 명시한다. 상한을 제품 제약으로 유지할 경우에는 함수명·주석·호출 기준에 그 제약을 명시한다.

**검증**:

- 1,001행 이상의 고정 fixture 또는 테스트 계정으로 목록, 조합 선택, 매칭 맵, 통계의 마지막 행 표시를 확인한다.
- `npx tsc --noEmit`, `npm run lint`.

**동작 변경 위험: 있음.** 전체 조회로 폴백하면 요청 수·응답 시간은 증가할 수 있고, 이전에 보이지 않던 행이 화면에 나타난다.

---

## 중간

### R2. 조합/기기 옵션 조회 훅 2벌을 단일 로더로 만들고 조회 오류를 표면화 — 위험도 **중** · 규모 **중**

**위치**:

- `src/app/albums/_hooks/useListenHistoryComboOptions.ts:21-48`
- `src/app/headfi/useHeadfiComboOptions.ts:9-34`

**문제**:

- 두 훅이 같은 `headfi_combos` 선택(`HEADFI_COMBO_SELECT`, `created_at desc`)과 같은 `headfi` 최소 필드 조회를 `Promise.all`로 각각 수행한다. 인증 상태 초기화와 `gearById` 작성도 같은 구조다.
- `fetchSmallTableRows`는 오류를 throw하지 않고 `{ data: [], error }`를 반환하지만, 두 훅은 `error`를 읽지 않고 `data`를 상태에 넣는다(각각 44-47행, 30-33행). 일시적 Supabase 오류가 “조합이 없음”으로 보이며 재시도·오류 안내가 없다.

**제안 방식**:

- 조회·인증 초기화·오류 상태를 `useHeadfiComboData` 같은 공용 훅으로 추출한다. 감상 기록 쪽만 필요한 `status2`는 공통 select에 포함하거나 명시적인 선택 옵션으로 둔다.
- 반환값에 `loadError`와 `reload`를 추가하고, 소비 화면에서 기존 toast/안내 패턴에 맞춰 오류를 표시한다. 라벨 생성·페어링 필터 같은 화면별 `useMemo`는 각 기존 훅에 남긴다.

**검증**:

- 정상: 감상 기록 조합 선택, 헤드폰 페어링 조합 선택, 삭제된/방출된 조합 필터가 기존과 같아야 한다.
- 오류: 네트워크 또는 Supabase 오류에서 빈 목록으로 오인하지 않고 안내·재시도가 되는지 수동 확인.
- `npx tsc --noEmit`, `npm run lint`.

**동작 변경 위험: 있음.** 기존에는 실패 시 빈 select가 표시됐으나, 적용 후 오류 상태·재시도 UI가 나타난다.

### R3. `HeadfiComboManageSection`의 추가 폼·목록 행 작업을 분리 — 위험도 **중** · 규모 **중**

**위치**:

- `src/app/headfi/_components/HeadfiComboManageSection.tsx:122-325` — 14개 상태, 옵션 파생, 목록 로드와 4개 mutation handler가 한 컴포넌트에 집중.
- `src/app/headfi/_components/HeadfiComboManageSection.tsx:331-620` — 신규 조합 폼과 조합별 연결 수정·매칭 토글·삭제 확인 렌더가 한 JSX 트리에 혼재.

**문제**:

- 신규 조합 draft(`sourceId`~`deviceLink`, 135-140행)와 각 행 연결 draft(`linkDrafts`, 134행), 비동기 상태 5종(128-133행)이 한 책임 안에 있어 변경 시 서로 다른 저장 경로를 함께 추적해야 한다.
- UI 분기가 API 작업 규칙을 직접 복제한다. 예를 들어 매체 필수, source/select2 유무에 따른 link 무효화가 폼·행 편집·서버 액션에 각각 걸쳐 있다(218-227, 229-265, 282-304, `src/app/headfi/actions.ts:624-655, 690-738`).

**제안 방식**:

- `HeadfiComboCreateForm`(신규 draft와 추가), `HeadfiComboListItem`(행별 링크 draft/매칭/삭제), `useHeadfiComboManager`(목록 load와 공통 갱신) 정도로 경계를 나눈다.
- 유효성의 원본은 서버 액션으로 유지하고, 클라이언트는 버튼 활성화와 안내만 맡긴다. 이번 분할에서 라벨이나 매칭 정책을 바꾸지 않는다.

**검증**:

- 소스 단독, 기기1 단독, 2기기, 스피커 조합 각각에서 추가·연결 저장·매칭 제외 표시·삭제 확인을 수동 확인한다.
- 기존 5개 매체 미입력 조합은 수정 저장 시에만 매체를 요구하는 T-125 규칙을 확인한다.
- `npx tsc --noEmit`, `npm run lint`.

**동작 변경 위험: 있음.** 상태 소유자가 바뀌므로 저장 중 버튼 비활성, draft 취소, 삭제 확인 상태가 리셋되는 시점을 회귀 확인해야 한다.

---

## 낮음

### R4. base64 커버 이관에서 DB 갱신 실패 시 Storage 고아 파일 정리 — 위험도 **중** · 규모 **소**

**위치**: `scripts/migrate-album-base64-covers.mjs:78-106`.

**문제**:

- `--apply`에서 Storage 업로드를 먼저 수행한 뒤 DB 행을 조건부로 갱신한다(83-97행).
- DB 갱신 오류(98-100행) 또는 동시 변경 때문에 update 결과가 0행인 경우(102-104행), 방금 올린 `${storagePath}`는 삭제하지 않아 `lyrics-covers`에 참조되지 않는 파일이 남는다.

**제안 방식**:

- 업로드 성공 후 DB 갱신이 실패하거나 0행이면 `storage.from(BUCKET).remove([storagePath])`를 best-effort로 실행하고, 정리 실패는 원래 실패 사유와 함께 별도 로그로 남긴다.
- 또는 업로드 전 조건을 재확인하되, 경쟁 상태는 남으므로 보상 삭제가 필요하다.

**검증**:

- 별도 테스트 행에서 DB update 오류/조건 불일치를 재현해 Storage 객체가 남지 않는지 확인한다.
- dry-run은 네트워크 쓰기를 하지 않는 현재 계약을 유지해야 한다.

**동작 변경 위험: 있음.** 실패 경로에서 방금 생성한 파일을 삭제하므로, 경합 시 삭제 대상이 해당 실행에서 만든 정확한 경로인지 유지해야 한다.

### R5. 감상 기록 공용 훅의 중복 옵션 타입 통합 — 위험도 **하** · 규모 **소**

**위치**: `src/app/albums/_hooks/useListenHistoryGearForm.ts:20-35`.

**문제**:

- `GearOption`(20행)과 `GearOptionSource`(22행)는 현재 필드가 완전히 동일하다(`id`, `brand`, `model`). 전자는 state와 반환값, 후자는 `ListenHistoryGearRecord`와 `ensureGearOption` 입력에만 쓰여 한 타입을 수정할 때 서로 어긋날 수 있다.

**제안 방식**:

- `GearOption` 하나만 유지하거나, 외부 레코드의 의미를 남겨야 하면 `type GearOptionSource = GearOption` 별칭으로 관계를 명시한다.

**검증**:

- 기존 감상 기록 수정 시 방출/삭제된 기기가 select 옵션에 보정되어 표시되는지 확인한다.
- `npx tsc --noEmit`, `npm run lint`.

**동작 변경 위험: 없음.** 타입 선언만 합치는 범위다.

---

## 확인 필요 (추측으로 후보화하지 않음)

1. **R1의 실제 긴급도**: 현재 사용자별 `headfi`·`headfi_combos` 행 수와 향후 상한을 확인해야 한다. 1,000행을 넘지 않도록 제품상 보장된다면, 전체 조회 전환은 성능상 불필요하다.
2. **R2의 오류 표현 위치**: 두 훅은 여러 화면에서 소비된다. toast를 공용 훅이 직접 호출할지, `loadError`만 반환해 각 화면이 표시할지는 기존 화면별 오류 UX를 확인한 뒤 결정해야 한다.
3. **R3의 분할 단위**: 조합 관리 화면은 현재 약 620줄로, 단순 줄 수만으로 전면 분할할 정도는 아니다. 다음 조합 정책 변경 작업과 묶어 작은 경계부터 추출하는 것이 프로젝트의 최소 변경 규칙에 맞는다.

## 제외한 사항

- `listenHistoryMediaForCombo`의 매체 매핑은 `src/lib/listenHistoryCombo.ts:4-22` 한 곳에 있어 중복 후보가 아니다.
- 조합 라벨 변형은 `headfiComboUtils.ts`에 모여 있으나 화면별 요구 표기가 달라, 현재 증거만으로 통합하면 과도한 추상화가 될 수 있어 제외했다.
- T-124의 매칭 프롬프트 문자열 정리는 전용 스냅샷 스크립트(`scripts/snapshot-combo-prompt.ts`)로 동일성 검증 경로가 추가되어 있으며, 이번 범위에서 추가 중복·미사용 근거를 확인하지 못했다.

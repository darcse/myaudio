# HARNESS.md — 하네스 운용 규칙

## 하네스 파일 구조

| 파일 | 역할 |
|------|------|
| `AGENTS.md` | 에이전트 행동 규칙 (절대 규칙, 코딩 규칙, Task handoff). Cursor가 자동 인식. 원본은 이 파일 하나다 |
| `CLAUDE.md` | `@AGENTS.md` import 한 줄. Claude Code가 AGENTS.md를 읽게 한다 |
| `stacks/` | 스택별 규칙(tailwind·supabase·ai-api 등). 프로젝트가 쓰는 파일만 두고 CONVENTIONS.md에 나열한다 |
| `CONVENTIONS.md` | 프로젝트별 스택·DB·도메인 규칙, 적용 스택 규칙, 커밋 경로(챗 모드) |
| `TASK.json` | 현재 작업 지시 1건. 새 작업마다 덮어쓴다 |
| `docs/tasks/` | 지난 TASK.json 보관 ({id}.json). 보관 파일은 수정하지 않는다 |
| `docs/sql/` | 플래너가 실행한 SQL 전문 ({YYMMDD}_{task id}.sql) |
| `feature_list/` | 기능 스펙·검증 기준. 항목 삭제 금지. 기능이 바뀌면 steps 문구는 플래너가 고친다. `passes`는 플래너만 변경 |

### 필드 정의

- TASK.json `status`: `todo`(작성됨) → `in_progress`(착수) → `done`(done 항목 전부 충족) / `blocked`(충족 못 함, result에 이유)
- feature_list `category`: 기능 카테고리 소문자(`setup`, `book` 등). 버그는 `bug` 카테고리에 `BUG-001` 형식 id로 플래너가 추가한다. 항목 삭제 금지는 BUG에도 적용한다

---

## 운용 모드

플래너 환경에 따라 커밋 방식만 다르다. TASK.json 작성, feature_list·passes 변경, SQL 실행, 검토는 두 모드 모두 플래너가 직접 한다.

| | Claude Code + Orca | Claude 챗 |
|---|---|---|
| 플래너의 git | 가능 | 불가 |
| TASK.json `auto_commit`·`commit_message` | 쓰지 않는다(필드 없음) | 반드시 쓴다 |
| 커밋·푸시 주체 | 플래너. 검토 후 직접, 사후 보고 | Cursor. `auto_commit` 기준 |
| Cursor·워커의 git | 금지 | `auto_commit`을 따른다 |

`auto_commit` 필드를 빠뜨리면 Cursor는 커밋하지 않는다. 아래 개발 흐름의 커밋 단계는 Claude Code·Orca 모드 기준이고, 챗 모드는 "챗 모드 커밋"을 따른다.

---

## 개발 흐름

```
JW 요청 → Claude(플래너)가 TASK.json 작성 → Cursor 구현 → "확인해줘"로 Claude가 result·diff 검토 → Claude 커밋·푸시 후 JW에게 사후 보고 → JW 동작 확인 → Claude가 passes 변경·커밋·푸시
```

1. **JW** — 요구사항을 말한다.
2. **Claude(플래너)** — 레포의 TASK.json에 작업 지시를 쓴다. 새 기능이면 feature_list에도 항목을 추가한다. SQL이 필요하면 Claude(플래너)가 작성·실행하고, 실행한 SQL 전문을 `docs/sql/{YYMMDD}_{task id}.sql`에 저장한다. 파괴적 SQL은 AGENTS.md 절대 규칙에 따라 JW 확인 후 실행한다.
3. **Cursor** — "TASK.json 읽고 구현해" 요청으로 구현하고 status/result만 갱신한다.
4. **Claude(플래너)** — result와 git diff를 검토한다. scope 이탈, 중복·불필요한 복잡도, 죽은 코드를 본다. 이상 없으면(Claude Code·Orca 모드) 직접 커밋·푸시하고 커밋 해시와 함께 JW에게 사후 보고한다.
5. **JW** — 브라우저에서 동작을 직접 확인한다. (Playwright 사용 안 함)
6. **Claude(플래너)** — 확인된 feature의 passes를 변경하고 파일을 다시 읽어 저장을 확인한 뒤 (Claude Code·Orca 모드) 커밋·푸시한다. 챗 모드의 passes 변경분은 다음 작업의 커밋에 함께 담긴다.

문제가 있으면 새 TASK.json(수정 작업)으로 넘긴다.

### 챗 모드 커밋 (auto_commit 기준)

- 플래너가 TASK.json 작성 시 `auto_commit`과 `commit_message`(`(type): 설명`)를 정하고 JW에게 한 줄로 알린다.
- `true`면 Cursor가 구현·검증 직후 커밋·푸시하고, 플래너 검토는 사후에 한다.
- `false`면 플래너가 검토 OK 후 result에 `커밋 승인: <메시지>`를 적고, JW가 "커밋해"라고 지시하면 Cursor가 커밋·푸시한다.
- `false`(사전 보고·검수 후 결정): 신규 기능(feature_id 있음)·규모 큰 작업, 스키마·SQL, 데이터 삭제·이관, 공용 요소, 규칙 문서 변경
- `true`(사후 보고): 그 외 간단한 작업(버그 수정, 문구·스타일·옵션 추가, 소규모 조정)

---

## Orca 워커 운용 (Orca를 사용할 경우에만 적용)

Orca를 쓰지 않으면 위 개발 흐름(Claude 플래너 → Cursor 구현)을 그대로 따른다. Orca를 쓰면 Claude(메인)가 `orchestration worker-start`로 워커를 띄워 작업을 나눈다.

| 에이전트 | 역할 |
|----------|------|
| Claude (팀장) | TASK.json·feature_list 작성, Supabase SQL 작성·실행, 워커 호출, 워커 결과·diff 검토, scope 이탈 확인, passes 변경, 최종 검수, 커밋·푸시 |
| Cursor (구현) | TASK.json 스펙 기반 핵심 기능·코드 작성 |
| Codex (리뷰) | 작성된 코드의 로직·버그 검수(diff 리뷰), 디버깅, 복잡 로직 리팩토링. 조사·검수는 근거로 파일:라인을 붙인 보고서로 낸다 |
| Antigravity (조사·검증) | 외부 자료·레퍼런스 조사, UI·화면 동작 검수, README.md 등 문서화. 구현은 맡기지 않는다 |

위 분담은 기본값이다. 작업 성격이나 상황에 따라 예외가 있을 수 있고, 예외는 Claude가 판단해 JW에게 알린 뒤 적용한다.

- 워커는 작업 1건마다 새로 띄운다. 후속 지시는 같은 워커에 `send`로 보낸다.
- 같은 작업 트리를 쓰므로 파일을 수정하는 워커는 동시에 1개만 돌린다. 병렬은 읽기 전용 조사끼리만 허용한다.
- worktree는 만들지 않는다. `--worktree current`를 쓴다.
- 워커 지시문은 읽을 문서, 수정 가능 파일, 금지 사항(dev 서버·build·commit·push), 검증(`npx tsc --noEmit`, `npm run lint`), 보고 형식을 포함한다.
- 워커 보고는 그대로 믿지 않는다. Claude가 코드와 diff로 확인한 뒤 판단한다.
- 한 줄 수정 같은 작은 작업은 워커 없이 Claude가 직접 한다.
- 워커의 `git commit`·`push`는 금지한다. 커밋·푸시는 Claude가 검토 후 하고 JW에게 사후 보고한다.
- 이미 열려 있는 채팅 창에는 지시를 넣을 수 없다. 터미널 창은 `worker-start --terminal <핸들>`로 이어붙일 수 있다.

---

## 세션 시작 절차 (공통)

AGENTS.md의 `필수 시작 절차`를 따른다. 이 문서에 같은 절차를 따로 적지 않는다.

---

## 구현 규칙 (Cursor)

- TASK.json 1건만 작업한다. 범위는 goal, context, scope에 한정한다.
- scope.out에 해당하는 수정이 필요해 보이면 변경하지 말고 result에 보고한다.
- 수정할 파일을 작업 전 한 줄로 요약한다.
- 작업 중 발견한 버그나 개선점은 즉시 고치지 않고 result에 보고한다. BUG 항목 추가는 플래너가 한다.
- passes는 변경하지 않는다.
- `auto_commit` 필드가 없으면 `git add`·`commit`·`push`를 하지 않는다.
- 지시보다 나은 설계나 놓친 리스크가 보이면 반박하고 대안을 제안한다.

---

## 검증 규칙

- 플래너: TASK.json의 result와 git diff를 코드 품질 기준으로 검토한다. 기능 동작 테스트는 하지 않는다.
- JW: feature_list steps를 브라우저에서 직접 확인한다.
- "잘 될 것 같다"는 passes: true 사유가 안 된다. steps 전체가 통과하고 JW가 확인한 경우에만 true로 바꾼다.
- 하나라도 실패하면 passes: false를 유지한다.
- passes 변경은 파일에 직접 저장한 뒤 다시 읽어 반드시 확인한다.

---

## 테스트 루프

TASK.json의 done에 따른다. 로직이나 구조를 건드리는 작업은 기본으로 아래 둘을 실행한다.

1. `npx tsc --noEmit` — 타입 오류 확인
2. `npm run lint` — 린트 에러 확인

구조가 크게 바뀐 작업은 `npm run build:check`(.next-buildcheck, 실행 중 dev의 .next를 덮지 않음)를 추가한다. `npm run build`는 쓰지 않는다.

실패 시: 스스로 수정 후 재시도(최대 3회). 3회 실패하면 result에 원인과 시도 내용을 적고 status를 blocked로 둔다.

---

## 세션 종료 절차

1. TASK.json의 status를 done으로, result에 변경 요약·건너뛴 항목과 이유·검증 결과·`git diff --stat` 요약을 기록한다.
2. 테스트 루프 통과를 확인한다.
3. 커밋·푸시: `auto_commit` 필드가 없으면 하지 않는다(플래너가 검토 후 한다). 있으면 auto_commit 기준을 따른다.

---

## 규칙 문서 보강 (플래너)

검토 중 같은 종류의 실수가 docs/tasks/의 최근 result에서 2회 이상 반복되면 프로젝트에만 해당하는 규칙은 프로젝트의 `CONVENTIONS.md`에 보강하고, 공통 규칙이 필요하면 JW에게 harness-template 수정을 제안한다. 공통 파일(`HARNESS.md`·`AGENTS.md`·`CLAUDE.md`·`stacks/*.md`)은 프로젝트에서 직접 고치지 않는다.

- 특정 API 응답 구조 오해
- Supabase RLS·Auth 실수
- 컴포넌트 구조 반복 오해
- 같은 종류의 실수 (try/catch 누락, import 경로 오류 등)

패턴이 없으면 규칙 문서를 수정하지 않는다. 헌법 파일 변경은 JW의 명시적 지시가 있을 때만 하고, 변경 전에 요지를 보여준다.

---

## 회귀 테스트 (새 기능 추가 후 선택적 실행)

passes: true 항목 전체를 대상으로 steps 중 핵심 1~2개만 빠르게 확인한다. 깨진 항목은 BUG 항목으로 추가하고 새 TASK.json으로 수정한다.

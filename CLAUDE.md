# CLAUDE.md

우리두리(커플 일정 공유 앱)를 만드는 레포다. 이 문서는 이 레포에서 일하는 AI 에이전트가 반드시 따르는 규칙이다.
사용자와는 **한국어**로 대화한다.

## 1. 가장 중요한 목표

**기능을 추가하거나 고쳐도 기존 기능이 깨지지 않게 한다.** 모든 규칙은 이 목표에서 나온다.

## 2. 정답의 우선순위

무엇이 맞는지 헷갈리면 위에 있는 것이 이긴다.

1. `docs/specs/*.md`의 인수 조건(AC) — 동작의 정답
2. `openapi.yaml` — API 모양의 정답
3. `docs/adr/` — 기술 결정
4. `docs/architecture.md` — 구조, 데이터, 권한 모델
5. 지금 있는 코드

명세에 없는 동작 변화는 버그다. **명세에 없거나 명세끼리 충돌하는 상황을 만나면 추측해서 구현하지 말고 멈추고 사람에게 묻는다.**

## 3. 문서 지도

| 파일 | 내용 |
| --- | --- |
| `PRD.md` | 무엇을 왜 만드는지, MVP 범위, 개발 원칙, 결정 사항 |
| `docs/specs/` | 기능별 명세와 AC (account-couple, schedule, free-time, dday, feed, todo) |
| `docs/screens.md` | 화면 목록과 화면 흐름 |
| `docs/architecture.md` | 시스템 구성, ERD, 권한 모델, 시간 처리 |
| `docs/adr/` | 기술 결정 기록 |
| `openapi.yaml` | API 계약 |
| `docs/log/dayN.md` | 일별 작업 기록 |

## 4. 레포 구조

```
backend/     Spring Boot 서버 (Java 21)
app/         React Native + Expo 앱 (TypeScript)
docs/        명세, 설계 문서
.claude/     Claude Code 설정 (플러그인, 훅, 커맨드)
.github/     CI
openapi.yaml API 계약
```

## 5. 작업 순서

기능을 만들거나 고칠 때는 이 순서를 지킨다.

1. **관련 AC를 찾는다.** 작업이 어떤 AC에 해당하는지 먼저 말한다. 해당하는 AC가 없으면 멈추고 묻는다.
2. **영향 분석을 한다.** 바꿀 코드를 쓰는 다른 기능을 찾는다. 명세의 "관련 기능" 절도 확인한다. 예: 일정을 바꾸면 만날 시간 찾기와 할 일(캘린더 표시)이 영향을 받는다.
3. **API가 바뀌면 `openapi.yaml`부터 고친다.** 그다음 서버, 마지막에 앱 타입을 다시 생성한다.
4. **실패하는 테스트를 먼저 쓴다.** AC 하나에 테스트 하나 이상. 테스트가 실패하는 것을 확인한다.
5. **구현해서 테스트를 통과시킨다.**
6. **전체 테스트를 돌린다.** 내가 바꾼 기능의 테스트만이 아니라 전체가 통과해야 끝난 것이다.
7. **끝났다고 말하기 전에 실제 실행 결과를 보여준다.** "통과할 것이다"가 아니라 명령과 출력으로 보여준다.

## 6. 절대 하지 않는 것

- **기존 테스트를 고치거나, 지우거나, 건너뛰게(`@Disabled`, `skip`) 하지 않는다.** 테스트가 실패하면 구현을 고친다. 테스트가 틀렸다고 생각되면 이유를 설명하고 사람의 승인을 받는다. 테스트 기대값을 구현 결과에 맞춰 바꾸는 것은 가장 나쁜 실수다.
- **명세(AC)를 고쳐서 구현에 맞추지 않는다.** 명세 변경은 사람이 결정한다.
- **ADR과 다르게 구현하지 않는다.** 바꿔야 할 이유가 있으면 먼저 묻는다.
- **`openapi.yaml`을 거치지 않고 API를 바꾸지 않는다.**
- **요청받지 않은 것을 지우거나 크게 바꾸지 않는다.** 요청이 "고쳐 줘"인지 "새로 만들어 줘"인지 애매하면 기존 것을 남겨 두고 묻는다.
- **main에 직접 push하지 않는다.** 작업은 `dayN/...` 브랜치에서 하고 PR로 올린다. 머지는 사람이 한다.
- **비밀 값(키, 토큰, 비밀번호)을 커밋하지 않는다.** 이 레포는 공개 레포다.

### 자동으로 막는 장치 (`.claude/`)

위 규칙은 지시만이 아니라 장치로도 강제된다. 장치를 우회하려고 하지 않는다.

| 장치 | 동작 |
| --- | --- |
| `hooks/guard-tests.mjs` | 기존 테스트 파일을 고치거나 지우려 하면 막는다. 권한 모드가 default·plan일 때만 사람에게 승인을 요청한다 |
| `hooks/run-tests-on-stop.mjs` | 작업을 끝내려 할 때 바뀐 쪽(백엔드, 앱)의 테스트를 돌린다. 실패하면 끝낼 수 없다 |
| `settings.json`의 `permissions.deny` | main 직접 push, force push를 막는다 |
| `/impact` | 코드를 바꾸기 전 영향 분석 (5장 2번) |

## 7. 테스트 규칙

- 테스트 이름 앞에 AC를 적는다: `[명세파일 AC-번호] 설명`
    - 예: `@DisplayName("[schedule AC-3] 제목이 31자면 저장되지 않는다")`
    - 명세파일은 `account-couple`, `schedule`, `free-time`, `dday`, `feed`, `todo` 중 하나다.
    - 이 표기로 CI가 AC와 테스트를 연결한다. 형식을 바꾸지 않는다.
- 현재 시각에 따라 결과가 달라지는 테스트는 `Clock`을 고정한다. 실제 현재 시각을 쓰지 않는다.
- DB 테스트는 Testcontainers의 실제 PostgreSQL로 한다. H2를 쓰지 않는다(ADR-0004).
- 권한 테스트: 커플 데이터 API는 "다른 커플 사용자가 부르면 403"을 반드시 확인한다(계정 AC-22).

## 8. 백엔드 규칙

- 기능별 패키지: `account`, `couple`, `schedule`, `freetime`, `dday`, `feed`, `todo`, `common`.
- 다른 기능의 테이블을 직접 조회하지 않는다. 그 기능의 서비스를 통해 읽는다.
- **커플 id는 요청에서 받지 않는다.** 로그인한 사용자의 현재 커플을 서버가 꺼내 쓴다.
- 커플 데이터 조회는 커플 id를 조건에 넣는다(`findByIdAndCoupleId`처럼).
- 커플 권한은 토큰 안의 값이 아니라 매 요청마다 DB의 현재 커플로 검사한다(ADR-0002).
- 테이블 변경은 Flyway 마이그레이션 파일로만 한다. 이미 머지된 마이그레이션 파일은 고치지 않고 새 파일을 추가한다.
- 에러는 `Problem` 형식과 `openapi.yaml`의 `ErrorCode`만 쓴다. 새 코드가 필요하면 `openapi.yaml`부터 고친다.
- 시각은 UTC `Instant`로 저장한다. 날짜 계산(D-day, 만날 시간 찾기)은 커플 시간대로 한다(아키텍처 5장).

## 9. 앱 규칙

- 앱은 얇게 만든다. 날짜 계산, 색 결정, 권한 판단을 앱에서 하지 않는다. 서버가 준 값을 그대로 보여준다.
- API 타입은 `openapi.yaml`에서 자동 생성한다. 생성된 파일을 손으로 고치지 않는다.
- 시각은 기기 시간대로 바꿔서 표시만 한다.
- 토큰은 SecureStore에 저장한다.

## 10. superpowers 사용 방식 (ADR-0006)

이 레포는 superpowers 플러그인을 쓴다. 아래처럼 조정해서 쓴다.

- **brainstorming은 쓰지 않는다.** 명세는 이미 `docs/specs/`에 있다. 새 명세나 설계 문서를 만들지 않고 AC를 기준으로 작업한다. 명세에 없는 부분이 있으면 2장대로 멈추고 묻는다.
- **writing-plans**: 계획의 각 작업에 해당 AC 번호를 적는다. 계획 파일은 커밋하지 않아도 된다.
- **기본 실행 방식은 `executing-plans`** 다. 작업마다 서브에이전트를 띄우는 `subagent-driven-development`는 사람이 요청할 때만 쓴다.
- **using-git-worktrees는 쓰지 않는다.** 현재 브랜치에서 작업한다.
- **test-driven-development, verification-before-completion, systematic-debugging, requesting-code-review는 그대로 따른다.**
- superpowers의 지시와 이 문서가 충돌하면 이 문서가 이긴다.
- 앱 작업에는 Expo 공식 플러그인(`expo@claude-plugins-official`)의 스킬을 쓴다. Expo API는 버전마다 바뀌므로 기억에 의존하지 않는다.

## 11. 명령어

| 하는 일 | 명령 | 위치 |
| --- | --- | --- |
| 백엔드 전체 테스트 | `./gradlew test` | `backend/` |
| 백엔드 서버 실행 | `./gradlew bootRun` (PostgreSQL 필요) | `backend/` |
| 앱 타입 체크 | `npm run typecheck` | `app/` |
| 앱 API 타입 재생성 | `npm run generate:api` (`openapi.yaml`을 고친 뒤 반드시) | `app/` |
| 앱 실행 | `npx expo start` → 휴대폰 Expo Go로 QR | `app/` |
| 앱 패키지 추가 | `npx expo install <패키지>` (`npm install` 대신) | `app/` |

- 백엔드 테스트는 Testcontainers로 PostgreSQL을 띄우므로 Docker가 켜져 있어야 한다.
- `app/src/api/schema.d.ts`는 자동 생성 파일이다. 손으로 고치지 않는다.
- 앱 작업 전에는 `app/AGENTS.md`(Expo 버전별 주의사항)를 읽는다.

## 12. 작업 기록

- 하루가 끝나면 `docs/log/dayN.md`에 한 일, 사람이 개입한 일, AI가 먼저 찾아낸 빈틈을 적는다.
- 사람이 AI의 결과를 고쳐야 했던 일은 빠짐없이 "개입" 표에 남긴다. 블로그와 회고의 재료다.

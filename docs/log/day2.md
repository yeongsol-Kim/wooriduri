# 2일차 기록 (진행 중)

- 시작: 2026-12-13 약 18:00 KST (첫 커밋 18:19)
- 브랜치: `day2/design-and-setup`
- 중간 정리: 2026-12-13 20:17 KST. 클라우드 세션에서 맥의 Claude 데스크톱(로컬)으로 옮기기 전에 남긴다

## 오늘의 목표
데이터 구조와 API를 고정하고, AI가 규칙대로만 일하도록 환경을 만든다.

## 완료 기준
- [ ] 일부러 실패하는 테스트를 넣은 PR이 CI에서 막힌다

## 진행 상황

| # | 할 일 | 상태 | 결과물 |
| --- | --- | --- | --- |
| 0 | superpowers 플러그인 설치 | 완료 | `.claude/settings.json`, ADR-0006 |
| 1 | 아키텍처 | 완료 | `docs/architecture.md` (시스템 구성, ERD 10개 테이블, 권한 모델, 시간 처리) |
| 2 | ADR | 완료 | `docs/adr/0001~0006` |
| 3 | API 계약 | 완료 | `openapi.yaml` (API 36개, ErrorCode 18개). Redocly 검사 통과 |
| 4 | 레포 구조와 작업 규칙 | 완료 | `CLAUDE.md`, `README.md` |
| 5 | `.claude/` 장치 | 완료 | 테스트 보호 훅, 종료 시 테스트 훅, `/impact`, main·force push 금지 |
| 6 | 빈 백엔드·앱 프로젝트 | 완료 | `backend/` (Spring Boot 4.2.0), `app/` (Expo SDK 58) |
| 6-1 | 아이폰 Expo Go로 첫 화면 띄우기 | 완료 | 아이폰 Expo Go에 "우리두리" 첫 화면이 떴다. 로컬 백엔드 테스트, 앱 타입 체크 통과 |
| 7 | GitHub Actions | 작성 완료 (GitHub에서 실행 확인 남음) | `.github/workflows/ci.yml`, `.github/workflows/test-guard.yml`, `.github/scripts/` |
| 8 | main 브랜치 보호 | **남음** | 깃허브 설정 (사람이 한다) |
| 9 | 완료 기준 확인 | **남음** | 실패하는 테스트를 넣은 PR이 CI에서 막히는지 |
| 10 | 블로그 2편 | **남음** | |

## 다음 할 일 (새 세션은 여기서 시작)

### 7. GitHub Actions (작성 완료, GitHub에서 실행 확인 남음)
| 검사 | job 이름 | 어디서 |
| --- | --- | --- |
| 1. 백엔드 테스트 | 백엔드 테스트 | `ci.yml` (Testcontainers, 러너의 Docker) |
| 2. 앱 타입 체크 | 앱 타입 체크와 API 타입 최신 여부 | `ci.yml` |
| 3-1. 앱 타입이 최신인지 | 위와 같은 job | `npm run generate:api` 후 `git diff --exit-code` |
| 3-2. 서버 문서와 계약 비교 | API 계약 검사 | `ci.yml` → `check-api-contract.sh` (서버를 띄워 `/v3/api-docs`를 받아 `compare-api-contract.mjs`로 비교) |
| 4. 테스트 개수 감소 | 테스트 개수 감소 검사 | `test-guard.yml` → `count-tests.mjs` |
| 5. 명세 없는 테스트 수정 | 명세 변경 없는 테스트 수정 검사 | `test-guard.yml` → `check-test-changes.mjs` |

- 로컬 확인: API 계약 검사를 실제 서버와 PostgreSQL로 끝까지 돌려 통과(계약 36개 중 구현 0개). 가짜 서버 문서로 "다른 API"와 "계약에 없는 API"를 막는 것도 확인. 테스트 보호 검사는 임시 git 레포에서 시나리오 7개(삭제, `@Disabled`, 명세와 함께 수정, `[infra]` 수정과 라벨, 새 파일, 명세 일부만 수정, 파일 삭제)로 확인
- 3일차에 첫 API를 만들면 확인할 것: springdoc은 `produces`를 적지 않으면 응답 미디어 타입을 `*/*`로 내보내고, `@ExceptionHandler`의 에러 응답을 모든 API에 붙인다. 계약은 `application/json`과 API별 에러 코드를 적어 두었으므로 첫 API에서 비교가 어긋나면 서버 쪽 설정이나 애너테이션으로 맞춘다(계약을 서버에 맞추지 않는다)

### 8~9. 브랜치 보호와 완료 기준 확인
- main 브랜치 보호: CI 통과 전 머지 불가 (사람이 깃허브 설정에서)
- 확인용 PR: 일부러 실패하는 테스트를 넣고 CI가 막는지 본 뒤 닫는다

## 로컬 환경으로 옮기며 겪은 일
- 맥에 Node.js가 없었다. Homebrew로 Node 26.15.0을 설치했다(Expo SDK 58 지원 범위: `^22.13 || ^24.3 || >=26`). CI도 같은 버전으로 맞춘다
- 디스크가 꽉 차서(남은 공간 1.3GB) Docker가 멈췄고, 백엔드 테스트가 Testcontainers에서 실패했다. 사람이 디스크를 비운 뒤 Docker Desktop을 완전히 종료했다가 다시 켜야 살아났다
- SDK 58의 Expo Go는 실제 아이폰에서 개발 서버를 열 때 맥의 Expo CLI(`npx expo login`)와 Expo Go가 같은 Expo 계정으로 로그인되어 있어야 한다. 로그인하지 않으면 기기에만 오류가 뜨고 맥 터미널에는 경고가 없다([문서](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/))

## 오늘 정한 것
- 다시 연결할 때 사람 색은 따로 처리하지 않는다. 출시 후 색 설정 기능을 만든다
- 다른 사람과 새로 커플이 되면 지난 개인 일정도 새 상대에게 보인다 (명세대로)
- superpowers를 쓰되 brainstorming, worktree는 쓰지 않고 executing-plans를 기본으로 한다
- Flyway로만 테이블을 바꾼다 (ADR-0004)
- 날짜칸 색, 수정 가능 여부는 서버가 계산해서 준다 (원칙 6)
- `openapi-typescript`는 TypeScript 6을 지원하지 않아서 앱 의존성에 넣지 않고 `npx`로 버전을 고정해 실행한다
- Expo 공식 Claude 플러그인을 켠다 (세션당 약 4,200토큰, 텔레메트리는 기본 꺼짐)
- 작업 환경을 클라우드 세션에서 맥의 Claude 데스크톱으로 옮긴다. 앱 확인(Expo Go, 3일차 Maestro)이 맥에서만 되기 때문이다
- CI 테스트 보호 검사의 세부 규칙
    - 명세가 없는 테스트([infra] 등)나 명세와 관계없는 테스트 수정은 사람이 PR에 `test-change-approved` 라벨을 붙여 승인한다 (PRD 원칙 4)
    - 테스트 수는 실행하지 않고 코드에서 센다. `@Disabled`, `skip`이 붙은 테스트는 따로 세고, 늘어나면 실패한다
    - API 계약 비교는 서버에 구현된 API만 엄격하게 비교한다. 계약에만 있는 API는 목록만 보여 주고 막지 않는다. 설명, 예시, 인증(security)은 비교하지 않는다
- CI의 Node 버전은 루트 `.nvmrc`(26)로 맞춘다

## 개입 기록
| 상황 | AI가 한 것 | 내가 한 것 | 재발 방지 조치 |
| --- | --- | --- | --- |
| superpowers 도입 검토 | 포트폴리오에서 보여줄 것이 흐려진다며 필요한 스킬만 골라 직접 다시 만들자고 제안했다 | 목표는 앱을 만드는 것이고, 플러그인으로 해결되면 직접 만들 이유가 없다고 반박했다 | 도구로 해결되는 것은 쓰고, 도구에 없는 강제 장치(훅, CI)만 직접 만든다는 원칙을 ADR-0006에 적었다 |

## AI가 먼저 찾아낸 빈틈
- openapi를 쓰면서 명세를 다시 읽다가, 아키텍처 ERD에 빠진 칸 2개를 찾았다: 일정 동시 수정 감지용 `version`(일정 AC-18), 할 일을 완료한 사람 `done_by_id`(할 일 AC-6)
- Expo 템플릿이 `app/.claude/`에 만든 플러그인 설정이 하위 폴더라 동작하지 않는 것을 찾아 최상위로 옮겼다
- 훅의 한계: Bash 패턴 검사로는 스크립트를 통한 테스트 수정을 못 잡는다. 그래서 CI의 "명세 변경 없는 테스트 수정 검사"가 마지막 방어선이다
- CI의 한계: PR 안에서 검사 스크립트를 느슨하게 고치면 그 PR은 통과할 수 있다. 그래서 테스트 보호 검사는 PR이 아니라 기준 브랜치(main)에 있는 스크립트로 돌린다. 다만 워크플로 파일(`.github/workflows/`) 자체를 고치는 것은 CI로 막을 수 없으므로, `.github/`가 바뀐 PR은 사람이 직접 읽고 머지한다

## 블로그 2편 메모
- 흐름: AI가 기존 기능을 망가뜨리는 이유 → superpowers로 "일하는 방식"을 해결 → 스킬은 지시라서 어길 수 있다 → 어겨도 막히는 장치(훅, CI, 브랜치 보호)를 직접 만들었다
- 1일차 개입(다이어그램 삭제)이 CLAUDE.md 규칙("애매하면 남겨 두고 묻는다")이 된 예시
- 계약에 없는 값(`fill: 'YELLOW'`)을 쓰면 앱 타입 체크에서 바로 막히는 예시
- superpowers를 직접 만들자고 했다가 반박당한 개입

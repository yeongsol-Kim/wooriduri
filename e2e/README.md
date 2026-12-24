# E2E 실행 환경

`app/.maestro/`의 Maestro 흐름을 돌리는 데 필요한 서버 의존성, 공통 흐름, 실행 스크립트를 둔다.
흐름 하나하나의 설명은 `app/.maestro/README.md`, 이 폴더는 그 흐름들을 돌리는 판이다.

| 파일 | 하는 일 |
| --- | --- |
| `compose.yml`, `up.sh` | 로컬(Docker): PostgreSQL 5432, Redis 6380(저장 안 함), SeaweedFS S3 8333과 사진 버킷 |
| `up-macos.sh` | CI(macOS 러너, Docker 없음): 같은 것을 Homebrew로 띄운다 |
| `run.sh` | `app/.maestro/`의 흐름을 하나씩 돌린다. 흐름마다 E2E Redis의 게스트 생성 횟수를 지운다 |
| `flows/` | 여러 흐름이 같이 쓰는 조각. 테스트로 세지 않도록 `.maestro/` 밖에 둔다 |
| `media/` | 추억 흐름이 기기 사진첩에 넣는 사진 두 장(앱 아이콘으로 만든 것) |

## E2E 시나리오 (docs/screens.md)

| 흐름 | AC | 확인하는 것 |
| --- | --- | --- |
| `e2e-1-connect.yaml` | account-couple AC-8, 10 | 닉네임 → 초대 만들기 → 상대가 코드 입력 → 둘 다 연결 완료 |
| `e2e-2-schedule-color.yaml` | schedule AC-1, 7, 9-5 | 끝 미정 일정 → 날짜칸이 내 색 → 상대에게도 보임 |
| `e2e-3-dday.yaml` | dday AC-1, 2 | 사귄 날 설정 → 홈에 며칠째 |
| `e2e-4-meet.yaml` | free-time AC-1, 2 | 두 사람 일정 → 만날 시간이 바뀜 |
| `e2e-5-memory.yaml` | feed AC-1, 11, 18 | 사진 2장 추억 → 맨 위 → 상대 리액션 |
| `e2e-6-unlink.yaml` | account-couple AC-19 | 연결 해제 → 추억과 상대 일정이 사라짐 |

기기가 하나라 상대 쪽(게스트 만들기, 코드 입력, 일정 넣기, 리액션)은 `app/.maestro/scripts/`의 JS가 서버 API로 한다.
날짜칸 색은 눈으로 볼 수 없어서 날짜칸 이름표(`12일, 오늘, e2e-나 일정`)로 확인한다. 이름표는 캘린더 범례와 같은 말이다.

## 로컬에서 돌리기

1. 서버 의존성: 레포 루트에서 `e2e/up.sh` (끄기: `docker compose -f e2e/compose.yml down`)
2. 백엔드: `up.sh`가 출력하는 환경 변수로 `backend/`에서 `./gradlew bootRun`
3. 앱: `app/`에서 `EXPO_PUBLIC_API_URL=http://localhost:8080 CI=1 npx expo start --port 8083`
   - `CI=1`이면 파일 변경을 감시하지 않는다. 앱 코드를 바꿨으면 Expo를 다시 띄운다(안 그러면 옛 번들로 통과한다)
4. iOS 시뮬레이터에 Expo Go(앱 SDK와 같은 버전)를 깔고 켜 둔다
5. 레포 루트에서:

```bash
APP_URL=exp://127.0.0.1:8083 e2e/run.sh
```

- 일부만: `e2e/run.sh e2e-5` (흐름 이름에 그 글자가 든 것만)
- 기기 고르기: `DEVICE=<시뮬레이터 UDID>`, maestro가 PATH에 없으면 `MAESTRO=~/.local/maestro/bin/maestro`
- 게스트는 IP당 1시간에 10명까지다(계정 AC-4). 흐름 하나가 둘(나, 상대)을 만들어서 `run.sh`가 흐름마다 E2E Redis(6380)의 `guest-creation:*`만 지운다. 다른 Redis는 건드리지 않는다

## 알아 둘 것

- Expo Go의 떠 있는 톱니(Tools button)는 오른쪽 위 + 버튼과 설정 버튼을 덮는다. `flows/start-as-guest.yaml`이 개발 메뉴에서 끈다
- 사진 고르기 화면은 사진첩을 처음 불러올 때 20초 넘게 걸리기도 한다
- 오래 돌리면 Maestro iOS 드라이버 연결이 끊기기도 한다(`Transport unreachable`). 흐름 문제가 아니라 시뮬레이터를 다시 켜면 된다
- Android 에뮬레이터에서는 돌리지 않았다. 사진 고르기·열기 대화상자·개발 메뉴가 달라서 갈래가 필요하다

## CI

`.github/workflows/e2e.yml`이 PR마다 macOS 러너의 iOS 시뮬레이터에서 `run.sh`를 돌린다.
서버 의존성은 `up-macos.sh`, Expo Go는 Expo 버전 API가 알려 주는 시뮬레이터용 빌드를 받아 깐다.
실패하면 Maestro 기록과 서버·Expo 로그를 `e2e-debug-<묶음 번호>`로 올린다.

- 러너 3대가 흐름을 나눠 동시에 돌린다. `run.sh`가 `SHARD`, `SHARDS`를 받아 파일 이름 순서로 돌아가며 나눈다. 흐름을 더해도 손으로 나눌 필요가 없다. 로컬에서도 `SHARD=2 SHARDS=3 e2e/run.sh`로 같은 묶음을 돌릴 수 있다
- PR에서는 `app/`, `backend/`, `e2e/`, `openapi.yaml`, `.nvmrc`, 이 워크플로가 바뀔 때만 돈다. 문서만 바뀐 PR은 건너뛴다. main에 들어간 뒤에는 늘 돈다
- 이 검사를 필수 검사로 정하면 건너뛴 PR이 머지를 계속 기다린다. 그때는 건너뛸 때도 통과로 끝나게 바꾼다
- 막 켠 러너에서는 Maestro가 시뮬레이터에 처음 붙는 데 10분 넘게 걸릴 때가 있다. 흐름 전에 `e2e/flows/warm-up.yaml`로 한 번 붙여 둔다(15분까지 기다리고 한 번 더). 그래도 흐름에서 붙지 못하면 `run.sh`가 그 흐름만 한 번 더 돌린다
- 러너가 모자라면(GitHub macOS 용량) 묶음 하나가 러너를 얻지 못하고 취소될 수 있다. 그때는 다시 돌린다

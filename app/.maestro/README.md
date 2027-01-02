# Maestro E2E

앱 화면 흐름을 시뮬레이터에서 자동으로 확인한다. yaml 파일 하나가 테스트 하나다(`count-tests.mjs`).
흐름 이름과 첫 줄 주석에 해당 AC를 `[명세파일 AC-번호]`로 적는다.

| 파일 | AC | 확인하는 것 |
| --- | --- | --- |
| `schedule-private-badge.yaml` | schedule AC-21 | 나만 보기 일정에만 캘린더 목록·상세에 "나만 보기"가 보인다 |
| `schedule-couple-not-private.yaml` | schedule AC-26 | 나만 보기를 켠 뒤 우리 일정을 고르면 나만 보기가 꺼진다 |
| `schedule-not-busy-badge.yaml` | schedule AC-27, 31 | 바쁘지 않음을 켜고 저장하면 상세에 "바쁘지 않음"이 보이고, 수정에서 끄면 사라진다 |
| `legal-links.yaml` | account-couple AC-30, 31 | 닉네임 화면에 약관 동의 안내가 보이고, 안내의 두 링크와 설정의 두 줄로 이용약관·개인정보처리방침이 앱 안 브라우저로 열린다 |
| `home-room.yaml` | schedule AC-33, account-couple AC-34 | 홈은 오늘 일정을 2개까지 보여 주고, 내 캐릭터의 머리 모양을 바꾸면 저장된다 |
| `e2e-1-connect.yaml` | account-couple AC-8, 10 | E2E-1 초대 코드로 커플 연결 |
| `e2e-2-schedule-color.yaml` | schedule AC-1, 7, 9-5 | E2E-2 끝 미정 일정이 내 색으로 칠해지고 상대에게도 보인다 |
| `e2e-3-dday.yaml` | dday AC-1, 2 | E2E-3 사귄 날을 정하면 홈에 며칠째가 보인다 |
| `e2e-4-meet.yaml` | free-time AC-1, 2 | E2E-4 두 사람이 일정을 넣으면 만날 시간이 바뀐다 |
| `e2e-5-memory.yaml` | feed AC-1, 11, 18 | E2E-5 사진 2장으로 추억을 남기면 맨 위에 보이고 상대가 리액션한다 |
| `e2e-6-unlink.yaml` | account-couple AC-19 | E2E-6 연결을 해제하면 추억과 상대 일정이 사라진다 |

E2E-1~6은 `docs/screens.md`의 E2E 시나리오다. 기기가 하나라 상대 쪽은 `scripts/`의 JS가 서버 API로 한다.
여러 흐름이 같이 쓰는 조각(새 게스트로 시작, 상대와 연결, 사진 두 장 고르기)은 테스트로 세지 않도록 `e2e/flows/`에 둔다.
서버 의존성 띄우기와 한꺼번에 돌리기(`e2e/run.sh`), CI는 `e2e/README.md`를 본다.

## 준비

- Maestro CLI (`~/.local/maestro/bin/maestro`), iOS 시뮬레이터에 Expo Go(앱 SDK와 같은 버전)
- 백엔드: PostgreSQL, Redis를 띄우고 `backend/`에서 `./gradlew bootRun` (기본 `http://localhost:8080`)
- 앱: `app/`에서 서버 주소를 넣어 Expo를 띄운다

```bash
EXPO_PUBLIC_API_URL=http://localhost:8080 CI=1 npx expo start --port 8083
```

`CI=1`이면 Metro가 파일 변경을 감시하지 않는다. 앱 코드를 바꿨으면 Expo를 다시 띄운다.

## 실행

`app/`에서:

```bash
MAESTRO_CLI_NO_ANALYTICS=1 maestro test -e APP_URL=exp://127.0.0.1:8083 .maestro/
```

- `APP_URL`을 빼면 `exp://127.0.0.1:8081`을 연다. 서버 주소가 다르면 `-e API_URL=...`도 넘긴다(상대 게스트를 만드는 `scripts/partner-invite.js`가 쓴다).
- iOS 시뮬레이터에서 처음 돌릴 때 드라이버 설치가 오래 걸리면 `MAESTRO_DRIVER_STARTUP_TIMEOUT=240000`을 붙인다.
- 흐름마다 새 게스트를 만든다(A1 흐름은 상대까지 둘). 같은 IP에서 1시간에 게스트 10개를 넘으면 서버가 429를 준다(계정 AC). 로컬에서 여러 번 돌리면 Redis의 `guest-creation:*` 키를 지운다.

## 지금 확인한 범위

- iOS 시뮬레이터(iPhone 17, iOS 26.3), Expo Go 58.0.9에서 두 흐름 모두 통과했다.
- 앱 코드를 일부러 망가뜨려 보고(우리 일정을 골라도 나만 보기를 그대로 두기, 상세 배지 조건 뒤집기) 각 흐름이 실패하는 것을 확인했다.
- Android 에뮬레이터에서는 아직 돌리지 않았다.

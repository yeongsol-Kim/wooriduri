# 아키텍처

> 상태: 초안 · 2일차 · 기준 문서: `PRD.md`, `docs/specs/*.md`

이 문서는 우리두리가 어떤 부품으로 이루어져 있고, 데이터를 어떻게 저장하며, 누가 어떤 데이터에 접근할 수 있는지 정한다. 동작의 정답은 명세의 인수 조건(AC)이고, 이 문서는 그 동작을 어떤 구조로 만들지 적는다.

## 1. 시스템 구성

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f5f5f5","primaryTextColor":"#111111","primaryBorderColor":"#555555","lineColor":"#555555","clusterBkg":"#fafafa","clusterBorder":"#999999"}}}%%
flowchart LR
    subgraph phone["휴대폰 (iOS, Android)"]
        app["우리두리 앱<br/>React Native + Expo"]
    end

    subgraph server["서버"]
        api["API 서버<br/>Spring Boot"]
        jobs["정리 작업<br/>(같은 서버, 스케줄러)"]
    end

    db[("PostgreSQL")]
    redis[("Redis<br/>요청 횟수 제한")]
    s3[("S3<br/>사진 저장소")]
    web["초대 안내 웹 페이지<br/>(API 서버가 제공)"]

    app -- "HTTPS + JWT" --> api
    app -- "업로드 URL로 사진 직접 올리기<br/>보기 URL로 사진 보기" --> s3
    api --> db
    api --> redis
    api -- "업로드·보기 URL 발급<br/>올라온 사진 확인" --> s3
    jobs --> db
    jobs --> s3
    web -. "앱이 없을 때 링크가 여는 곳" .- api
```

| 부품 | 하는 일 | 이유 |
| --- | --- | --- |
| 앱 | 화면 표시와 입력만 한다. 계산은 서버 결과를 그대로 보여준다 | 원칙 6. 내가 검증하기 쉬운 곳(백엔드)에 로직을 둔다 |
| API 서버 | 모든 규칙, 계산, 권한 검사 | 테스트로 AC를 확인하는 곳이 한 곳이 된다 |
| 정리 작업 | 해제 7일 지난 커플 데이터, 24시간 지난 안 쓰인 사진, 방치 게스트를 지운다(매일). 지울 목록의 사진 파일을 S3에서 지운다(10분마다) | 서버가 한 대라서 별도 배치 서버 없이 스케줄러로 충분하다 |
| PostgreSQL | 모든 데이터 | 테스트도 Testcontainers로 같은 DB를 쓴다 |
| Redis | 게스트 생성 제한(IP당), 초대 코드 입력 제한(사용자당) | 횟수와 만료 시간을 다루기 쉽다 |
| S3 | 사진 파일 | 사진이 서버를 거치지 않아 서버 부하와 비용이 줄어든다 |
| 초대 안내 웹 페이지 | 앱이 없는 사람에게 스토어 링크와 초대 코드를 보여준다(AC-12) | 지연 딥링크는 MVP에서 하지 않는다 |

## 2. 백엔드 구조

기능별로 패키지를 나눈다. 한 기능을 고칠 때 영향 범위를 패키지 단위로 볼 수 있게 하기 위해서다.

```
backend/src/main/java/.../wooriduri/
├── account/     게스트 계정, 닉네임, 토큰, 탈퇴, 소셜 계정 연결
├── couple/      초대, 연결, 해제, 커플 시간대, 사귄 날
├── schedule/    일정
├── freetime/    만날 시간 찾기 (일정을 읽기만 한다)
├── dday/        D-day 계산 (사귄 날을 읽기만 한다)
├── feed/        게시물, 사진, 리액션, 신고
├── todo/        할 일
└── common/      인증, 커플 권한 검사, 에러 형식, 시간(Clock)
```

규칙:
- **다른 기능의 데이터는 그 기능의 서비스를 통해서만 읽는다.** 예: `freetime`은 `schedule`의 테이블을 직접 조회하지 않고 `schedule`이 제공하는 조회 메서드를 쓴다. 일정 저장 방식이 바뀌어도 만날 시간 찾기가 깨지지 않게 하기 위해서다.
- **빈 시간 계산은 DB와 상관없는 순수 함수로 만든다.** 입력은 바쁜 구간 목록과 시간대, 출력은 빈 구간 목록이다. 테스트하기 쉽고, 장기 비전의 "지금 일정 중인가"에도 그대로 쓴다.
- **현재 시각은 `Clock`으로 주입한다.** "오늘", "이미 지난 시간", "24시간 뒤 만료"를 테스트에서 고정할 수 있어야 한다.

## 3. 데이터 구조 (ERD)

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f5f5f5","primaryTextColor":"#111111","primaryBorderColor":"#555555","lineColor":"#555555"}}}%%
erDiagram
    USERS ||--o{ REFRESH_TOKEN : has
    USERS ||--o{ SOCIAL_IDENTITY : links
    USERS ||--o{ INVITE : creates
    COUPLE ||--o{ USERS : "현재 커플 (couple_id)"
    COUPLE ||--o{ SCHEDULE : "우리 일정"
    USERS ||--o{ SCHEDULE : "만든 사람"
    COUPLE ||--o{ TODO : "우리 할 일"
    USERS ||--o{ TODO : "만든 사람"
    COUPLE ||--o{ POST : has
    POST ||--o{ PHOTO : "사진 1~20장"
    COUPLE ||--o{ PHOTO : "커플 경로"
    POST ||--o{ REACTION : has
    USERS ||--o{ REACTION : leaves
    POST ||--o{ POST_REPORT : has
    USERS ||--o{ POST_REPORT : "신고한 사람"
    PHOTO ||..o{ PHOTO_FILE_DELETION : "지워지면 트리거가 기록"

    USERS {
        bigint id PK
        varchar nickname "1~10자"
        char tag "4자리, (nickname, tag) 유일"
        varchar hair_style "SHORT(기본), PART, CURLY, BOB, LONG, PONY. 홈 캐릭터의 머리 모양"
        bigint couple_id FK "현재 커플, 없으면 null"
        timestamptz last_active_at "방치 게스트 정리 기준"
        timestamptz created_at
    }
    REFRESH_TOKEN {
        bigint id PK
        bigint user_id FK
        varchar token_hash "원문은 저장하지 않는다"
        timestamptz expires_at "90일"
        timestamptz used_at "사용하면 기록, 재사용 시 401"
    }
    SOCIAL_IDENTITY {
        bigint id PK
        bigint user_id FK
        varchar provider "KAKAO, APPLE"
        varchar subject "(provider, subject) 유일"
    }
    INVITE {
        bigint id PK
        bigint inviter_id FK
        char code "6자리, 유효한 것끼리 유일"
        varchar link_token "링크용 추측 불가 값"
        varchar timezone "초대 만든 기기의 시간대"
        varchar status "ACTIVE, USED, REVOKED"
        timestamptz expires_at "24시간"
    }
    COUPLE {
        bigint id PK
        bigint inviter_id "사람 색 주황"
        bigint invitee_id "사람 색 파랑"
        varchar timezone "커플 시간대"
        date started_on "사귄 날, 없으면 null"
        varchar status "ACTIVE, DISSOLVED"
        timestamptz dissolved_at "7일 보관 기준"
    }
    SCHEDULE {
        bigint id PK
        varchar kind "PERSONAL, COUPLE"
        bigint owner_id FK "만든 사람"
        bigint couple_id FK "COUPLE일 때만"
        varchar title "1~30자"
        boolean all_day
        timestamptz start_at "시간 일정"
        timestamptz end_at "시간 일정, 끝 미정이면 null"
        date start_date "종일 일정"
        date end_date "종일 일정"
        varchar location "최대 50자"
        text memo "최대 500자"
        int version "동시 수정 감지 (일정 AC-18)"
    }
    TODO {
        bigint id PK
        varchar kind "PERSONAL, COUPLE"
        bigint owner_id FK
        bigint couple_id FK "COUPLE일 때만"
        varchar title "1~50자"
        date due_date
        timestamptz done_at "null이면 미완료"
        bigint done_by_id FK "완료한 사람 (할 일 AC-6)"
        timestamptz created_at
    }
    POST {
        bigint id PK
        bigint couple_id FK
        bigint author_id FK
        varchar title "최대 30자, null이면 없음"
        date start_date "추억 날짜(기간이면 시작 날)"
        date end_date "기간의 끝 날, 하루면 null"
        varchar place "최대 50자, null이면 없음"
        varchar content "최대 300자"
        timestamptz created_at "올린 시각"
    }
    PHOTO {
        bigint id PK
        bigint couple_id FK
        bigint uploader_id FK
        bigint post_id FK "게시물에 붙기 전에는 null"
        int position "게시물 안 순서"
        varchar caption "사진 설명, 최대 100자"
        varchar object_key "couples/{coupleId}/..."
        int size_bytes "최대 2MB"
        timestamptz created_at "24시간 뒤 미사용이면 삭제"
    }
    REACTION {
        bigint post_id PK
        bigint user_id PK "한 사람당 하나"
        varchar emoji "5종류"
    }
    POST_REPORT {
        bigint id PK "운영자 알림에 쓰는 신고 번호"
        bigint post_id FK "게시물이 지워지면 함께 삭제"
        bigint reporter_id FK "(post_id, reporter_id) 유일"
        varchar reason "INAPPROPRIATE | VIOLENT | OTHER"
        timestamptz created_at
    }
    PHOTO_FILE_DELETION {
        bigint id PK
        varchar object_key "S3에서 지울 파일"
        timestamptz created_at
    }
```

### 설계 결정

1. **현재 커플은 `users.couple_id` 한 칸으로 표현한다.** 한 사람이 동시에 두 커플에 속하는 일이 구조적으로 불가능해진다. 연결할 때 두 사용자 행을 잠그고(`SELECT ... FOR UPDATE`) 둘 다 `couple_id`가 비어 있는지 확인한다. 초대 행도 함께 잠가서, 같은 코드를 두 사람이 동시에 넣어도 한 명만 성공한다(AC-16, AC-18).
2. **해제해도 `couple` 행은 지우지 않는다.** `status = DISSOLVED`, `dissolved_at`을 기록하고 두 사람의 `couple_id`를 비운다. 7일 안에 같은 두 사람이 다시 연결하면 그 행을 다시 `ACTIVE`로 바꿔서 데이터가 그대로 돌아온다(AC-20). 7일이 지나면 정리 작업이 커플 데이터와 함께 지운다(AC-21).
3. **일정과 할 일은 `kind`로 개인/우리를 나눈다.** 개인 데이터는 `couple_id`가 없어서 커플 해제·재연결과 상관없이 만든 사람 계정에 남는다(데이터 소유 표). 우리 데이터는 `couple_id`로 묶여서 커플과 함께 보관·삭제된다.
4. **커플 데이터에도 만든 사람(`owner_id`, `author_id`, `uploader_id`)을 남긴다.** 탈퇴하면 "내가 만든 커플 데이터는 즉시 삭제, 상대가 만든 것은 7일 보관"을 구분해야 하기 때문이다(AC-27).
5. **사진은 업로드 URL을 발급할 때 `photo` 행을 먼저 만든다.** 게시물에 붙지 않은 사진은 `post_id`가 null로 남아서, 24시간 뒤 정리 작업이 S3 파일과 함께 지운다. 커플당 1,000장 제한은 이 테이블에서 게시물에 붙은 사진을 센다. 사진 행은 게시물 삭제, 탈퇴, 커플 정리 등 외래 키 CASCADE로도 지워지므로, 어느 길이든 DB 트리거가 파일 주소를 `photo_file_deletion`에 적고 10분마다 도는 작업이 S3에서 지운다(사람 결정, 2026-12-18).
6. **시간 일정은 UTC 절대 시각, 종일 일정은 날짜로 저장한다.** 일정 명세의 정책 값 그대로다. 한 테이블에 두 형태를 두고, DB 제약으로 `all_day`에 맞는 칸만 채워지게 한다.
7. **일정은 `version`으로 동시 수정을 감지한다.** 수정 요청에 불러올 때의 `version`을 담고, 서버 값과 다르면 409를 준다. 먼저 저장한 사람의 내용이 덮어써지지 않는다(일정 AC-18).
8. **리프레시 토큰은 해시만 저장하고 한 번 쓰면 끝이다.** 갱신할 때마다 새 토큰을 주고 이전 토큰에 `used_at`을 기록한다. 이미 쓴 토큰이 다시 오면 401이다(AC-5, AC-6).
9. **추억 날짜는 시각이 아니라 날짜(`date`)로 저장한다.** 종일 일정처럼 시간대와 상관없는 "그날"이다. 날짜를 보내지 않았을 때의 오늘과 미래 날짜 검사는 서버가 커플 시간대로 계산한다(피드 AC-25, 27). 피드는 `(start_date, created_at, id)` 내림차순, 올린 순은 `(created_at, id)` 내림차순 커서로 읽는다.

## 4. 권한 모델

커플 데이터는 그 커플 두 사람만 볼 수 있다. 이 규칙이 하나라도 빠지면 다른 커플의 사진이 보이는 사고가 나므로, **API마다 따로 검사하지 않고 공통 구조로 강제한다.**

### 누가 무엇을 할 수 있나

| 데이터 | 보기 | 만들기 | 수정·삭제 |
| --- | --- | --- | --- |
| 내 일정 | 나, 현재 내 커플 상대 (나만 보기 일정은 상대에게 시간만) | 나 (커플 아니어도 가능) | 나 |
| 우리 일정 | 커플 두 사람 | 커플 두 사람 | 커플 두 사람 |
| 개인 할 일 | 나만 (상대도 못 봄) | 나 | 나 |
| 우리 할 일 | 커플 두 사람 | 커플 두 사람 | 커플 두 사람 |
| 게시물 | 커플 두 사람 | 커플 두 사람 | 올린 사람 (feed AC-17) |
| 리액션 | 커플 두 사람 | 커플 두 사람 | 남긴 사람 |
| 게시물 신고 | 운영자만 (상대에게 알리지 않음) | 게시물을 올리지 않은 상대 (feed AC-31, 32) | 신고한 사람이 이유만 (feed AC-33) |
| 사귄 날, 커플 시간대 | 커플 두 사람 | 커플 두 사람 | 커플 두 사람 |

### 검사 순서

모든 요청은 아래 순서를 거친다.

1. **인증**: JWT가 없거나 만료됐으면 401.
2. **커플 필요 여부**: 커플 기능(피드, 만날 시간 찾기, 우리 일정 등)인데 `couple_id`가 없으면 커플 연결 필요 에러(AC-23).
3. **대상 데이터의 소속 확인**: id로 데이터를 찾은 뒤, 그 데이터의 `couple_id`(또는 개인 데이터의 `owner_id`)가 요청한 사람과 맞지 않으면 403(AC-22). 없는 id면 404.
4. **동작 권한**: 상대 게시물 수정처럼 커플이어도 안 되는 동작은 403.

### 빠뜨리지 않게 하는 장치

- **커플 id는 요청에서 받지 않는다.** URL이나 본문에 `coupleId`를 두지 않고, 항상 로그인한 사용자의 `couple_id`를 서버가 꺼내 쓴다. 다른 커플의 id를 넣어 볼 방법 자체가 없다.
- **커플 데이터 조회는 커플 id를 필수 인자로 받는다.** 리포지토리 메서드를 `findByIdAndCoupleId`처럼 만들고, 커플 id 없이 조회하는 메서드를 서비스에서 쓰지 않는다.
- **권한 테스트를 API 목록으로 돌린다.** OpenAPI에 있는 커플 데이터 API 전체를 대상으로 "다른 커플 사용자가 부르면 403"을 확인하는 테스트를 하나 만든다. 새 API를 추가하면 자동으로 이 테스트 대상이 되어, 권한 검사를 빠뜨리면 CI에서 걸린다.

## 5. 시간 처리

| 대상 | 기준 시간대 | 어디서 계산 |
| --- | --- | --- |
| 시간 일정 저장 | UTC | 서버 |
| 시간 일정 표시, 월간 조회 범위 | 보는 사람의 기기 시간대 (요청에 담아 보낸다) | 서버가 범위 계산, 앱은 표시만 |
| 종일 일정 | 시간대 없음 (날짜 그대로) | 서버 |
| D-day의 "오늘", 만날 시간 찾기의 날짜·주 구분 | 커플 시간대 | 서버 |
| 빈 시간 표시 | 보는 사람의 기기 시간대 | 앱은 서버가 준 UTC 구간을 변환해서 표시만 |

- 시간대는 IANA 이름(`Asia/Seoul`)으로 주고받는다. `+09:00` 같은 오프셋은 서머타임을 표현하지 못해서 쓰지 않는다.

## 6. API 계약과 앱 타입

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f5f5f5","primaryTextColor":"#111111","primaryBorderColor":"#555555","lineColor":"#555555"}}}%%
flowchart LR
    spec["openapi.yaml<br/>(먼저 작성)"] --> types["앱 TS 타입 자동 생성"]
    spec --> check["CI: 서버가 만든 API 문서와 비교"]
    server["Spring Boot 컨트롤러"] --> gen["서버 API 문서 자동 생성"] --> check
    check -- "다르면" --> fail["PR 실패"]
```

- `openapi.yaml`을 먼저 고치고, 서버와 앱을 거기에 맞춘다(원칙 2).
- 에러는 하나의 형식으로 돌려준다. HTTP 상태 코드와 함께, 앱이 분기할 수 있는 `code`(예: `COUPLE_REQUIRED`, `INVITE_EXPIRED`)를 담는다.

## 7. 배포 (3일차에 확정)

- 서버는 Docker 이미지로 만들어 AWS에 올리고 HTTPS 도메인을 붙인다.
- 초대 링크가 앱을 바로 열려면(유니버설 링크, 앱 링크) 같은 도메인에서 `apple-app-site-association`과 `assetlinks.json` 파일을 제공해야 한다. API 서버가 함께 제공한다(`couple` 패키지). 앱 쪽 도메인은 `app/app.json`에 적는다. 도메인을 바꾸면 앱도 새로 빌드해야 한다.
- AWS 구성(서버 종류, DB를 관리형으로 쓸지)은 비용을 비교해서 3일차에 ADR로 정한다.
- 정한 구성: Lightsail 한 대에 API 서버, PostgreSQL, Redis, Caddy(HTTPS)를 Docker Compose로 함께 올린다([ADR-0007](adr/0007-deploy-single-lightsail.md)).

## 8. 정한 것

1. **다시 연결할 때 사람 색**: 따로 처리하지 않는다. 처음 연결 때의 `inviter_id`, `invitee_id`를 그대로 쓴다. 출시 후 색 설정 기능을 만들 계획이라, 지금 규칙을 정교하게 만들 필요가 없다.
2. **다른 사람과 새로 커플이 되면 내 지난 개인 일정도 새 상대에게 보인다.** 명세대로다. 내 일정은 내 계정에 남고, 현재 상대가 볼 수 있다. 지난 일정을 숨기는 기능은 MVP에서 만들지 않는다.

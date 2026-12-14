# 설계 결정 기록 (ADR)

중요한 기술 결정을 한 파일에 하나씩 남긴다. 나중에 "왜 이렇게 했지?"에 답하고, AI가 결정을 임의로 뒤집지 않게 하기 위해서다.

## 규칙

- 결정을 바꾸려면 기존 ADR을 고치지 않는다. 새 ADR을 쓰고, 기존 ADR의 상태를 "대체됨 (ADR-000N)"으로 바꾼다.
- AI는 ADR과 다른 방식으로 구현하지 않는다. 바꿔야 할 이유가 있으면 먼저 사람에게 묻는다.
- 기획 결정(무엇을 만들지)은 `PRD.md`와 명세의 "결정 사항"에, 기술 결정(어떻게 만들지)은 여기에 적는다.

## 목록

| 번호 | 제목 | 상태 |
| --- | --- | --- |
| [0001](0001-app-framework.md) | 앱은 React Native + Expo로 만든다 | 승인 |
| [0002](0002-auth-guest-jwt.md) | 게스트 계정과 JWT로 인증한다 | 승인 |
| [0003](0003-photo-upload-presigned-url.md) | 사진은 S3에 직접 올리고 서버는 URL만 발급한다 | 승인 |
| [0004](0004-database-postgresql.md) | DB는 PostgreSQL, 테스트도 실제 PostgreSQL로 한다 | 승인 |
| [0005](0005-api-contract-first.md) | API 계약(OpenAPI)을 먼저 쓰고 CI로 지킨다 | 승인 |
| [0006](0006-superpowers-plugin.md) | AI 작업 방식은 superpowers를 쓰고, 강제는 훅과 CI로 한다 | 승인 |
| [0007](0007-deploy-single-lightsail.md) | 서버는 Lightsail 한 대에 Docker Compose로 올린다 | 승인 |

## 형식

```markdown
# ADR-000N 제목

- 상태: 제안 | 승인 | 대체됨 (ADR-000M)
- 날짜: YYYY-MM-DD

## 상황
## 선택지
## 결정
## 이유
## 대가 (포기한 것, 감수할 것)
```

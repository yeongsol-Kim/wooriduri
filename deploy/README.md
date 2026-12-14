# 배포 (ADR-0007)

Lightsail 서울 리전 한 대에 API 서버, PostgreSQL, Redis, Caddy(HTTPS)를 Docker Compose로 올린다.

| 파일 | 내용 |
| --- | --- |
| `compose.yml` | 서버에서 돌리는 네 컨테이너. 밖으로는 80, 443만 연다 |
| `Caddyfile` | HTTPS. Let's Encrypt 인증서를 자동으로 받는다 |
| `.env.example` | 서버의 `.env`에 채울 값. `.env`는 커밋하지 않는다 |
| `deploy.sh` | 지금 커밋으로 이미지를 만들어 서버에 올리고 다시 띄운다 |
| `../backend/Dockerfile` | API 서버 이미지 |

## 처음 한 번: 서버 만들기 (사람이 한다)

1. AWS 계정을 만들고 Lightsail 콘솔에서 인스턴스를 만든다.
   - 리전: 서울(ap-northeast-2)
   - 플랫폼: Linux/Unix, 블루프린트: OS 전용 Ubuntu 24.04 LTS
   - 플랜: 퍼블릭 IPv4 포함, 2GB 메모리(월 12 USD)
   - 자동 스냅샷을 켠다
2. 고정 IP를 만들어 인스턴스에 붙인다.
3. 인스턴스의 네트워킹(IPv4 방화벽)에서 HTTPS(TCP 443)를 연다. SSH(22), HTTP(80)는 기본으로 열려 있다. HTTP는 Let's Encrypt 인증과 HTTPS로 넘기는 데 쓴다.
4. SSH 키를 내려받아 맥에서 접속되는지 본다: `ssh -i <키 파일> ubuntu@<고정 IP>`
5. 서버에 Docker Engine과 Compose 플러그인을 설치한다. Docker 공식 문서의 "Install Docker Engine on Ubuntu"(apt 저장소 방식)를 따르고, `sudo usermod -aG docker ubuntu` 후 다시 접속한다.
6. 서버에 `~/wooriduri/.env`를 만든다(`.env.example` 참고). 비밀 값은 서버에서 `openssl rand -hex 32`로 만들고 어디에도 커밋하지 않는다.

## 올리기

```bash
DEPLOY_HOST=ubuntu@<고정 IP> deploy/deploy.sh
```

확인:

```bash
curl https://<SITE_ADDRESS>/actuator/health
```

## 주의

- API 서버 포트(8080)를 밖으로 열지 않는다. 열면 `X-Forwarded-For`를 속여 게스트 생성 제한(계정 AC-4)을 피할 수 있다.
- 도메인을 사기 전에는 `SITE_ADDRESS`에 `<고정 IP의 점을 -로 바꾼 값>.sslip.io`를 쓴다.

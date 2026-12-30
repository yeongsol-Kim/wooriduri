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
7. 로그를 80일 뒤 지우게 journald를 설정한다. `compose.yml`이 컨테이너 로그를 journald로 보낸다. 개인정보처리방침의 "서비스 이용 기록은 3개월 뒤 지운다"를 지키기 위해서다.

   ```bash
   sudo mkdir -p /etc/systemd/journald.conf.d
   printf '[Journal]\nMaxRetentionSec=80day\nMaxFileSec=1day\nSystemMaxUse=1G\n' | sudo tee /etc/systemd/journald.conf.d/wooriduri.conf
   sudo systemctl restart systemd-journald
   ```

   - `MaxFileSec=1day`로 로그 파일을 하루마다 나눠서, 80일이 지난 파일이 하루 단위로 지워진다(길어도 81일)
   - `SystemMaxUse=1G`로 디스크가 로그로 차지 않게 한다
   - 확인: `journalctl --disk-usage`, `journalctl CONTAINER_NAME=wooriduri-api-1 --since -1h`

## 처음 한 번: 사진 저장소(S3) 만들기 (사람이 한다)

추억 사진은 앱이 S3에 직접 올리고, 서버는 짧은 URL만 발급한다(ADR-0003). 서버에는 그 버킷만 쓰는 키를 준다.

1. S3 콘솔에서 버킷을 만든다.
   - 리전: 서울(ap-northeast-2)
   - 이름: S3 전체에서 하나뿐인 이름. 예: `wooriduri-photos-<임의 문자열>`
   - 객체 소유권: ACL 비활성화(기본값)
   - **퍼블릭 액세스 차단: 네 가지 모두 켠다(기본값).** 사진은 서버가 발급한 URL로만 본다
   - 버전 관리: 끈다(기본값). 켜면 지운 사진이 이전 버전으로 남는다
   - 암호화: SSE-S3(기본값)
2. IAM 콘솔에서 사용자를 만든다. 예: `wooriduri-api`. 콘솔 접근은 주지 않는다.
3. 그 사용자에게 인라인 정책을 붙인다. `<버킷 이름>`을 바꾼다.

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::<버킷 이름>/couples/*"
       },
       {
         "Effect": "Allow",
         "Action": "s3:ListBucket",
         "Resource": "arn:aws:s3:::<버킷 이름>"
       }
     ]
   }
   ```

   - `PutObject`: 앱이 업로드 URL로 올린다. `GetObject`: 보기 URL과 서버의 크기 확인(HEAD). `DeleteObject`: 게시물 삭제와 정리 작업
   - `ListBucket`이 없으면 아직 안 올라온 사진을 확인할 때 S3가 404 대신 403을 준다. 서버는 403을 "없음"으로 보지 않아 게시물 만들기가 에러가 된다
4. 그 사용자의 보안 자격 증명에서 액세스 키를 만든다(사용 사례: AWS 외부에서 실행되는 애플리케이션).
5. 서버의 `~/wooriduri/.env`에 `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`를 적는다. 키는 서버 `.env` 말고 어디에도 적거나 커밋하지 않는다.

## 올리기

```bash
DEPLOY_HOST=ubuntu@<고정 IP> deploy/deploy.sh
```

확인:

```bash
curl https://<SITE_ADDRESS>/actuator/health
```

## 초대 링크로 앱 열기 (계정 AC-11, 사람이 한다)

앱이 있는 사람이 초대 링크를 누르면 앱이 바로 열리게 한다. 휴대폰은 **앱을 설치할 때** 서버의 파일을 읽어 확인한다. 값을 넣은 뒤에 앱을 새로 설치해야 한다. 두 값은 서버가 그대로 공개하는 값이라 비밀이 아니다.

- `APPLE_TEAM_ID`: Apple Developer 사이트 > Membership details의 Team ID(10자리)
- `ANDROID_CERT_FINGERPRINTS`: `app/`에서 `npx eas-cli@latest credentials -p android`를 실행하고 빌드 프로필을 고르면 나오는 `SHA256 Fingerprint`. Play Console에 올린 뒤에는 Google이 다른 키로 다시 서명한다. Play Console의 앱 서명 화면에 있는 SHA-256 지문을 쉼표로 이어 **더한다**. 빠뜨리면 Play에서 받은 앱은 링크로 열리지 않는다

서버의 `~/wooriduri/.env`에 넣고 다시 띄운 뒤(`docker compose up -d`) 확인한다. 값이 없으면 404다.

```bash
curl https://<SITE_ADDRESS>/.well-known/assetlinks.json
```

```bash
curl https://<SITE_ADDRESS>/.well-known/apple-app-site-association
```

## 신고 처리 (피드 AC-31, 사람이 한다)

처음 한 번: Discord에서 혼자 보는 서버를 만들고, 채널 설정 > 연동 > 웹후크에서 웹후크를 만든다. 주소를 서버의 `~/wooriduri/.env`에 `REPORT_WEBHOOK_URL=`로 넣고 다시 올린다. 이 주소를 아는 사람은 누구나 그 채널에 글을 쓸 수 있으니 커밋하거나 다른 곳에 붙여 넣지 않는다.

알림이 오면 서버의 `~/wooriduri/`에서 확인한다. 신고된 추억만 본다.

```bash
docker compose exec db psql -U wooriduri -d wooriduri -c "SELECT r.id, r.reason, r.created_at, p.id AS post_id, p.title, p.place, p.content FROM post_report r JOIN post p ON p.id = r.post_id ORDER BY r.id DESC LIMIT 20"
```

```bash
docker compose exec db psql -U wooriduri -d wooriduri -c "SELECT position, caption, object_key FROM photo WHERE post_id = <post_id> ORDER BY position"
```

사진은 AWS 콘솔의 S3 버킷에서 `object_key`로 찾아 연다. 약관 5조에 어긋나면 추억을 지운다. 사진, 리액션, 신고 기록이 함께 지워지고 사진 파일은 10분 안에 저장소에서 지워진다. 되돌릴 수 없으니 번호를 다시 확인한다.

```bash
docker compose exec db psql -U wooriduri -d wooriduri -c "DELETE FROM post WHERE id = <post_id>"
```

## 주의

- API 서버 포트(8080)를 밖으로 열지 않는다. 열면 `X-Forwarded-For`를 속여 게스트 생성 제한(계정 AC-4)을 피할 수 있다.
- 로그 설정(`logging`)을 바꾸면 다음 배포의 `docker compose up -d`가 컨테이너를 새로 만든다. 그 전의 로그(json-file)는 그때 사라진다.
- 도메인을 사기 전에는 `SITE_ADDRESS`에 `<고정 IP의 점을 -로 바꾼 값>.sslip.io`를 쓴다.

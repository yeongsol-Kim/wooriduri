#!/usr/bin/env bash
# 지금 커밋으로 API 서버 이미지를 만들어 Lightsail 서버에 올리고 다시 띄운다 (ADR-0007).
# 사용: DEPLOY_HOST=ubuntu@<고정 IP> deploy/deploy.sh
# 서버에는 ~/wooriduri/.env가 먼저 있어야 한다(deploy/README.md).
set -euo pipefail

: "${DEPLOY_HOST:?DEPLOY_HOST를 적는다. 예: ubuntu@3.35.0.1}"
PLATFORM="${PLATFORM:-linux/amd64}"   # Lightsail Linux 인스턴스는 x86_64다
REMOTE_DIR="${REMOTE_DIR:-wooriduri}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -n "$(git -C "$ROOT" status --porcelain -- backend deploy)" ]; then
  echo "backend/ 또는 deploy/에 커밋하지 않은 변경이 있다. 커밋한 것만 올린다." >&2
  exit 1
fi
TAG="$(git -C "$ROOT" rev-parse --short HEAD)"
IMAGE="wooriduri-api:${TAG}"

echo "== jar 만들기"
(cd "$ROOT/backend" && ./gradlew bootJar -q)
JAR="$(cd "$ROOT/backend" && ls build/libs/*.jar | grep -v -- '-plain\.jar$')"

echo "== 이미지 만들기: ${IMAGE} (${PLATFORM})"
docker buildx build --platform "$PLATFORM" --build-arg "JAR_FILE=${JAR}" -t "$IMAGE" --load "$ROOT/backend"

echo "== 서버로 보내기: ${DEPLOY_HOST}"
docker save "$IMAGE" | gzip | ssh "$DEPLOY_HOST" 'gunzip | docker load'
ssh "$DEPLOY_HOST" "mkdir -p ~/${REMOTE_DIR}"
scp "$ROOT/deploy/compose.yml" "$ROOT/deploy/Caddyfile" "${DEPLOY_HOST}:~/${REMOTE_DIR}/"

echo "== 다시 띄우기"
ssh "$DEPLOY_HOST" "cd ~/${REMOTE_DIR} && test -f .env \
  && sed -i 's/^API_IMAGE=.*/API_IMAGE=${IMAGE}/' .env \
  && docker compose up -d && docker image prune -f >/dev/null && docker compose ps"

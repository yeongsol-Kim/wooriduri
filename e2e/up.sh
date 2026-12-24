#!/usr/bin/env bash
# E2E 서버 의존성을 띄우고 사진 버킷을 만든다. 끝나면 서버를 띄울 환경 변수를 출력한다.
# 사용: e2e/up.sh   (끄기: docker compose -f e2e/compose.yml down)
set -euo pipefail
cd "$(dirname "$0")"

docker compose -f compose.yml up -d --wait postgres redis
docker compose -f compose.yml up -d seaweedfs

# SeaweedFS가 요청을 받을 때까지 기다린 뒤 버킷을 만든다(이미 있으면 그대로 둔다)
for _ in $(seq 1 60); do
  if docker compose -f compose.yml exec -T seaweedfs sh -c 'echo "s3.bucket.list" | weed shell' >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
docker compose -f compose.yml exec -T seaweedfs sh -c 'echo "s3.bucket.create -name wooriduri-photos" | weed shell' >/dev/null 2>&1 || true
docker compose -f compose.yml exec -T seaweedfs sh -c 'echo "s3.bucket.list" | weed shell' | grep -q wooriduri-photos

cat <<'ENV'
의존성이 떴습니다. backend/에서 서버를 띄웁니다:
  REDIS_PORT=6380 STORAGE_ENDPOINT=http://localhost:8333 \
  STORAGE_ACCESS_KEY=test-access-key STORAGE_SECRET_KEY=test-secret-key \
  ./gradlew bootRun
ENV

#!/usr/bin/env bash
# CI(macOS 러너)용: Docker 없이 E2E 서버 의존성을 띄운다. 로컬에서는 e2e/up.sh(Docker)를 쓴다.
# e2e/compose.yml과 같은 포트·값: PostgreSQL 5432, Redis 6380(저장 안 함), SeaweedFS S3 8333 + 버킷 wooriduri-photos
# 필요한 것: Homebrew. 쓰는 법(레포 루트에서): e2e/up-macos.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
data="${RUNNER_TEMP:-/tmp}/wooriduri-e2e"
mkdir -p "$data"

brew install postgresql@17 redis seaweedfs >/dev/null
pg="$(brew --prefix postgresql@17)/bin"

# PostgreSQL: 데이터 폴더를 새로 만들고 wooriduri 사용자·DB를 만든다
"$pg/initdb" -D "$data/pg" -U postgres --auth=trust >/dev/null
"$pg/pg_ctl" -D "$data/pg" -l "$data/pg.log" -o "-p 5432" -w start
"$pg/psql" -U postgres -p 5432 -c "CREATE USER wooriduri WITH PASSWORD 'wooriduri';" >/dev/null
"$pg/psql" -U postgres -p 5432 -c "CREATE DATABASE wooriduri OWNER wooriduri;" >/dev/null

# Redis: 저장하지 않는다(게스트 생성 횟수가 남지 않게)
redis-server --port 6380 --save "" --appendonly no --daemonize yes --logfile "$data/redis.log"

# SeaweedFS: 테스트와 같은 S3 설정(가짜 키)으로 띄운다.
# 저장소(volume)는 기본 포트가 8080이라 백엔드와 겹친다. 18080으로 옮긴다(Docker에서는 8080을 밖에 열지 않아 겹치지 않았다)
mkdir -p "$data/weed"
nohup weed server -s3 -s3.port=8333 -s3.config="$root/backend/src/test/resources/seaweedfs/s3.json" \
  -volume.port=18080 -dir="$data/weed" -master.volumeSizeLimitMB=64 -volume.max=20 >"$data/weed.log" 2>&1 &

for _ in $(seq 1 60); do
  if echo "s3.bucket.list" | weed shell >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
echo "s3.bucket.create -name wooriduri-photos" | weed shell >/dev/null 2>&1 || true
echo "s3.bucket.list" | weed shell | grep -q wooriduri-photos
redis-cli -p 6380 ping | grep -q PONG
echo "E2E 의존성이 떴습니다(PostgreSQL 5432, Redis 6380, SeaweedFS 8333)"

#!/usr/bin/env bash
# API 계약 불일치 검사 (ADR-0005)
#
# 서버를 실제로 띄워 /v3/api-docs를 받고, openapi.yaml과 비교한다.
# PostgreSQL이 DB_URL(기본 localhost:5432/wooriduri)에 떠 있어야 한다. CI에서는 services로 띄운다.
#
# 사용법(레포 최상위에서): .github/scripts/check-api-contract.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REDOCLY="@redocly/cli@2.91.0"
PORT="${API_DOCS_PORT:-18080}"
WORK="$ROOT/backend/build/api-contract"
mkdir -p "$WORK"

echo "== 서버 빌드"
(cd "$ROOT/backend" && ./gradlew bootJar --console=plain -q)
JAR="$(ls "$ROOT"/backend/build/libs/*.jar | grep -v -- '-plain.jar$' | head -1)"

echo "== 서버 실행 (포트 $PORT)"
java -jar "$JAR" --server.port="$PORT" >"$WORK/server.log" 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  if curl -fsS "http://localhost:$PORT/actuator/health" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "서버가 뜨지 못했습니다. 로그:"
    tail -50 "$WORK/server.log"
    exit 1
  fi
  sleep 2
done
curl -fsS "http://localhost:$PORT/v3/api-docs" -o "$WORK/server-raw.json"

echo "== 계약과 서버 문서의 \$ref 풀기"
npx -y "$REDOCLY" bundle "$ROOT/openapi.yaml" --dereferenced --ext json -o "$WORK/contract.json" >/dev/null
npx -y "$REDOCLY" bundle "$WORK/server-raw.json" --dereferenced --ext json -o "$WORK/server.json" >/dev/null

echo "== 비교"
node "$ROOT/.github/scripts/compare-api-contract.mjs" "$WORK/contract.json" "$WORK/server.json"

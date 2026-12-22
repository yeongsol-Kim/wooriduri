#!/usr/bin/env bash
# app/.maestro/의 Maestro 흐름을 하나씩 돌린다. 앞뒤 준비는 e2e/up.sh, 백엔드, Expo(README 참고)가 끝나 있어야 한다.
#
# 흐름 하나가 게스트를 2명(나, 상대) 만든다. 서버는 IP당 1시간에 게스트 10명까지만 만든다(계정 AC-4).
# 그래서 흐름마다 E2E용 Redis(e2e/compose.yml, 6380)의 게스트 생성 횟수만 지운다. 다른 Redis는 건드리지 않는다.
#
# 쓰는 법(레포 루트에서):
#   APP_URL=exp://127.0.0.1:8083 e2e/run.sh                 # 전부
#   APP_URL=exp://127.0.0.1:8083 e2e/run.sh e2e-1-connect   # 이름에 이 글자가 든 흐름만
# 받는 값: APP_URL(Expo 주소), DEVICE(기기 id, 없으면 Maestro가 고른다), API_URL(기본 http://localhost:8080),
#          MAESTRO(maestro 실행 파일), E2E_REDIS_PORT(Docker 없이 띄운 Redis 포트. CI가 쓴다)
set -uo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
compose=(docker compose -f "$root/e2e/compose.yml")
maestro="${MAESTRO:-maestro}"
filter="${1:-}"

args=()
[ -n "${DEVICE:-}" ] && args+=(--device "$DEVICE")
env_args=(-e "APP_URL=${APP_URL:-exp://127.0.0.1:8081}")
[ -n "${API_URL:-}" ] && env_args+=(-e "API_URL=$API_URL")

export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_DRIVER_STARTUP_TIMEOUT="${MAESTRO_DRIVER_STARTUP_TIMEOUT:-240000}"

passed=()
failed=()
for flow in "$root"/app/.maestro/*.yaml; do
  name="$(basename "$flow" .yaml)"
  [ -n "$filter" ] && [[ "$name" != *"$filter"* ]] && continue

  # 게스트 생성 횟수만 지운다(키 이름: guest-creation:<IP>)
  if [ -n "${E2E_REDIS_PORT:-}" ]; then
    # CI(macOS)처럼 Redis를 Docker 없이 띄운 경우(e2e/up-macos.sh)
    redis-cli -p "$E2E_REDIS_PORT" --scan --pattern "guest-creation:*" | xargs redis-cli -p "$E2E_REDIS_PORT" del >/dev/null 2>&1 || true
  else
    "${compose[@]}" exec -T redis sh -c \
      'redis-cli --scan --pattern "guest-creation:*" | xargs -r redis-cli del' >/dev/null
  fi

  echo "=== $name"
  if (cd "$root/app" && "$maestro" "${args[@]}" test "${env_args[@]}" "$flow"); then
    passed+=("$name")
  else
    failed+=("$name")
  fi
done

echo
echo "통과 ${#passed[@]}개: ${passed[*]:-}"
echo "실패 ${#failed[@]}개: ${failed[*]:-}"
[ "${#failed[@]}" -eq 0 ]

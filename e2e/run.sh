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
#          MAESTRO(maestro 실행 파일), E2E_REDIS_PORT(Docker 없이 띄운 Redis 포트. CI가 쓴다),
#          SHARD, SHARDS(CI가 흐름을 여러 러너에 나눌 때. 파일 이름 순서로 SHARDS개씩 돌아가며 SHARD번째 묶음만 돌린다.
#          흐름을 더해도 손으로 나누지 않아도 어느 묶음에든 들어간다)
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

shards="${SHARDS:-1}"
shard="${SHARD:-1}"
if ! [[ "$shards" =~ ^[1-9][0-9]*$ && "$shard" =~ ^[1-9][0-9]*$ ]] || [ "$shard" -gt "$shards" ]; then
  echo "SHARD($shard)는 1부터 SHARDS($shards)까지여야 한다" >&2
  exit 2
fi

# 게스트 생성 횟수만 지운다(키 이름: guest-creation:<IP>)
clear_guests() {
  if [ -n "${E2E_REDIS_PORT:-}" ]; then
    # CI(macOS)처럼 Redis를 Docker 없이 띄운 경우(e2e/up-macos.sh)
    redis-cli -p "$E2E_REDIS_PORT" --scan --pattern "guest-creation:*" | xargs redis-cli -p "$E2E_REDIS_PORT" del >/dev/null 2>&1 || true
  else
    "${compose[@]}" exec -T redis sh -c \
      'redis-cli --scan --pattern "guest-creation:*" | xargs -r redis-cli del' >/dev/null
  fi
}

# 흐름 하나를 돌리고 출력을 남긴다. 실패 이유를 보고 다시 돌릴지 정한다
log="$(mktemp)"
# args가 비어 있을 때(DEVICE 없음) macOS 기본 bash 3.2의 set -u가 "unbound variable"로 멈추지 않게 펼친다
run_flow() {
  (cd "$root/app" && "$maestro" ${args[@]+"${args[@]}"} test "${env_args[@]}" "$1") 2>&1 | tee "$log"
}

passed=()
failed=()
index=-1
for flow in "$root"/app/.maestro/*.yaml; do
  name="$(basename "$flow" .yaml)"
  index=$((index + 1))
  [ $((index % shards + 1)) -ne "$shard" ] && continue
  [ -n "$filter" ] && [[ "$name" != *"$filter"* ]] && continue

  clear_guests

  echo "=== $name"
  if run_flow "$flow"; then
    passed+=("$name")
  # Maestro가 시뮬레이터에 붙지 못하고 끝난 것은 앱이 아니라 러너 문제다(CI에서 4분 안에 붙지 못할 때가 있다).
  # 그때만 한 번 더 돌린다. 흐름 안에서 실패한 것은 다시 돌리지 않는다
  elif grep -q "iOS driver not ready in time" "$log"; then
    echo "=== $name: Maestro가 시뮬레이터에 늦게 붙어서 한 번 더 돌린다"
    clear_guests
    if run_flow "$flow"; then
      passed+=("$name")
    else
      failed+=("$name")
    fi
  else
    failed+=("$name")
  fi
done

echo
echo "통과 ${#passed[@]}개: ${passed[*]:-}"
echo "실패 ${#failed[@]}개: ${failed[*]:-}"
rm -f "$log"
[ "${#failed[@]}" -eq 0 ]

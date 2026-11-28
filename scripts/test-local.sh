#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
upstream="$(cd "${1:?Usage: bash scripts/test-local.sh /path/to/restful-booker-platform [Playwright arguments]}" && pwd)"
shift
expected_revision=2069ba1c622c7327395d329eccdbe4e8ea90349f
if [[ "$(git -C "$upstream" rev-parse HEAD)" != "$expected_revision" ]]; then
  echo "Use upstream revision $expected_revision." >&2
  exit 1
fi

ports=(3000 3001 3002 3003 3004 3005 3006)
port_is_open() { ( : >"/dev/tcp/127.0.0.1/$1" ) 2>/dev/null; }
for port in "${ports[@]}"; do
  if port_is_open "$port"; then
    echo "Port $port is already in use. This runner requires a fresh local instance." >&2
    exit 1
  fi
done

log_dir="$(mktemp -d)"
echo "Application logs: $log_dir"
pids=()
stop_services() {
  if (( ${#pids[@]} )); then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
}
trap stop_services EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

export dbRefresh=0 NEXT_TELEMETRY_DISABLED=1
for service in auth booking room report branding message; do
  jar="$upstream/$service/target/restful-booker-platform-$service-2.2.SNAPSHOT-exec.jar"
  (cd "$log_dir" && exec java -Dserver.address=127.0.0.1 -Dspring.profiles.active=dev -jar "$jar") >"$log_dir/$service.stdout.log" 2>&1 &
  pids+=("$!")
done
(
  cd "$upstream/assets"
  exec node node_modules/next/dist/bin/next dev -p 3003 --hostname 127.0.0.1
) >"$log_dir/ui.log" 2>&1 &
pids+=("$!")

for port in "${ports[@]}"; do
  for attempt in {1..45}; do
    if port_is_open "$port"; then break; fi
    sleep 1
  done
  if ! port_is_open "$port"; then
    echo "Port $port did not become ready. See $log_dir." >&2
    exit 1
  fi
done
cd "$root"
npm test -- "$@"

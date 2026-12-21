#!/usr/bin/env bash
set -euo pipefail

selector="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/scripts/select-cribl-versions.jq"
manifest='["4.15.9","4.16.0","4.16.2","4.17.1","4.18.0","4.18.2","4.19.2","4.20.4","4.21.0","4.21.2","4.22.0-rc1"]'

select_versions() {
  jq -c 'map({version: .})' <<<"$manifest" |
    jq -c --arg override "" --slurpfile pack <(printf '{"minLogStreamVersion":"%s"}' "$1") -f "$selector" |
    jq -r 'map(.version + (if .required then "!" else "" end)) | join(" ")'
}

expect() {
  local actual
  actual="$(select_versions "$1")"
  [[ "$actual" == "$2" ]] || { printf 'minimum %s: expected %s, got %s\n' "$1" "$2" "$actual" >&2; exit 1; }
}

# "!" marks a required version.
expect 4.18.0 '4.21.2! 4.20.4! 4.19.2! 4.18.2! 4.18.0! 4.17.1'
expect 4.16.0 '4.21.2! 4.20.4! 4.19.2! 4.18.2! 4.17.1! 4.16.0!'
expect 4.20.4 '4.21.2! 4.20.4! 4.19.2 4.18.2 4.17.1'
expect 4.18.1 '4.21.2! 4.20.4! 4.19.2! 4.18.2! 4.17.1'
if select_versions 9.0.0 2>/dev/null; then
  echo 'a minimum above every release must fail' >&2
  exit 1
fi
echo 'select-cribl-versions: ok'

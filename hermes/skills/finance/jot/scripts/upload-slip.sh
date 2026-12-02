#!/usr/bin/env bash
# Upload a slip image to jot. Usage: upload-slip.sh <image-path> [note]
# Needs JOT_URL and JOT_API_KEY in the environment (e.g. ~/.hermes/.env).
set -euo pipefail

file="${1:?usage: upload-slip.sh <image-path> [note]}"
note="${2:-}"
: "${JOT_URL:?JOT_URL is not set}"
: "${JOT_API_KEY:?JOT_API_KEY is not set}"

if [[ ! -f "$file" ]]; then
  echo "{\"status\":\"failed\",\"error\":\"file not found: $file\"}"
  exit 1
fi

args=(-sS --max-time 120 -X POST "${JOT_URL%/}/api/v1/slips"
  -H "Authorization: Bearer ${JOT_API_KEY}"
  -F "file=@${file}"
  -w '\nHTTP %{http_code}\n')
if [[ -n "$note" ]]; then
  args+=(--form-string "note=${note}")
fi

curl "${args[@]}"

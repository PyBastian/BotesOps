#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
RUN_CHECKS=false

usage() {
  cat <<'EOF'
Usage: pnpm prod:update [-- --check]

Build and restart the production Docker stack. Add --check to run config
validation, lint, and tests before rebuilding.
EOF
}

for argument in "$@"; do
  case "$argument" in
    --) ;;
    --check) RUN_CHECKS=true ;;
    --help|-h) usage; exit 0 ;;
    *) echo "Unknown option: $argument" >&2; usage >&2; exit 2 ;;
  esac
done

cd "$ROOT_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required to update production." >&2
  exit 1
fi

docker compose config -q

if "$RUN_CHECKS"; then
  if ! command -v pnpm >/dev/null 2>&1; then
    echo "pnpm is required when --check is used." >&2
    exit 1
  fi
  pnpm config:validate
  pnpm lint
  pnpm test
fi

echo "Building and restarting the production stack..."
docker compose up --detach --build --remove-orphans --wait
docker compose ps
echo "Production update complete."

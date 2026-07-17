#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

PORT="${PORT:-2567}"
CLIENT_DIR="$ROOT_DIR/apps/client"

cleanup() {
  echo ""
  echo "Shutting down..."
  [ -n "${SERVER_PID:-}" ] && kill "$SERVER_PID" 2>/dev/null
  [ -n "${TUNNEL_PID:-}" ] && kill "$TUNNEL_PID" 2>/dev/null
  [ -n "${TAIL_PID:-}" ] && kill "$TAIL_PID" 2>/dev/null
  rm -f "$TMPFILE"
  wait 2>/dev/null
  echo "Done."
}
trap cleanup EXIT INT TERM

echo "=== Building client ==="
pnpm --filter @game/client... build

TMPFILE=$(mktemp)

echo ""
echo "=== Starting server ==="
PORT="$PORT" \
CLIENT_DIST="$CLIENT_DIR/dist" \
ALLOWED_ORIGINS="*" \
NODE_ENV=production \
"$ROOT_DIR/apps/server/node_modules/.bin/tsx" "$ROOT_DIR/apps/server/src/index.ts" >"$TMPFILE" 2>&1 &
SERVER_PID=$!

while true; do
  if grep -q "listening on" "$TMPFILE" 2>/dev/null; then
    echo "Server ready on port $PORT"
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "ERROR: Server failed to start."
    cat "$TMPFILE"
    exit 1
  fi
  sleep 0.5
done

echo ""
echo "=== Starting Cloudflare Tunnel ==="
cloudflared tunnel --protocol http2 --url "http://127.0.0.1:$PORT" >>"$TMPFILE" 2>&1 &
TUNNEL_PID=$!

while true; do
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TMPFILE" 2>/dev/null | head -1)
  if [ -n "$URL" ]; then
    echo ""
    echo "══════════════════════════════════════════════"
    echo "  SHARE THIS URL WITH YOUR FRIEND:"
    echo "  $URL"
    echo ""
    echo "  Playground:  $URL/playground"
    echo "  Health:      $URL/health"
    echo "══════════════════════════════════════════════"
    echo ""
    break
  fi
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    echo "ERROR: Tunnel failed to start."
    tail -5 "$TMPFILE"
    exit 1
  fi
  sleep 0.5
done

tail -f "$TMPFILE" &
TAIL_PID=$!

echo "Server and tunnel are running. Press Ctrl+C to stop."
echo ""

wait "$SERVER_PID"

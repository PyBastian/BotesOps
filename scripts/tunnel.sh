#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

PROXY_PORT="${PROXY_PORT:-3000}"
VITE_PORT="${VITE_PORT:-5173}"
COLYSEUS_PORT="${COLYSEUS_PORT:-2567}"

cleanup() {
  echo ""
  echo "Shutting down..."
  [ -n "${PROXY_PID:-}" ] && kill "$PROXY_PID" 2>/dev/null
  [ -n "${TUNNEL_PID:-}" ] && kill "$TUNNEL_PID" 2>/dev/null
  [ -n "${TAIL_PID:-}" ] && kill "$TAIL_PID" 2>/dev/null
  rm -f "$TMPFILE"
  wait 2>/dev/null
  echo "Done."
}
trap cleanup EXIT INT TERM

echo "Starting proxy (Vite:$VITE_PORT + Colyseus:$COLYSEUS_PORT → :$PROXY_PORT)..."
node "$SCRIPT_DIR/proxy.js" &
PROXY_PID=$!
sleep 1

if ! kill -0 "$PROXY_PID" 2>/dev/null; then
  echo "ERROR: Proxy failed to start. Make sure 'pnpm dev' is running first."
  exit 1
fi

TMPFILE=$(mktemp)
echo "Starting Cloudflare Tunnel..."
cloudflared tunnel --url "http://127.0.0.1:$PROXY_PORT" >"$TMPFILE" 2>&1 &
TUNNEL_PID=$!

while true; do
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$TMPFILE" 2>/dev/null | head -1)
  if [ -n "$URL" ]; then
    echo ""
    echo "══════════════════════════════════════════════"
    echo "  SHARE THIS URL WITH YOUR FRIEND:"
    echo "  $URL"
    echo "══════════════════════════════════════════════"
    echo ""
    echo "  Playground:  $URL/playground"
    echo "  Health:      $URL/health"
    echo ""
    break
  fi
  if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    echo "ERROR: Cloudflare Tunnel failed to start."
    cat "$TMPFILE"
    exit 1
  fi
  sleep 0.5
done

tail -f "$TMPFILE" &
TAIL_PID=$!

wait "$TUNNEL_PID"

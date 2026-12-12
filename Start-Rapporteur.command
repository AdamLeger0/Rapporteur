#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f "dist/index.html" ] && command -v npm >/dev/null 2>&1; then
  if [ ! -d "node_modules" ]; then
    echo "First-time setup: installing dependencies..."
    npm install
  fi
  echo "Building Rapporteur..."
  npm run build
fi

if command -v node >/dev/null 2>&1; then
  exec node scripts/serve.mjs
fi

SERVE_DIR="dist"
if [ ! -f "dist/index.html" ] && [ -f "dist-portable/index.html" ]; then
  SERVE_DIR="dist-portable"
fi

if command -v python3 >/dev/null 2>&1; then
  URL="http://localhost:4173/"
  echo "Starting Rapporteur at $URL"
  if command -v open >/dev/null 2>&1; then
    (sleep 1 && open "$URL") &
  elif command -v xdg-open >/dev/null 2>&1; then
    (sleep 1 && xdg-open "$URL") &
  fi
  exec python3 -m http.server 4173 --directory "$SERVE_DIR"
fi

if [ -f "dist-portable/index.html" ]; then
  if command -v open >/dev/null 2>&1; then
    open "dist-portable/index.html"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "dist-portable/index.html"
  fi
  exit 0
fi

echo "Please install Node.js or Python 3, or open dist-portable/index.html directly."
exit 1

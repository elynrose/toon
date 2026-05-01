#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v npm >/dev/null 2>&1; then
  osascript -e 'display dialog "npm was not found. Install Node.js and try again." buttons {"OK"} default button "OK" with title "AI Playground Launcher"'
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "[AI Playground Launcher] Installing dependencies..."
  npm install
fi

echo "[AI Playground Launcher] Starting AI Playground..."
npm start

#!/bin/bash
cd "$(dirname "$0")/.." || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js before starting the Portfolio Content Manager."
  read -r -p "Press Return to close."
  exit 1
fi
node _content-manager/server.cjs --open

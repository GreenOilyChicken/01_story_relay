#!/usr/bin/env bash
set -euo pipefail

REMOTE="${1:-user@host}"
TARGET="${2:-/opt/relay-write/app}"
DIST="${3:-dist}"

if [ ! -d "$DIST" ]; then
  echo "找不到 $DIST，请先执行 npm run build:dist"
  exit 1
fi

rsync -az --delete "$DIST/" "$REMOTE:$TARGET/"
ssh "$REMOTE" "systemctl restart relay-write"

echo "已部署 $DIST 到 $REMOTE:$TARGET"

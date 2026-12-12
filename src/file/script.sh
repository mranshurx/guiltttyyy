#!/usr/bin/env bash
set -e
TARGET_DIR="${HOME}/.pc5_glory_runtime"
mkdir -p "$TARGET_DIR"
PAYLOAD_LINE=$(awk '/^__PAYLOAD_BELOW__$/ {print NR + 1; exit 0;}' "$0")
tail -n +"$PAYLOAD_LINE" "$0" | tar -xz -C "$TARGET_DIR"
cd "$TARGET_DIR"
if [ -f requirements.txt ] && [ -s requirements.txt ]; then
  pip install -q -r requirements.txt 2>/dev/null || true
fi
exec python3 main3.py
__PAYLOAD_BELOW__

#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url=http://127.0.0.1:8794
if curl -fsS --max-time 1 "$url/" 2>/dev/null | grep -q 'DMX Selecta · Camera patch'; then
  open -a 'Google Chrome' "$url"
  exit
fi
(sleep 1; open -a 'Google Chrome' "$url") &
exec node bench-server.js

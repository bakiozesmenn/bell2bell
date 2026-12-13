#!/bin/bash
# Haftalık PDF'leri üretir: pdf/bell2bell-hafta-1.pdf … hafta-4.pdf
# data.js her değiştiğinde çalıştır:  bash tools/make-pdf.sh
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT=8799
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
mkdir -p pdf
PROFILE=$(mktemp -d)
WEEKS=$(node -e "eval(require('fs').readFileSync('data.js','utf8')+';process.stdout.write(String(PROGRAM_WEEKS))')")
for w in $(seq 1 "$WEEKS"); do
  "$CHROME" --headless=new --disable-gpu --no-first-run --user-data-dir="$PROFILE" \
    --no-pdf-header-footer --virtual-time-budget=8000 \
    --print-to-pdf="pdf/bell2bell-hafta-$w.pdf" "http://127.0.0.1:$PORT/print.html?w=$w" 2>/dev/null
  echo "pdf/bell2bell-hafta-$w.pdf"
done
rm -rf "$PROFILE"

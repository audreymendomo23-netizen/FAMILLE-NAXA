#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../../../../.." && pwd)
CANDIDATE=$(cd "$(dirname "$0")/.." && pwd)
LAB=${1:?runner path required}
bash "$ROOT/docs/cotiz/b1/candidat-2026-11-29/qualification/prepare.sh" "$LAB"
python3 "$CANDIDATE/qualification/check-sql.py" "$CANDIDATE/finance.sql"
cp "$CANDIDATE/finance.sql" "$LAB/docs/cotiz/b1/finance.sql"
cp "$CANDIDATE/Finance.tsx" "$CANDIDATE/pdf-export.mjs" "$LAB/apps/web/cotiz/src/"
cp "$CANDIDATE/Finance.kt" "$CANDIDATE/ReceiptPdf.kt" "$LAB/apps/android/cotiz/src/main/java/cm/naxa/cotiz/"
cp "$CANDIDATE/B2ReceiptPdfTest.kt" "$LAB/apps/android/cotiz/src/androidTest/java/cm/naxa/cotiz/"
python3 "$CANDIDATE/qualification/overlay.py" "$LAB"

#!/usr/bin/env bash
# Delegate to the single bounded retry policy; never multiply nested retries.
set -euo pipefail
exec bash scripts/grillad/gradle-ci.sh :grillad:assembleDebug

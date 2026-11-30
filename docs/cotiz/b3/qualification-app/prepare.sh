#!/usr/bin/env bash
set -euo pipefail
LAB="$RUNNER_TEMP/cotiz-b3-lab"
bash docs/cotiz/b1/candidat-2026-11-29/qualification/prepare.sh "$LAB"
# Use the actual active B3 sources, not B1/B2 snapshots.
cp -a apps/web/cotiz/src/. "$LAB/apps/web/cotiz/src/"
cp apps/web/cotiz/package.json apps/web/cotiz/vite.config.ts "$LAB/apps/web/cotiz/"
cp -a apps/android/cotiz/src/main/. "$LAB/apps/android/cotiz/src/main/"
cp apps/android/cotiz/build.gradle.kts "$LAB/apps/android/cotiz/"
cp docs/cotiz/b3/qualification-app/fixture.html "$LAB/apps/web/cotiz/b3-fixture.html"
cp docs/cotiz/b3/qualification-app/fixture.tsx "$LAB/apps/web/cotiz/b3-fixture.tsx"
cp docs/cotiz/b3/qualification-app/cases.json "$LAB/apps/web/cotiz/b3-cases.json"
mkdir -p "$LAB/apps/android/cotiz/src/androidTest/java/cm/naxa/cotiz"
cp docs/cotiz/b3/qualification-app/B3ApplicationTest.kt "$LAB/apps/android/cotiz/src/androidTest/java/cm/naxa/cotiz/"
cp docs/cotiz/b3/qualification-app/web.cjs docs/cotiz/b3/qualification-app/cases.json "$LAB/"

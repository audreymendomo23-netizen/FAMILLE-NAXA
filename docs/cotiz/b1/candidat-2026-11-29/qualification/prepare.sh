#!/usr/bin/env bash
set -euo pipefail
# Source tree is a candidate. Copy into a disposable runner, not the active monorepo paths.
ROOT=$(cd "$(dirname "$0")/../../../../.." && pwd)
CANDIDATE=$(cd "$(dirname "$0")/.." && pwd)
LAB=${1:?temporary lab path required}
case "$LAB" in "$RUNNER_TEMP"/*) ;; *) echo 'Refuse non-runner workspace'; exit 1;; esac
mkdir -p "$LAB/packages"
cp -a "$CANDIDATE/apps" "$LAB/"
cp -a "$CANDIDATE/docs" "$LAB/"
cp -a "$CANDIDATE/preuves" "$LAB/"
cp -a "$CANDIDATE/qualification" "$LAB/"
cp -a "$ROOT/packages/contracts" "$ROOT/packages/design-system" "$ROOT/packages/core-android" "$LAB/packages/"
cp "$ROOT/build.gradle.kts" "$ROOT/gradle.properties" "$LAB/"
cat > "$LAB/settings.gradle.kts" <<'KOTLIN'
pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "CotizB1Qualification"
include(":cotiz",":core-android")
project(":cotiz").projectDir = file("apps/android/cotiz")
project(":core-android").projectDir = file("packages/core-android")
KOTLIN

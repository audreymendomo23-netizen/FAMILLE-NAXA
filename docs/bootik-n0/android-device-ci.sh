#!/usr/bin/env bash
set -euo pipefail
die() { echo "::error::$*" >&2; exit 1; }
diagnostics() { mkdir -p "$RUNNER_TEMP/bootik-android-diagnostics"; }
prepare() {
  diagnostics
  exec > >(tee "$RUNNER_TEMP/bootik-android-diagnostics/sdk-preflight.log") 2>&1
  sdk="$(realpath "$BOOTIK_SDK")"
  image="$BOOTIK_SYSTEM_IMAGE"
  package='system-images;android-35;google_apis;x86_64'
  [[ -d "$sdk" && "$sdk" != / && "$image" == "$sdk/system-images/android-35/google_apis/x86_64" ]] || die 'Invalid SDK root or image path'
  [[ -w "$sdk" ]] || die 'SDK directory not writable'
  [[ -x "$JAVA_HOME/bin/java" ]] || die 'JAVA_HOME is invalid'
  "$JAVA_HOME/bin/java" -version
  manager="$(command -v sdkmanager || true)"
  if [[ ! -x "$manager" || "$(realpath "$manager")" != "$sdk/"* ]]; then
    manager=''
    for candidate in "$sdk/cmdline-tools/latest/bin/sdkmanager" "$sdk"/cmdline-tools/*/bin/sdkmanager; do
      if [[ -x "$candidate" && "$(realpath "$candidate")" == "$sdk/"* ]]; then manager="$candidate"; break; fi
    done
  fi
  [[ -n "$manager" && -x "$manager" ]] || die 'sdkmanager not found within configured SDK'
  printf 'SDK=%s\nsdkmanager=%s\n' "$sdk" "$manager"
  export ANDROID_HOME="$sdk" ANDROID_SDK_ROOT="$sdk"
  export PATH="$(dirname "$manager"):$sdk/platform-tools:$sdk/emulator:$PATH"
  printf '%s\n' "$(dirname "$manager")" "$sdk/platform-tools" "$sdk/emulator" >> "$GITHUB_PATH"
  printf 'ANDROID_HOME=%s\nANDROID_SDK_ROOT=%s\n' "$sdk" "$sdk" >> "$GITHUB_ENV"
  "$manager" --sdk_root="$sdk" --version
  # setup-android accepts SDK licenses; inspect the installed license files before downloading.
  [[ -s "$sdk/licenses/android-sdk-license" ]] || die 'Android SDK licenses not initialized'
  valid_image() {
    [[ -s "$image/package.xml" && -s "$image/source.properties" && -s "$image/system.img" ]] &&
    grep -Eq '^AndroidVersion\.ApiLevel[[:space:]]*=[[:space:]]*35[[:space:]]*$' "$image/source.properties" &&
    grep -Eq '^SystemImage\.Abi[[:space:]]*=[[:space:]]*x86_64[[:space:]]*$' "$image/source.properties" &&
    grep -Eq '^SystemImage\.TagId[[:space:]]*=[[:space:]]*google_apis[[:space:]]*$' "$image/source.properties"
  }
  ready=0
  if valid_image; then ready=1; else
    for attempt in 1 2 3; do
      # Only remove the incomplete image in this disposable runner's SDK.
      rm -rf -- "$image"
      log="$RUNNER_TEMP/bootik-android-diagnostics/sdk-image-attempt-$attempt.log"
      echo "Installing API 35 image (attempt $attempt/3)"
      if "$manager" --sdk_root="$sdk" --install "$package" --channel=0 > "$log" 2>&1; then
        cat "$log"
        if ! grep -Eqi 'Error on ZipFile|unknown archive|An error occurred while preparing SDK package' "$log" && valid_image; then ready=1; break; fi
      else cat "$log"; fi
      if [[ "$attempt" -lt 3 ]]; then sleep "$((attempt * 15))"; fi
    done
  fi
  [[ "$ready" == 1 ]] || die 'Android API 35 image unavailable after three attempts'
  "$manager" --sdk_root="$sdk" --list_installed > "$RUNNER_TEMP/bootik-android-diagnostics/sdk-packages.log"
  grep -Eq '^[[:space:]]*system-images;android-35;google_apis;x86_64[[:space:]]*\|' "$RUNNER_TEMP/bootik-android-diagnostics/sdk-packages.log" || die 'SDK package inventory missing API 35 image'
  echo BOOTIK_ANDROID_SYSTEM_IMAGE_READY
}
instrument() {
  diagnostics
  report="$RUNNER_TEMP/bootik-instrumentation"
  mkdir -p "$report"
  # The action supplies ANDROID_SERIAL; every ADB command targets that device.
  [[ -n "$ANDROID_SERIAL" ]] || die 'Missing emulator serial'
  adb get-state | grep -Fx device
  [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]] || die 'Emulator not booted'
  [[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" == 35 ]] || die 'Unexpected emulator API'
  adb shell getprop ro.product.cpu.abi | tr -d '\r' | grep -Fx x86_64
  echo BOOTIK_ANDROID_EMULATOR_READY
  adb install -r /tmp/bootik-apks/debug/bootik-debug.apk
  adb install -r -t /tmp/bootik-apks/androidTest/debug/bootik-debug-androidTest.apk
  cleanup_display() { adb shell wm size reset || true; adb shell wm density reset || true; }
  trap cleanup_display EXIT
  run_tests() {
    local output="$1" minimum="$2"; shift 2
    adb shell am instrument -w -r "$@" cm.naxa.bootik.test/androidx.test.runner.AndroidJUnitRunner | tee "$output"
    if grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|shortMsg=|INSTRUMENTATION_ABORTED|Process crashed' "$output"; then die "Instrumentation failure: $output"; fi
    local count
    count="$(sed -nE 's/^OK \(([0-9]+) tests?\)\r?$/\1/p' "$output")"
    [[ "$count" =~ ^[0-9]+$ ]] && (( count >= minimum )) || die "Insufficient or missing test count: $output"
  }
  run_tests "$report/bootik-instrumentation.txt" 22 -e notClass cm.naxa.bootik.BootikB2bConnectedScreenTest
  run_tests "$report/bootik-cash-recovery.txt" 3 -e class cm.naxa.bootik.BootikCashRecoveryInstrumentedTest
  run_tests "$report/bootik-b2b-native-contract.txt" 1 -e class cm.naxa.bootik.BootikB2bNativeContractTest
  for size in 640x1136 1600x1200; do
    adb shell wm size "$size"
    adb shell wm density 320
    adb shell wm size | tr -d '\r' | grep -F "Override size: $size"
    adb shell am force-stop cm.naxa.bootik
    run_tests "$report/bootik-responsive-$size.txt" 1 -e class 'cm.naxa.bootik.AppShellInstrumentedTest#compactAndWideLoginControlsRemainReachable'
  done
  printf 'source_sha=%s\nrun_id=%s\nrun_attempt=%s\n' "$GITHUB_SHA" "$GITHUB_RUN_ID" "$GITHUB_RUN_ATTEMPT" > "$report/provenance.txt"
  (cd "$report"; sha256sum bootik-instrumentation.txt bootik-cash-recovery.txt bootik-responsive-640x1136.txt bootik-responsive-1600x1200.txt provenance.txt > SHA256SUMS; sha256sum --check SHA256SUMS)
  echo BOOTIK_ANDROID_INSTRUMENTATION_PASS
}
case "$1" in prepare) prepare;; instrument) instrument;; *) die 'Unknown phase';; esac

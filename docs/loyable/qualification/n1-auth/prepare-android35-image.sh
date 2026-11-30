#!/usr/bin/env bash
# Isolated GitHub runner preparation. Never retries application instrumentation.
set -euo pipefail
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
if ! test -d "$sdk"; then echo "Android SDK directory unavailable" >&2; exit 1; fi
manager="$(command -v sdkmanager || true)"
if test -z "$manager"; then
  for candidate in "$sdk/cmdline-tools/latest/bin/sdkmanager" "$sdk"/cmdline-tools/*/bin/sdkmanager "$sdk/tools/bin/sdkmanager"; do
    if test -x "$candidate"; then manager="$candidate"; break; fi
  done
fi
if ! test -x "$manager"; then echo "Android SDK manager executable unavailable" >&2; exit 1; fi
echo "Android SDK manager resolved"
package='system-images;android-35;google_apis;x86_64'
image="$sdk/system-images/android-35/google_apis/x86_64"
log=$(mktemp)
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  if "$manager" --sdk_root="$sdk" --install "$package" --channel=0 >"$log" 2>&1; then
    cat "$log"
    if test -s "$image/package.xml" && test -s "$image/system.img" && ! grep -Eqi 'Error on ZipFile|unknown archive|error occurred while preparing SDK package' "$log"; then
      echo "LOYABLE_ANDROID35_IMAGE_READY"
      exit 0
    fi
  else
    cat "$log"
  fi
  if ! grep -Eqi 'Error on ZipFile|unknown archive|error occurred while preparing SDK package|connection reset|timed out|HTTP.*(429|50[234])' "$log" || test "$attempt" -eq 3; then
    echo "Android image preparation not confirmed" >&2
    exit 1
  fi
  echo "Android image transport/archive failure: bounded retry $attempt"
  sleep "$((15 * attempt))"
done
exit 1

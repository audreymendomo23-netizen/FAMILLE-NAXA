#!/usr/bin/env bash
set -u
adb reverse tcp:4444 tcp:4444
result=0
output_dir=apps/android/loyable/build/outputs/connected_android_test_additional_output
if [[ -n "${LOYABLE_PREBUILT_APKS:-}" ]]; then
  output_dir="$RUNNER_TEMP/loyable-instrumentation-captures"
  bash docs/loyable/qualification/n1-auth/run-prebuilt-navigation3.sh "$output_dir" || result=$?
else
  bash docs/loyable/qualification/n1-auth/run-native-journeys.sh || result=$?
fi
mkdir -p living-evidence
# Preserve only named synthetic navigation-failure captures and validated numeric diagnostics.
while IFS= read -r file; do
  test ! -s "$file" || cp "$file" living-evidence/ || true
done < <(find "$output_dir" -type f -name 'navigation-failure-*.png' 2>/dev/null | grep -E '/navigation-failure-(owner|tenant)-[0-4]\.png$')
adb logcat -d -v brief -s LoyableNavProof:I '*:S' | grep -oE 'role=(owner|tenant) target=[0-4] selected=[0-4,]* roots=[0-4,]* heading=[0-9]+$' || true
adb pull /sdcard/Download/loyable-theme-motion.mp4 living-evidence/loyable-theme-motion.mp4 || result=1
if test -s living-evidence/loyable-theme-motion.mp4; then
  if command -v ffprobe >/dev/null 2>&1; then
    ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration -of json living-evidence/loyable-theme-motion.mp4 > living-evidence/theme-motion-metadata.json || result=1
    python3 -c 'import json; d=json.load(open("living-evidence/theme-motion-metadata.json")); s=d["streams"][0]; assert s["width"]>0 and s["height"]>0 and float(d["format"]["duration"])>=4, d' || result=1
  else
    echo "Missing ffprobe: video not qualified"
    result=1
  fi
else
  result=1
fi
for name in login-owner.png login-day.png login-night.png dashboard-owner.png dashboard-tenant.png subscription-offers.png subscription-payment.png tenant-home.png tenant-rent.png tenant-rent-declarations.png tenant-declaration-form.png tenant-declaration-due.png tenant-active-rent-summary.png owner-collection-form.png owner-property-shortcut-form.png dashboard-drawer-owner.png dashboard-drawer-tenant.png tenant-services.png tenant-account.png direct-owner-faq.png direct-owner-notifications.png direct-owner-archive.png direct-owner-support.png direct-owner-backup.png direct-owner-security.png direct-owner-subscription.png direct-owner-collaborators.png direct-tenant-faq.png direct-tenant-notifications.png direct-tenant-archive.png direct-tenant-support.png shortcut-owner.png shortcut-tenant.png; do
  file=$(find "$output_dir" -type f -name "$name" -print -quit 2>/dev/null || true)
  if test -n "$file" && test -s "$file"; then
    cp "$file" "living-evidence/$name" || result=1
  else
    echo "Missing required evidence: $name"
    result=1
  fi
done
exit "$result"

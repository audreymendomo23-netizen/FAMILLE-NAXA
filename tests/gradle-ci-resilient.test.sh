#!/usr/bin/env bash
set -euo pipefail
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
export GRADLE_CI_RETRY_DELAY_SECONDS=0
export COUNTER="$dir/count"
cat > "$dir/fake" <<'SH'
#!/usr/bin/env bash
n=0; [[ ! -f "$COUNTER" ]] || read -r n < "$COUNTER"
n=$((n+1)); echo "$n" > "$COUNTER"
case "$1" in
  retry) if (( n < 3 )); then echo "Could not GET Maven artifact. Received status code 429 from server"; exit 17; fi;;
  exhaust) echo "Could not download artifact. Received status code 503 from server"; exit 17;;
  compile) echo "e: Kotlin compilation error"; exit 21;;
  mixed) echo "Could not GET artifact. Received status code 429 from server"; echo "There were failing tests"; exit 22;;
  success) :;;
esac
SH
chmod +x "$dir/fake"
run_case(){
  rm -f "$COUNTER"
  local code=0
  bash scripts/gradle-ci-resilient.sh "$dir/fake" "$1" || code=$?
  [[ "$code" == "$2" && "$(cat "$COUNTER")" == "$3" ]]
}
run_case success 0 1
run_case retry 0 3
run_case exhaust 17 3
run_case compile 21 1
run_case mixed 22 1
echo "GRADLE_CI_RETRY_POLICY 5/5 PASS"

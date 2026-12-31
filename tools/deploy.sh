#!/usr/bin/env bash
# What a deploy runs (.github/workflows/deploy-web.yml), and `npm run verify` on your own machine: the type
# check, the tests and the site build, side by side since none needs another's result. Each one's output is
# shown whole, once it is done. .cache/ makes the next run redo only what changed; delete it to start clean.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache/logs
export EXPO_NO_TELEMETRY=1 TMPDIR="$PWD/.cache/tmp"
mkdir -p "$TMPDIR"

names=()
pids=()
start() {
  local name=$1
  shift
  (
    SECONDS=0
    "$@" >".cache/logs/$name.log" 2>&1
    status=$?
    echo "$name took ${SECONDS}s" >>".cache/logs/$name.log"
    exit $status
  ) &
  names+=("$name")
  pids+=($!)
}

start types npx tsc --noEmit --incremental --tsBuildInfoFile .cache/types.tsbuildinfo
start tests npx jest --cacheDirectory .cache/jest
start build npx expo export --platform web

failed=0
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then result=ok; else result=FAILED failed=1; fi
  echo "::group::${names[$i]}: $result"
  cat ".cache/logs/${names[$i]}.log"
  echo "::endgroup::"
  [ "$result" = ok ] || echo "::error::${names[$i]} failed (see its log above)"
done
exit $failed

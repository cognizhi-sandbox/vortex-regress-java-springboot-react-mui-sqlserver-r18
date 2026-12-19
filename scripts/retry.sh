#!/usr/bin/env bash
# Runs a download step again when it fails: npm ci, the Maven wrapper's first call (it fetches
# Maven itself) and Maven's dependencies, and Playwright's browser. A package registry or Maven
# Central can refuse one request for a moment, and the first CI run of a new project once failed on
# exactly that ("wget: Failed to fetch ... apache-maven-3.9.16-bin.zip"). Never wrap a test or a
# build in it: a red test must stay red on its first run.
#
#   bash scripts/retry.sh "<command>"
#
# RETRY_ATTEMPTS (default 3) tries in all; RETRY_DELAY (default 10) seconds before the second, twice
# that before the third. The exit status is the last attempt's.
set -u
[ $# -eq 1 ] || { echo "usage: bash scripts/retry.sh \"<command>\"" >&2; exit 2; }
attempts=${RETRY_ATTEMPTS:-3}
delay=${RETRY_DELAY:-10}
n=1
while :; do
  sh -c "$1"
  s=$?
  [ "$s" -eq 0 ] && exit 0
  if [ "$n" -ge "$attempts" ]; then
    echo "[retry] gave up after ${n} attempts: exit status ${s}: $1" >&2
    exit "$s"
  fi
  echo "[retry] attempt ${n} of ${attempts} failed (exit status ${s}), again in $((delay * n))s: $1" >&2
  sleep $((delay * n))
  n=$((n + 1))
done

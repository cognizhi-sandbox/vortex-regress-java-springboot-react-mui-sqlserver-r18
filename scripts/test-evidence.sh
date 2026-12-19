#!/usr/bin/env bash
# The test run Vortex reads (testEvidence in .vortex/config.yaml): the backend's tests (Maven
# Surefire), the frontend's (Vitest) and the end-to-end tests (Playwright), merged into one JUnit
# report, .vortex-results/junit.xml. Exits non-zero when any of them failed.
#
# With VORTEX_REPLAY_FILES set (the replay's repeat runs at a ticket's [tdd:green] commit), only
# the ticket's own test files run, and a runner with none of them is skipped; see
# scripts/test-selection.sh. Otherwise everything runs.
set -uo pipefail
cd "$(dirname "$0")/.."
out=.vortex-results
mkdir -p "$out" && rm -f "$out"/*.xml

selection=$(bash scripts/test-selection.sh)
b=0 f=0 e=0
ran_backend=1
if [ "$selection" = all ]; then
  (cd backend && ./mvnw -B -q test); b=$?
  (cd frontend && npx vitest run --reporter=default --reporter=junit --outputFile.junit="../$out/frontend.xml"); f=$?
  PLAYWRIGHT_JUNIT_OUTPUT_NAME="$out/e2e.xml" npx playwright test --reporter=list,junit; e=$?
else
  backend=$(printf '%s\n' "$selection" | sed -n 1p)
  frontend=$(printf '%s\n' "$selection" | sed -n 2p)
  e2e=$(printf '%s\n' "$selection" | sed -n 3p)
  # Surefire rewrites only the reports of the classes it runs: the earlier run's reports of the
  # others would read as this run's.
  rm -rf backend/target/surefire-reports
  if [ -n "$backend" ]; then
    (cd backend && ./mvnw -B -q test -Dtest="$backend" -Dsurefire.failIfNoSpecifiedTests=false); b=$?
  else
    ran_backend=0
  fi
  if [ -n "$frontend" ]; then
    # shellcheck disable=SC2086 # one word per file
    (cd frontend && npx vitest run $frontend --reporter=default --reporter=junit --outputFile.junit="../$out/frontend.xml"); f=$?
  fi
  if [ -n "$e2e" ]; then
    # shellcheck disable=SC2086 # one word per file
    PLAYWRIGHT_JUNIT_OUTPUT_NAME="$out/e2e.xml" npx playwright test $e2e --reporter=list,junit; e=$?
  fi
fi

reports=("$out/frontend.xml" "$out/e2e.xml")
if [ "$ran_backend" -eq 1 ]; then reports=(backend/target/surefire-reports/TEST-*.xml "${reports[@]}"); fi
{
  echo '<?xml version="1.0" encoding="UTF-8"?>'
  echo '<testsuites>'
  # Each report on its own lines: a Surefire report ends without a newline, and the next report's
  # XML declaration would otherwise share a line with its closing tag and take it with it.
  for r in "${reports[@]}"; do if [ -f "$r" ]; then cat "$r"; echo; fi; done |
    sed -e 's#<?xml[^>]*?>##g' -e 's#</\{0,1\}testsuites[^>]*>##g'
  echo '</testsuites>'
} > "$out/junit.xml"
[ "$b" -eq 0 ] && [ "$f" -eq 0 ] && [ "$e" -eq 0 ]

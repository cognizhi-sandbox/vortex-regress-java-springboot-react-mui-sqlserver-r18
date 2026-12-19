#!/usr/bin/env bash
# Which tests a run of scripts/test-evidence.sh may limit itself to. Vortex's replay
# (.vortex/tdd-verify.sh, version 3) runs the tests again at a ticket's [tdd:green] commit to
# catch an unreliable test, and for those repeats it sets VORTEX_REPLAY_FILES to the files the
# ticket changed, one path per line. Only the ticket's own test files need running again: the full
# suite already ran once at that commit.
#
# Prints three lines, each empty when that runner has none of the ticket's test files:
#   1. the backend test class patterns, comma-separated, for Maven Surefire's -Dtest
#   2. the frontend test files, relative to frontend/, space-separated, for Vitest
#   3. the end-to-end test files, space-separated, for Playwright
# Prints "all" alone when VORTEX_REPLAY_FILES is unset or empty, or names no test file: then
# everything runs, as on any other run.
set -uo pipefail

files=${VORTEX_REPLAY_FILES:-}
# Each runner's own default test names: Maven Surefire's includes (Test*, *Test, *Tests,
# *TestCase), and Vitest's and Playwright's (*.test.* and *.spec.*, in .js, .ts, .jsx, .tsx and
# their .c/.m forms). A class is selected as `Name*` so its @Nested classes (Name$Inner) run too.
backend=$(printf '%s\n' "$files" |
  grep -E '^backend/src/test/java/(.+/)?(Test[^/]*|[^/]*(Test|Tests|TestCase))\.java$' |
  sed -E 's#^.*/##; s#\.java$#*#' | paste -sd, -)
frontend=$(printf '%s\n' "$files" | grep -E '^frontend/.+\.(test|spec)\.[cm]?[jt]sx?$' |
  sed -E 's#^frontend/##' | paste -sd' ' -)
e2e=$(printf '%s\n' "$files" | grep -E '^e2e/.+\.(test|spec)\.[cm]?[jt]sx?$' | paste -sd' ' -)

if [ -z "$backend$frontend$e2e" ]; then
  echo all
  exit 0
fi
printf '%s\n%s\n%s\n' "$backend" "$frontend" "$e2e"

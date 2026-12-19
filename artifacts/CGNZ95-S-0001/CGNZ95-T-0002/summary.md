# Summary — CGNZ95-T-0002

## What changed
Frontend only. HomePage replaced by a landing page at `/`; AppShell rebuilt as header + 240px left-rail GlobalNavigation (bottom tab bar under 900px) + footer; shared EmptyFrame, ErrorFrame ("Try again") and LoadingFrame; `/record` and `/review` render PrimaryAreaPage with the empty frame. Theme: buttons no longer upper-case.

## Files
frontend/src/{App.tsx,theme.ts}, components/{AppShell,GlobalNavigation,EmptyFrame,ErrorFrame,LoadingFrame}.tsx + tests, pages/{LandingPage,PrimaryAreaPage}.tsx (+test), HomePage removed, e2e/{home,shell}.spec.ts.

## AC coverage
Landing: LandingPage.test, e2e. Navigation: GlobalNavigation.test. Layout: AppShell.test. Empty/error frames: StateFrames.test.

## Verification
Local verify-full: all green (47 Vitest, 6 Playwright, backend tests). Design check: design-check.md (MCK-7/8 not measurable: no route uses ErrorFrame).

## Deviations
PLAN D1/D2 followed. No icon package in the stack, so logo and tabs are text only. Account link kept in the header.

CODE-REVIEW: self-review — sub-agent not run; checked against the ACs and the locked acceptance tests' selectors (one navigation landmark, one link per area in main, empty-frame text).

## Merge-gate return
CI failed the locked site-shell tests with `EADDRINUSE :::9181`: three capabilities' browser specs bind the same stand-in provider port in parallel workers. Not an app fault (the platform's green run passes C-0001 to C-0004 at the same code). Disputed with `a2a_dispute_test_case` (target test); no app change.

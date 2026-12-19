# PLAN — CGNZ95-T-0002 Bootstrap, landing page and shared site shell

Change: `cgnz95-i-0001-bootstrap-landing-page-and` (read design.md first). Service: `frontend/` only. System component: React.

## Objective
Replace the template sample home with a landing page, rebuild AppShell as header + 240px left-rail GlobalNavigation + footer, add shared Empty/Error/Loading frames.

## Design reference
Exported to `artifacts/CGNZ95-S-0001/design/` (see MANIFEST.md); also `design/DESIGN-GUIDE.md`, `design/tokens.mui.json`.
- default-site-shell.html / mobile-site-shell-mobile.html: route `/record` (empty frame inside shell), 1440 / 390.
- default-landing-page.html / mobile-landing-page-mobile.html: route `/`, 1440 / 390.
- default-empty-state.html / mobile-empty-state-mobile.html: route `/review` with no data, 1440 / 390.
- default-error-state.html / mobile-error-state-mobile.html: a page whose query fails (ErrorFrame + Try again), 1440 / 390.

## Steps
1. (tasks 1.1, 1.2) Keep scaffold and tooling. `e2e/home.spec.ts` asserts "Hello, world" and Ada Lovelace: replace that test with a landing-page assertion; keep the `/api/users/1` test.
2. (2.1, 2.2) `pages/LandingPage.tsx` at `/`: page title + one-line description, links to `/record` and `/review`. Delete HomePage and its test.
3. (3.1, 3.2) Rebuild `components/AppShell.tsx`: header (product name, Sign in/Sign out as today), persistent 240px `GlobalNavigation` (Landing, Record a time entry, Review entries; current page highlighted, NavLink), footer, `<Outlet/>` content with page title + description. Remove the Home/Account top-bar links (design guide overrides template); keep `/account` reachable. Mobile: collapse rail per mobile mockups.
4. (4.1-4.3) `EmptyFrame` (message + next-step), `ErrorFrame` (message + "Try again" calling a retry prop), `LoadingFrame`. Routes `/record` and `/review` render the EmptyFrame ("No entries yet — record your first one") until those capabilities ship.
5. Tests: Vitest+Testing Library per component/page (landing links, nav has landing link, shell has header/nav/footer around content, empty frame, error frame retry invokes callback); Playwright `e2e/shell.spec.ts` (root shows landing and links; nav on `/record` and `/review`; landing link works).
Use colours/type only via theme tokens; MUI components; no direct `fetch`.

## Fixed interface contracts
- `EmptyFrame({title?: string; message: string; action?: ReactNode})`; `ErrorFrame({message: string; onRetry: () => void})` renders a button named "Try again"; `LoadingFrame()` with accessible name "Loading". Later capabilities import these from `frontend/src/components/`.
- Routes: `/` landing, `/record`, `/review`, `/account`. Capabilities replace the element of `/record` and `/review`, adding no second menu.

## File ownership
frontend/src/App.tsx; frontend/src/components/{AppShell,GlobalNavigation,EmptyFrame,ErrorFrame,LoadingFrame}.tsx and tests; frontend/src/pages/LandingPage.tsx(+test), frontend/src/pages/PrimaryAreaPage.tsx; removal of pages/HomePage*; theme.ts only if needed; e2e/home.spec.ts; e2e/shell.spec.ts.

## Test harness and CI
Harness exists (Vitest, Playwright, JUnit reports). CI already runs on pull requests to `vortex/**` (.github/workflows/ci.yml), so no CI phase and no CI file edits.

## Spec discrepancies
- D1: tasks 3.1/3.2 and proposal say keep the template's top-bar navigation and add entries; the brief and DESIGN-GUIDE require a 240px left rail replacing the top-bar links. Followed the brief/guide; spec delta unchanged (it states no placement).
- D2: tasks 1.2 asks for a smoke test "if the template has none"; the template has e2e/home.spec.ts but it asserts the removed sample page, so it is updated rather than added.

## Definition of Done
AC-1..AC-5 of the ticket; app builds, typechecks, lints and its unit and E2E suites are green.

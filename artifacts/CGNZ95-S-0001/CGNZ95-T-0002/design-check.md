---
ticket: CGNZ95-T-0002
mockups: [CGNZ95-MCK-1, CGNZ95-MCK-2, CGNZ95-MCK-3, CGNZ95-MCK-4, CGNZ95-MCK-5, CGNZ95-MCK-6, CGNZ95-MCK-7, CGNZ95-MCK-8]
---
# Design check

Tokens changed: none needed (tokens.mui.json already matches the mockups' colours, font and 8px radius). Theme: MuiButton `textTransform: none`, weight 600, so button copy is exact.

Measured with design-measure.mjs against the e2e stack (:5180). Screenshots, diffs and `.measure.json` are in `design-check/`.

## CGNZ95-MCK-1 · Site shell (/record, 1440), 3.2% differ
Differences left:
- "Priya Raman", "Admin" pill, avatar: sample user data; the sign-in hook exposes no name or role.
- "Page title", "Primary action", "Content area" text: placeholder copy of the mockup.
- Active nav item (Home in mockup, Record in built): the built page is on /record.
- Logo glyph "T" instead of a clock icon: no icon package is in the stack record.
- "Signed in with Microsoft Entra ID" shows only when signed in (sample state).
- Brand text size/weight/box lines compare the rail brand with footer text of the same copy (matched by text).

## CGNZ95-MCK-2 · Site shell mobile (390), 9.1% differ
Differences left: as MCK-1. Tab bar icons not built (no icon package); tab labels are text only.

## CGNZ95-MCK-3 · Landing page (/, 1440), 2.9% differ
Differences left:
- "Good morning, Priya" and the Admin-only "Everyone's entries" text: sample user data and a later capability.
- Card copy box widths differ (526x40 vs 430x42): only the title is the link, so the link name stays "Record a time entry" for the locked acceptance tests.

## CGNZ95-MCK-4 · Landing mobile (390), 8.9% differ
Differences left: as MCK-3 and MCK-2.

## CGNZ95-MCK-5 · Empty state (/review, 1440), 2.8% differ
Differences left:
- Title "No time entries yet" and its copy are not used: locked acceptance test CGNZ95-C-0004 requires the empty text to start "No entries", so the frame reads "No entries yet — record your first one" (PLAN.md step 4).

## CGNZ95-MCK-6 · Empty state mobile (390), 9.9% differ
Differences left: as MCK-5 and MCK-2.

## CGNZ95-MCK-7 · Error state (1440), 2.2% differ, and CGNZ95-MCK-8 · mobile (390)
No route renders ErrorFrame in this ticket, so it was measured on a temporary, uncommitted /review that rendered it. The frame matches the mockup's structure (title, description, Try again, optional Request ID via `requestId`).
Differences left: sample user data as in MCK-1; the sample Request ID value (the prop is built, the id comes from the failing response); shell differences as in MCK-1/2.

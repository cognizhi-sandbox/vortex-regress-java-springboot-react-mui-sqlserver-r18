## Why

Users who record time need to look back at it. A signed-in user wants to see their own entries, newest first in a sortable table, and a chart of total hours per day that marks public holidays of their country. An Admin also reviews everyone's entries and locks a week (Monday to Sunday) so that no entry dated in it can be added or changed.

## What changes

- A review page with a sortable table (newest first) and a chart of total hours per day, rendering within 3 seconds for a user's own entries.
- Totals per day come from a database view, per user and across everyone for an Admin.
- The chart marks public holidays of the user's country from the Holidays service (holidays.v3); if it is unreachable the chart shows without marks.
- The country comes from a country claim in the sign-in token, with a configured default.
- An Admin-only control "Everyone's entries"; the server restricts a Reader to their own entries.
- An Admin-only week lock through a stored procedure the application calls; locked weeks reject adds and changes with a clear message. There is no unlock in this release.

Builds on the capability record-time-entry.

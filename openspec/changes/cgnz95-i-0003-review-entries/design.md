## Components

- Backend (`backend/`): `entry` package with `EntryController` (GET `/api/entries?scope=own|all`, paged with a stated maximum page size, sortable), `DailyTotalsController` (GET `/api/entries/daily-totals`), `WeekLockController` (POST `/api/week-locks`, `@PreAuthorize("hasRole('Admin')")`), a `HolidaysClient` (Spring `RestClient`, address from `VORTEX_INTERFACE_URL_HOLIDAYS_V3`, timeout, bounded retry for the safe GET, failure mapped to an empty list), and a `UserCountry` resolver reading the country claim with a configured default (`app.default-country`).
- Scope rule: `scope=all` requires the Admin role on the server, otherwise 403 as a problem-details response. A Reader always gets `userId` = token subject.
- Week lock check: the entry save path (record-time-entry) calls the same lock check; an entry dated in a locked week is rejected with 409 and a clear message.
- Frontend (`frontend/`): `ReviewPage` inside `RequireSignIn`, MUI X Data Grid (default sort date descending), MUI X Charts bar chart of daily totals with holiday markers, an "Everyone's entries" switch rendered only when the user has the Admin role, and a lock-week control for Admin. API calls go through `apiFetch()` with Zod schemas and TanStack Query. A Holidays failure yields a chart without marks.

## Data

- `time_entry` and `week_lock` (week_start, locked_by, locked_at) as JPA entities; regenerate `db/schema.sql`.
- View `v_daily_hours` (user_id, entry_date, total_hours) in `db/objects.sql`; the Admin all-users total is a sum over the view across users.
- Stored procedure `sp_lock_week(@week_start, @locked_by)` in `db/objects.sql`, which normalises to the Monday and inserts the lock idempotently. The application calls it; the Admin check is made on the server before the call.
- Only the user id identifies a person.

## Interfaces

- holidays.v3: `GET /api/v3/PublicHolidays/{year}/{countryCode}`, called per year shown, for the user's country.
- Sign-in token: `country` claim, read with the roles claim settings.

## Rules this capability touches

- ACC-001/ACC-002: sign-in on every API call; roles enforced on the server with `@PreAuthorize`.
- ACC-003: locking a week writes an audit record (who, what, when) through `week_lock`.
- API-103: errors are problem details with the request identifier.
- API-104: the entries list is paged with a maximum page size.
- API-106/ARC-105/AVL-002: Holidays client timeout, retry and mapping in one place.
- DATA-102: schema, view and procedure are committed with the code.
- OBS-xx: failures of Holidays are logged without personal data.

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

## Target design

### Components

- Backend (`backend/`, package `entry`): `EntryController` (`GET /api/entries?scope=own|all`, paged with a stated maximum page size, sortable); `scope=all` needs the Admin role on the server and otherwise answers 403 as problem details; a Reader always gets only the token's own user id.
- `DailyTotalsController` (`GET /api/entries/daily-totals`) reads the database view.
- `WeekLockController` (`POST /api/week-locks`, `@PreAuthorize("hasRole('Admin')")`) calls the stored procedure through the application.
- The entry save and change path checks the week lock and rejects an entry dated in a locked week with a clear message.
- `HolidaysClient`: one Spring `RestClient` client with a timeout and bounded retry for the safe GET, address from `VORTEX_INTERFACE_URL_HOLIDAYS_V3`; a failure is logged and mapped to an empty list.
- `UserCountry` resolver: the `country` claim of the token, else the configured default country.
- Frontend (`frontend/`): `ReviewPage` inside `RequireSignIn`; an MUI X Data Grid sorted newest first and sortable by column; an MUI X Charts bar chart of daily totals with holiday marks; the "Everyone's entries" control rendered only for the Admin role; a lock-week control for Admin. Calls go through `apiFetch()` with Zod schemas and TanStack Query. Data states use the shell's shared frames.

### Data

- Uses `time_entry` and `week_lock` from record-time-entry.
- View `v_daily_hours` (user_id, entry_date, total_hours) in `db/objects.sql`; the Admin all-users total sums the view across users.
- Stored procedure `sp_lock_week` in `db/objects.sql`: takes a date, normalises it to the Monday of its Monday to Sunday week, records week start, locked by and locked at. There is no unlock. View and procedure are created by versioned migrations.
- Only the user id identifies a person.

### Interfaces

- `holidays.v3` (Holidays): `GET /api/v3/PublicHolidays/{year}/{countryCode}`, outbound, for the user's country.
- Sign-in: Microsoft Entra ID; roles from the `roles` claim and the country from a `country` claim.
- Own API: `GET /api/entries`, `GET /api/entries/daily-totals`, `POST /api/week-locks`, described by springdoc-openapi.

### Stack choices

- Spring Boot 4.2.0, Spring Security 7.2.0 (`@PreAuthorize`), Spring Data JPA 4.2.0 and Hibernate ORM 7.4.15.Final over SQL Server 2022; view and procedure in SQL Server.
- Spring RestClient 7.1.0 for Holidays.
- React 19.3.1, MUI X Data Grid 9.19.0, MUI X Charts 9.19.0, TanStack Query 5.108.7 and Zod 4.6.7 for the page.
- Tested with `@WebMvcTest` and `TestIssuer` tokens per role (`AdminSignInTest`, `ReaderSignInTest`), WireMock for Holidays, throwaway-database tests for view and procedure, Vitest and Testing Library, and Playwright. The 3 second render target is measured by the proving test.

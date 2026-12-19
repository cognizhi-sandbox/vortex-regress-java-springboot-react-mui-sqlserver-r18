## Components

- Backend (`backend/`): `entry` package with `EntryController`, `DailyTotalsController`, `WeekLockController`, a `HolidaysClient` and a `UserCountry` resolver reading the country claim with a configured default (`app.default-country`).
  - `EntryController`: GET `/api/entries?scope=own|all&page=&size=&sort=`. Paged with a default page size of 20 and a maximum of 100; a larger `size` is refused with 400. The default order is `entry_date desc, id desc` (`id` is the unique tiebreaker, so pages never repeat or skip a row). `sort` accepts only a whitelist of fields (`entry_date`, `hours`), each followed by the `id` tiebreaker.
  - `DailyTotalsController`: GET `/api/entries/daily-totals?from=&to=&scope=own|all`. `from` and `to` are required ISO dates, `from` not after `to`, with a maximum span of 100 days, so the result holds at most 100 rows (one per day). A request over the span is refused with 400. The result is ordered by date ascending.
  - `WeekLockController`: POST `/api/week-locks`, `@PreAuthorize("hasRole('Admin')")`.
  - Index: an index on `time_entry (user_id, entry_date, id)` serves the own-scope list, the sorted list and the `v_daily_hours` view for a date range; the all-scope list and daily totals are served by an index on `time_entry (entry_date, id)`. Both are entity `@Index` declarations, with the regenerated `db/schema.sql` committed.
  - Data store time limit: the connection pool sets a connect timeout of 3 s, and each query carries a statement timeout of 5 s (`jakarta.persistence.query.timeout`), both below the 10 s maximum and the 3 s review page target.
- Validation (SEC-104): every request is narrowed by Jakarta Bean Validation (`spring-boot-starter-validation`) before business logic. List parameters are declared on a validated parameter record: `scope` is an enum (`own`, `all`), `page` is at least 0, `size` is 1 to 100, `sort` is from the whitelist, `from` and `to` are `LocalDate`. The week-lock body is a request record with a `LocalDate weekStart` (`@NotNull`, must be a Monday) and nothing else; unknown fields are refused. A request body over 1 MB is refused (`server.tomcat.max-swallow-size` and `spring.servlet.multipart.max-request-size` set, and the body size checked by a filter returning 413). A validation failure returns 400 as a problem-details response without internal names.
- `HolidaysClient` (Spring `RestClient`, address from `VORTEX_INTERFACE_URL_HOLIDAYS_V3`): the timeout, retry rule and error mapping are set once in this client's configuration, not at call sites. Connect timeout 1 s and read timeout 2 s (each at most 10 s and below the 3 s page target). The call is a GET, safe to repeat, so it is retried at most 3 attempts in total (the first call and two retries), with exponential backoff (200 ms, then 400 ms) plus a random jitter of up to 100 ms on each wait, so the worst case stays inside the page target. Failure after the last attempt is logged once with its context and mapped to an empty list.
- Scope rule: `scope=all` requires the Admin role on the server, otherwise 403 as a problem-details response. A Reader always gets `userId` = token subject. This rule is applied by one shared check used by both `EntryController` and `DailyTotalsController`: for `daily-totals`, a Reader gets only their own user id, and `scope=all` (the all-users total) requires Admin, checked on the server and refused otherwise with 403. The frontend switch is only a convenience and is never the check.
- Week lock check: the entry save path (record-time-entry) calls the same lock check; an entry dated in a locked week is rejected with 409 and a clear message.
- Frontend (`frontend/`): `ReviewPage` inside `RequireSignIn`, MUI X Data Grid (default sort date descending, server-side pagination with page size at most 100), MUI X Charts bar chart of daily totals for the visible date range (at most 100 days) with holiday markers, an "Everyone's entries" switch rendered only when the user has the Admin role, and a lock-week control for Admin. API calls go through `apiFetch()` with Zod schemas and TanStack Query. A Holidays failure yields a chart without marks.

## Data

- `time_entry` and `week_lock` (week_start, locked_by, locked_at) as JPA entities; regenerate `db/schema.sql`.
- View `v_daily_hours` (user_id, entry_date, total_hours) in `db/objects.sql`; the Admin all-users total is a sum over the view across users.
- Stored procedure `sp_lock_week(@week_start, @locked_by)` in `db/objects.sql`, which normalises to the Monday and inserts the lock idempotently. The application calls it; the Admin check is made on the server before the call.
- Only the user id identifies a person.

## Interfaces

- holidays.v3: `GET /api/v3/PublicHolidays/{year}/{countryCode}`, called per year shown, for the user's country.
- Sign-in token: `country` claim, read with the roles claim settings.

## Rules this capability touches

Guideline version: Guidelines v1.0.0.

- ACC-001, ACC-002, SEC-102: sign-in on every API call; roles enforced on the server with `@PreAuthorize`, and the security configuration denies by default, with only the named public list open.
- ACC-003, SEC-112: every insert, update and delete on the entries tables, including locking a week through `week_lock`, writes a row of who, what and when to an append-only `audit_log` table. The row is written by a database trigger declared in `db/objects.sql`, so no code path that changes the data can skip it. The acting user's identifier is set on the connection for each transaction and the trigger reads it. The application's database account has insert-through-trigger only: it holds no UPDATE or DELETE right on `audit_log`, and it does not own the schema (SEC-117). A change to `audit_log` is made only by the release step.
- API-103: errors are problem details (RFC 9457) with the request identifier; no stack trace or internal name reaches the client.
- API-104, PERF-005, DATA-106: the entries list takes a page number and a page size, with a default of 25 and a maximum of 100. A larger size is refused with a 400 problem details response. The list has a stable order and an index that serves it.
- API-106, ARC-105, AVL-002: the Holidays client has its timeout (at most 10 s), its retry rule (safe reads only, at most 3 attempts, increasing waits with a random element) and its error mapping in one place, the client for holidays.v3.
- DATA-102, REC-003: schema, view, procedure and trigger are committed with the code and applied by a release step.
- OBS-001, OBS-101, OBS-102, OBS-003, OBS-107: failures of Holidays are logged once, with context as identifiers and the request identifier, never personal data, as structured records on standard output.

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

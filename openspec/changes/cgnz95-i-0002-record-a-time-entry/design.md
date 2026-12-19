## Components

- Backend (Spring Boot): `TimeEntryController` (`POST /api/entries`, `@PreAuthorize("hasAnyRole('Admin','Reader')")`) takes a request record validated with Bean Validation (`@DecimalMin(value="0", inclusive=false)`, `@DecimalMax("24")`, `@PastOrPresent` on the date), calls `TimeEntryService`, and answers an `EntryView` record. Errors are RFC 9457 problem details.
- `TimeEntryService` saves through the Spring Data repository, increments a Micrometer `Counter` (`time_entries_saved`, shown at `/actuator/prometheus`), writes one log line (user id only), then calls `NotificationClient`.
- `NotificationClient`: one Spring `RestClient` client, address from `VORTEX_INTERFACE_URL_NOTIFICATION_V1`, with timeouts, and `POST /v1/notifications`. Any exception is caught and logged; the saved entry stays (the call is after commit, never inside the save transaction).
- Frontend: a React page wrapped in `RequireSignIn`, with React Hook Form and a Zod schema using the same rules, MUI fields labelled Date, Hours, Note and a Save button; it posts through `apiFetch()` with TanStack Query.
- Health: Actuator `/actuator/health` (liveness and readiness).

## Data

- `time_entry` (id, user_id, entry_date, hours, note, created_at) and `week_lock` (week_start, locked_by, locked_at), as JPA entities; `schema.sql` regenerated.
- Note tidying is in the database: an `INSTEAD OF`/`AFTER` insert and update trigger in `db/objects.sql` trims both ends and collapses space runs, so every save path stores the same value.

## Interfaces

- Notification notification.v1: `POST /v1/notifications`, outbound only.
- Sign-in: Entra ID JWT, roles from the `roles` claim, no accounts kept.
- Saving answers within 1 second at p95: one insert and one bounded-timeout notification call; the Notification call has a timeout well below that budget.

## Target design

### Components

- Backend (`backend/`, package `time`): `TimeEntryController` (`POST /api/entries`, `@PreAuthorize("hasAnyRole('Admin','Reader')")`) takes a request record validated with Bean Validation (hours more than 0 and at most 24, date not in the future), calls `TimeEntryService` and answers an `EntryView` record. Errors are RFC 9457 problem details.
- `TimeEntryService` saves through a Spring Data JPA repository, increments a Micrometer `Counter` of saved entries (read at `/actuator/prometheus`), writes one log line naming only the user id, then calls `NotificationClient` after the save has committed. A Notification failure is caught and logged; the entry stays.
- `NotificationClient`: one Spring `RestClient` client with a timeout, its address read from `VORTEX_INTERFACE_URL_NOTIFICATION_V1`.
- Frontend (`frontend/`): an entry page inside `RequireSignIn` with React Hook Form and a Zod schema holding the same rules as the server; MUI fields labelled Date, Hours and Note and a Save button; it posts through `apiFetch()` with TanStack Query.
- Health: Spring Boot Actuator `/actuator/health` with liveness and readiness.

### Data

- SQL Server 2022 tables `time_entry` (id, user_id, entry_date, hours, note, created_at) and `week_lock` (week_start, locked_by, locked_at), as JPA entities; `db/schema.sql` regenerated and committed.
- The database tidies the note: a trigger in `db/objects.sql` trims both ends and collapses runs of spaces on insert and update, so every save path stores the same value. Schema and trigger are applied by versioned migrations.
- Only the user id identifies a person; no personal data is stored or logged beyond it.

### Interfaces

- `notification.v1` (Notification): `POST /v1/notifications`, outbound, called once after a save.
- Sign-in: Microsoft Entra ID, OpenID Connect; the server is a JWT resource server, roles Admin and Reader from the `roles` claim; every API call needs a token (401 without, 403 for a missing role).
- Own API: `POST /api/entries`, described by springdoc-openapi.

### Stack choices

- Spring Boot 4.2.0 with Spring Security 7.2.0, Spring Data JPA 4.2.0 and Hibernate ORM 7.4.15.Final over SQL Server 2022 with the Microsoft JDBC driver; Jakarta Bean Validation for server rules.
- Spring RestClient 7.1.0 for the Notification call; Micrometer 1.18.0 with the Prometheus registry and Logback 1.6.6 for the metric and log line.
- React 19.3.1, React Hook Form 7.93.0, Zod 4.6.7, MUI 9.6.0 and TanStack Query 5.108.7 for the form.
- Tested with JUnit, `@WebMvcTest` with `TestIssuer` tokens, WireMock for Notification, a throwaway-database test for the trigger, Vitest and Testing Library, and Playwright. The 1 second p95 target is measured by the `test-perf` proving test.

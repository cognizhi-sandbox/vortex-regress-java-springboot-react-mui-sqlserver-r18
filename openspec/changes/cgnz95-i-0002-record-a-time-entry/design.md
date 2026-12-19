## Components

- Request id: a `RequestIdFilter` is the first servlet filter. It takes `X-Request-Id` from the request or generates a UUID, puts it in the SLF4J MDC as `request_id` (so every JSON log line carries it), adds it to the response header, and `NotificationClient` forwards it as `X-Request-Id` on every outgoing call. Every problem details response carries it as a `requestId` property.
- Backend (Spring Boot): `TimeEntryController` (`POST /api/entries`, `@PreAuthorize("hasAnyRole('Admin','Reader')")`) takes a request record validated with Bean Validation (`@DecimalMin(value="0", inclusive=false)`, `@DecimalMax("24")`, `@PastOrPresent` on the date, `@Size(max=500)` on Note) and a required `Idempotency-Key` header (`@Size(min=1, max=64)`), calls `TimeEntryService`, and answers an `EntryView` record. Request bodies over 1 MB are refused (`server.tomcat.max-swallow-size` and `spring.servlet.multipart.max-request-size` set to 1MB, and a filter that answers 413 problem details for a larger `Content-Length`). Errors are RFC 9457 problem details with the request id, and no stack trace or internal name.
- Idempotency: `time_entry` has columns `idempotency_key varchar(64) not null` and `note varchar(500)`, with a unique constraint on (`user_id`, `idempotency_key`). `TimeEntryService` first looks up the pair; if a row exists it returns that stored entry with 200 and saves nothing. A concurrent duplicate that hits the unique constraint is caught in the service, which then reads and returns the stored entry. A first save answers 201. The frontend generates one key per form submission and reuses it on retry.
- `TimeEntryService` saves through the Spring Data repository in one transaction, increments a Micrometer `Counter` (`time_entries_saved`, shown at `/actuator/prometheus`), writes one log line (user id only, with the request id from the MDC), then, after commit, calls `NotificationClient`.
- Audit: an AFTER INSERT, UPDATE, DELETE trigger on `time_entry` in `db/objects.sql` writes a row to `time_entry_audit` (user id, action, entry id, time) in the same transaction as the change, so no code path can skip it. The application's database account has INSERT-only rights on `time_entry_audit` (no UPDATE or DELETE), and the service also logs each audit event to standard output, the platform log stream. Any later update or delete of `time_entry` is audited the same way.
- `NotificationClient`: one Spring `RestClient` client, address from `VORTEX_INTERFACE_URL_NOTIFICATION_V1`, `POST /v1/notifications`. Its connect timeout (2 s), read timeout (5 s) and error mapping are set only in this class. It makes no retries, because `POST /v1/notifications` is not idempotent. The call is after commit, never inside the save transaction. An exception is logged once with its context (request id, status, no personal data) and mapped to "notification not sent"; the saved entry stays and the response is unaffected.
- Frontend: a React page wrapped in `RequireSignIn`, with React Hook Form and a Zod schema using the same rules (including Note at most 500 characters), MUI fields labelled Date, Hours, Note and a Save button; it posts through `apiFetch()` with TanStack Query, sending the `Idempotency-Key` header.
- Health: Actuator exposes `/actuator/health/liveness` and `/actuator/health/readiness`. Readiness includes the SQL Server connection (`db` indicator). Notification is not in readiness because the entry is saved without it; this capability does not call Holidays.

Rules this capability touches (guideline version 1.0.0, the version this project is pinned to):
- OBS-101, OBS-001, API-103: the `RequestIdFilter` above carries the id into logs, outgoing calls and errors.
- OBS-103, AVL-004: liveness and readiness endpoints, readiness checks SQL Server.
- API-105, AVL-006: `Idempotency-Key` stored with the entry, repeat returns the stored result.
- ACC-003, SEC-112: trigger-written audit row in the same transaction, insert-only account, copy to the log stream.
- ACC-001, ACC-002, SEC-102: `@PreAuthorize` on the endpoint, and the page is wrapped in `RequireSignIn`.
- API-106, ARC-105, AVL-002: timeouts and the no-retry rule are set in `NotificationClient` only.
- DATA-112, DATA-110: the notification call is after commit; a lost notification is logged, not retried.
- OBS-107, OBS-003: the notification error is logged once and mapped, not swallowed.
- SEC-004, SEC-104, PERF-006: Bean Validation on all fields and the 1 MB body limit.
- GOV-102: this list.

## Data

- `time_entry` (id, user_id, entry_date, hours, note, created_at), `week_lock` (week_start, locked_by, locked_at) and `audit_record` (id, actor, action, entity, entity_id, occurred_at), as JPA entities; `schema.sql` regenerated. `audit_record` is append-only: the application account has insert and select rights on it, no update or delete.
- Audit: `TimeEntryService` writes one `audit_record` in the same transaction as every create and update of a `time_entry` (and every `week_lock` change), so a change and its record commit or roll back together.
- Note tidying is a business rule and lives in the service layer: `TimeEntryService` (through a plain Java helper with no Spring in it) trims both ends of the note and collapses runs of spaces before saving, so every save path stores the same value. It is covered by a JUnit unit test that needs no server or database. The controller holds no tidying logic. A trigger in `db/objects.sql` that applies the same trim and collapse on insert and update stays only as a second line of defence for writes that bypass the service; it is not where the rule is defined.
- Time limits on the SQL Server connection, set in one place for every query of the application, read from the environment and not built into the artefact: HikariCP `connectionTimeout` 5 s (`SPRING_DATASOURCE_HIKARI_CONNECTION_TIMEOUT`), and on the datasource URL the SQL Server JDBC properties `loginTimeout=5` (connect) and `queryTimeout=8` (each statement), so the driver limits every statement, whichever code issues it. The JPA hint `jakarta.persistence.query.timeout` (8 s) may be added on top, never instead. All values are under the 10 s maximum.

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

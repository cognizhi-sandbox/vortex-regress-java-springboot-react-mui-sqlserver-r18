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

## Why

People need to record the hours they worked on a date, with a short note. The owner asked for one whole capability: a form with **Date**, **Hours** and **Note** fields and a **Save** button, validated the same way in the browser and on the server, with the note tidied by the database so every save path stores it the same way. Saving must answer within one second, tell the outside Notification service, and be observable (health, a Prometheus counter, one log line per save).

## What Changes

- A time-entry form for signed-in users (Entra ID, roles Admin and Reader enforced on the server).
- A save API with server-side validation (hours > 0 and ≤ 24, date not in the future).
- SQL Server tables for time entries and week locks; the database trims and collapses the note.
- A call to Notification (notification.v1, POST /v1/notifications) after a save; a failure keeps the entry and is logged.
- Health endpoint, saved-entries counter, one log line per save with no personal data beyond the user id.

## Impact

Backend `time` package, frontend entry page, `db/schema.sql`, `db/objects.sql`, a Notification client.

# Answer 5: Record a time entry

**Question.** Capability 'Record a time entry': a signed-in user fills a form with Date, Hours and Note and presses Save. Browser and server both require hours > 0 and ≤ 24 and a date that is not in the future. The database trims the note and collapses runs of spaces as it is stored. Each save calls the Notification service (POST /v1/notifications), answers within 1 second, increments a Prometheus saved-entries counter and writes one log line; the application exposes a health endpoint. Is this the complete behaviour of the feature, kept whole as one capability?

**Answer.** Yes. One capability 'record-time-entry': form with labelled fields Date, Hours, Note and a Save button; identical validation in browser and server (hours > 0 and ≤ 24, date not in the future); note tidied by the database on every save path; Notification service called through notification.v1 after a save, and a Notification failure does not roll back the save (logged); save answers in under 1 second (p95); health endpoint, saved-entries Prometheus counter, one log line per save.

**Answered by.** the autopilot policy (no person read it)

## Facts

- entry.fields: Date, Hours, Note
- entry.submit.label: Save
- entry.hours.rule: more than 0 and at most 24
- entry.date.rule: not in the future
- entry.validation: browser and server
- entry.note.tidy: database trims ends and collapses space runs
- entry.save.latency: under 1 second
- entry.notify: Notification service notification.v1 on save
- entry.metric: saved entries counter for Prometheus
- entry.log: one log line per save
- entry.health: health endpoint

## Statements it records

- A signed-in user can record an entry with the fields labelled Date, Hours and Note and a Save button.
- The form rejects hours that are not more than 0 and at most 24, and a date in the future, in the browser before sending; the server applies the same rules.
- The database trims spaces at both ends of the note and collapses runs of spaces into one, so every way of saving stores it the same way.
- When an entry is saved, the application tells the Notification service through its published contract.
- Saving an entry answers within one second.
- The application reports its health, counts saved entries as a metric Prometheus can read, and writes one log line for each save.

# Answer 3: Scope: in and out

**Question.** What is in and out of scope for Time entries? Proposed in scope, as exactly two features after the site shell: (1) Record a time entry (Date, Hours, Note, Save; browser and server validation; note tidied by the database; Notification service call on save; health, saved-entries metric and a log line per save), and (2) Review entries (sortable newest-first table, Everyone's entries for Admin, daily-hours chart from a database view, public holidays from the Holidays service, Admin week lock via a stored procedure). Proposed out of scope: editing or deleting entries beyond what week locking implies, approval workflows, reports or exports, and any user management beyond the Admin and Reader roles. Is that the right boundary?

**Answer.** In scope: the two features exactly as described, each kept whole. Out of scope: entry approval workflows, exports and reports, user administration, and any further integrations beyond Notification and Holidays.

**Answered by.** the autopilot policy (no person read it)

## Facts

- scope.features: record-time-entry, review-entries
- scope.feature.split: none: each feature kept whole
- scope.out: approval workflows, exports, user administration

## Statements it records

- The product delivers exactly two features after the site shell, in order: Record a time entry, then Review entries.
- Each feature is delivered whole and is not split into smaller features.

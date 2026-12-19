# Time entries (stack regression)

_PRD v5 · approved 2026-12-19 · by regress-stack-greenfield-179770089918692-lead@example.test. Published from the Design Workbench — edit it there, not here._

## Summary

Time entries lets signed-in people record the hours they worked on a date with a short note, and review those entries in a sortable table and a chart of total hours per day that marks public holidays. An Admin also reviews everyone's entries and can lock a week so that no entry dated in it can be added or changed.

## Context

A new product with no existing system and no data to migrate. People sign in with the project's identity provider, Microsoft Entra ID, and the product keeps no accounts of its own. It talks to two outside systems: the Notification service (`notification.v1`, Notification) and the Holidays service (`holidays.v3`, Holidays).

## Goals

- A signed-in user records hours worked on a date with a note. The form checks hours (more than 0, at most 24) and date (not in the future) in the browser, and the server checks the same rules.
- The database tidies the note on every way of saving (spaces trimmed, runs of spaces made one).
- Saving answers within 1 second (95th percentile), tells the Notification service (`notification.v1`, POST /v1/notifications), and a Notification failure keeps the entry and is logged.
- The application reports its health, counts saved entries in a metric Prometheus can read, and writes one log line per save with no personal data beyond the user id.
- A user sees their own entries newest first in a sortable table and a chart of total hours per day, rendered within 3 seconds. Totals come from a database view.
- The chart marks public holidays of the user's country from the Holidays service (`holidays.v3`, GET /api/v3/PublicHolidays/{year}/{countryCode}); if Holidays is unreachable the chart shows without marks. The country comes from a country claim in the sign-in token, with a configured default.
- An Admin can switch the table to everyone's entries with a control labelled "Everyone's entries"; a Reader is not offered it, and the server enforces this.
- An Admin can lock a week (Monday to Sunday) through a stored procedure the application calls; locked weeks reject adds and changes with a clear message.
- Sign-in is required on every API call; roles Admin and Reader come from the roles claim and are enforced on the server.

## Non-goals

- Unlocking a week: this release has no unlock function.
- Entry approval workflows.
- Exports and reports.
- User administration beyond the Admin and Reader roles.
- Integrations beyond Notification and Holidays.
- Editing or deleting entries beyond what week locking implies.
- Storing or logging personal data beyond the user id; accounts of the product's own.
- Migrating data from another system.

## Users

- Reader: records time entries and reviews only their own entries (table and chart). Is not offered "Everyone's entries" and cannot lock weeks.
- Admin: everything a Reader can do, plus switching the table to everyone's entries and locking a week.
- There is no anonymous access.

## User journeys

1. Reader or Admin records time: Sign-in, Landing page, Entry form (Date, Hours, Note, Save), saved confirmation.
2. Reader or Admin reviews own time: Sign-in, Landing page, Review page (sortable table, daily-hours chart with holiday marks).
3. Admin reviews everyone's time: Sign-in, Landing page, Review page, "Everyone's entries" control, table of all entries.
4. Admin locks a week: Sign-in, Landing page, Review page, week lock action, confirmation; a later add or change in that week shows the week-locked message on the Entry form.

## Capability map

- site-shell: landing page, global navigation, shared layout and state frames (empty and error).
- record-time-entry: the entry form, browser and server validation, note tidied by the database, Notification call on save, health, saved-entries metric and a log line per save.
- review-entries: sortable newest-first table, Everyone's entries for Admin, daily-hours chart from a database view with public holidays, and the Admin week lock; depends on record-time-entry.

## Screens

- Landing page: links to every primary area.
- Entry form: fields Date, Hours, Note and a Save button, with validation messages.
- Review page: sortable table of entries, daily-hours chart with holiday marks, the "Everyone's entries" control (Admin only) and the week lock action (Admin only).
- Shared empty frame and shared error frame with retry.

## Constraints and assumptions

- Sign-in: Microsoft Entra ID (OpenID Connect), tenant 01db967d-fdb3-4a44-a78f-f39d17a86045, roles Admin and Reader from the roles claim.
- Data: SQL Server 2022 tables for time entries (user id, date, hours, tidied note, created time) and week locks (week start, locked by, locked at), a view of total hours per day, and a stored procedure that locks a week; created by versioned migrations.
- Targets: save under 1 s (p95); review page under 3 s for a user's own entries.
- Delivery: built and tested in GitHub Actions, packaged as a Docker image, run with Docker Compose; previews use a stand-in sign-in provider, staging uses Entra ID.
- Assumptions: a week runs Monday to Sunday; the country comes from the token claim with a configured default; a Holidays outage leaves the chart without marks; a Notification outage does not roll back a save.

## Open questions

- The manifest lists record-time-entry and review-entries; the site-shell is added by the platform as capability 1 and is not in the manifest.

## Sources

The discovery interview answers 1 to 11 and the approved specifications of site-shell, record-time-entry and review-entries.

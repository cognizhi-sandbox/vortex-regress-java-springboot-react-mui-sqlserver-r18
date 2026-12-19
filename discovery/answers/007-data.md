# Answer 7: Data and integrations

**Question.** What data does the product keep, and where? Proposed: SQL Server 2022 holds time entries (user id, date, hours, tidied note, created time), week locks (week start, locked by, locked at), a database view giving total hours per user per day, and a stored procedure that locks a week. The note is tidied by the database on every save path. No personal data beyond the user id is stored or logged. Is that right?

**Answer.** Yes. SQL Server 2022 tables for time entries and week locks; a view for total hours per day (per user, and across everyone for Admin); a stored procedure to lock a week; the database tidies the note on every save path; only the user id identifies a person.

**Answered by.** the autopilot policy (no person read it)

## Facts

- data.store: SQL Server 2022
- data.tables: time entries, week locks
- data.view: total hours per day
- data.procedure: lock a week
- data.personal: user id only

## Statements it records

- Time entries and week locks are stored in SQL Server.
- A database view provides total hours per day, and the chart reads it.
- The application locks a week by calling a stored procedure.
- The database trims the note and collapses runs of spaces on every save path.
- The product stores no personal data beyond the user id.

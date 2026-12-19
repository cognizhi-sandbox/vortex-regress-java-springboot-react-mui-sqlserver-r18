# Answer 6: Review entries

**Question.** Capability 'Review entries': the user sees their own entries newest first in a sortable table and a chart of total hours per day (from a database view) that marks public holidays of the user's country from the Holidays service (GET /api/v3/PublicHolidays/{year}/{countryCode}). An Admin gets a control labelled "Everyone's entries" that switches the table to all entries; a Reader is not offered it. An Admin can lock a week through a stored procedure the application calls; after that no entry dated in that week can be added or changed. Is this the complete behaviour of the feature, kept whole as one capability that builds on recording entries?

**Answer.** Yes. One capability 'review-entries', depending on record-time-entry: sortable table of own entries, newest first; chart of total hours per day read from a database view; holidays of the user's country marked on the chart via holidays.v3, and the chart still shows without marks if Holidays is unreachable; Everyone's entries control for Admin only, enforced on the server; Admin week lock via a stored procedure, a week running Monday to Sunday, after which adds and changes dated in that week are rejected; page, table and chart render within 3 seconds.

**Answered by.** the autopilot policy (no person read it)

## Facts

- review.table.order: newest first, sortable
- review.chart: total hours per day from a database view
- review.holidays: Holidays service holidays.v3, public holidays of the user's country
- review.everyone.control: Everyone's entries, Admin only
- review.reader.scope: own entries only
- review.lock.actor: Admin
- review.lock.mechanism: stored procedure called by the application
- review.lock.effect: no entry dated in the locked week can be added or changed
- review.render.latency: under 3 seconds

## Statements it records

- A user sees their own entries, newest first, in a table they can sort.
- A user sees a chart of total hours per day, and the totals come from a database view.
- The chart marks the public holidays of the user's country, read from the Holidays service through its published contract.
- An Admin can switch the table to everyone's entries with a control labelled Everyone's entries; a Reader is not offered it and the server refuses it for a Reader.
- An Admin can lock a week through a stored procedure the application calls; from then on no entry dated in that week can be added or changed.
- The page, table and chart render within 3 seconds for a user's own entries.

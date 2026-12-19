# Answer 1: Goal and success

**Question.** What outcome should Time entries achieve, and how will you know it works? The brief describes two features: recording a time entry, and reviewing entries (table, daily-hours chart with holidays, Admin week lock). Is the goal that signed-in people can log their hours accurately, and that Admins can review all entries and lock finished weeks?

**Answer.** Signed-in users record hours worked per date with a note, and review their own entries in a sortable table and a daily-hours chart marked with public holidays. Admins also review everyone's entries and lock weeks so entries in a locked week can no longer be added or changed. Success: a saved entry is stored tidied, notifies the Notification service and answers within one second; the chart totals come from a database view; a locked week rejects adds and changes.

**Answered by.** the autopilot policy (no person read it)

## Facts

- goal.features: 2: record a time entry, review entries
- goal.save.latency: under 1 second
- goal.roles: Admin, Reader

## Statements it records

- A signed-in user can record the hours they worked on a date with a short note.
- A signed-in user can review their own entries, newest first, in a sortable table and a chart of total hours per day.
- An Admin can review everyone's entries and lock a week so no entry dated in that week can be added or changed.

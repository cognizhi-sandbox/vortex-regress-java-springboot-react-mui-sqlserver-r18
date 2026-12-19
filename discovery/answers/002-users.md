# Answer 2: Users and roles

**Question.** Who uses Time entries, and what may each role do? Proposed: a Reader records and reviews their own entries only; an Admin does the same and also reviews everyone's entries (the Everyone's entries control) and locks weeks. Is that the complete set of roles and permissions?

**Answer.** Two roles, both signed in through the project's identity provider. Reader: records time entries and reviews only their own entries (table, chart); is not offered Everyone's entries; cannot lock weeks. Admin: everything a Reader can do, plus switching the table to everyone's entries and locking a week. No anonymous access.

**Answered by.** the autopilot policy (no person read it)

## Facts

- roles: Admin, Reader
- role.reader.scope: own entries only
- role.admin.scope: own and everyone's entries, locks weeks
- access.anonymous: none

## Statements it records

- A Reader can record time entries and see only their own entries.
- A Reader is not offered the Everyone's entries control and cannot lock a week.
- An Admin can do everything a Reader can, switch the table to everyone's entries, and lock a week.
- Every user signs in; there is no anonymous access.

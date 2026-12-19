# Answer 10: Rules and policies

**Question.** Which rules apply? Proposed: hours greater than 0 and at most 24; date not in the future (browser and server); a week runs Monday to Sunday; only an Admin can lock a week; once locked, no entry dated in that week can be added or changed (rejected with a clear message); a Reader sees only their own entries, enforced on the server; there is no unlocking in this release. Is that the full set?

**Answer.** Yes, as proposed, including: weeks run Monday to Sunday, only Admin locks, locked weeks reject adds and changes, Reader scope enforced on the server, and no unlock function in this release.

**Answered by.** the autopilot policy (no person read it)

## Facts

- rule.hours: more than 0 and at most 24
- rule.date: not in the future
- rule.week: Monday to Sunday
- rule.lock.actor: Admin only
- rule.lock.effect: no add or change dated in the week
- rule.unlock: none in this release

## Statements it records

- Hours must be more than 0 and at most 24, checked in the browser and on the server.
- The entry date cannot be in the future, checked in the browser and on the server.
- A week runs Monday to Sunday.
- Only an Admin can lock a week.
- No entry dated in a locked week can be added or changed.
- A Reader can only see their own entries, enforced on the server.

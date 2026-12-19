# Answer 8: Other systems

**Question.** Which other systems does the product send data to or read data from? Proposed: the Notification service (notification.v1, POST /v1/notifications) receives a message when an entry is saved, and the Holidays service (holidays.v3, GET /api/v3/PublicHolidays/{year}/{countryCode}) is read for the chart. Two open points: where does the user's country come from (a per-user setting, or the sign-in token), and may a Notification or Holidays outage affect the user (proposed: a Notification failure never rolls back a save and is logged; a Holidays failure leaves the chart without marks)?

**Answer.** Two systems: Notification (notification.v1) and Holidays (holidays.v3). The user's country comes from a country claim in the sign-in token, with a configured default country when absent. A Notification failure does not roll back the save and is logged; a Holidays failure shows the chart without holiday marks.

**Answered by.** the autopilot policy (no person read it)

## Facts

- system.notification: Notification service notification.v1
- system.holidays: Holidays service holidays.v3
- user.country.source: country claim in sign-in token, configured default
- notification.failure: save kept, failure logged
- holidays.failure: chart without marks

## Statements it records

- On each saved entry the application calls POST /v1/notifications on the Notification service.
- A Notification failure does not roll back the save and is logged.
- The chart marks public holidays read from GET /api/v3/PublicHolidays/{year}/{countryCode} for the user's country.
- If the Holidays service is unreachable, the chart still shows without holiday marks.

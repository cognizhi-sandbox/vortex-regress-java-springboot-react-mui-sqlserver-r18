## 1. Data model

- [ ] 1.1 Define the week_lock entity and regenerate db/schema.sql
- [ ] 1.2 Add the daily hours view and the lock-week stored procedure to db/objects.sql

## 2. Backend

- [ ] 2.1 Entries endpoint with own/all scope, sorting, paging and server-side Admin check
- [ ] 2.2 Daily totals endpoint reading the view
- [ ] 2.3 Week lock endpoint calling the stored procedure, Admin only
- [ ] 2.4 Reject adds and changes dated in a locked week with a clear message
- [ ] 2.5 Holidays client with timeout and failure fallback; country from claim with default

## 3. Frontend

- [ ] 3.1 Review page with sortable table, newest first
- [ ] 3.2 Daily totals chart with holiday marks
- [ ] 3.3 Everyone's entries control for Admin only, and the lock-week control

## 4. Verification

- [ ] 4.1 Tests per role sign-in, lock rule, holidays failure and render time

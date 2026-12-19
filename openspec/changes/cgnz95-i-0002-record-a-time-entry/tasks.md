## 1. Data model

- [ ] 1.1 Define the TimeEntry and WeekLock entities and regenerate schema.sql
- [ ] 1.2 Add the database trigger that trims the note and collapses space runs

## 2. Backend

- [ ] 2.1 Add the save endpoint with Bean Validation and role enforcement
- [ ] 2.2 Add the Notification client with timeout, failure kept and logged
- [ ] 2.3 Add the saved-entries counter, per-save log line and health signals

## 3. Frontend

- [ ] 3.1 Build the entry form with Date, Hours, Note, Save and browser validation
- [ ] 3.2 Add tests for the form, the endpoint, the trigger and the Notification failure

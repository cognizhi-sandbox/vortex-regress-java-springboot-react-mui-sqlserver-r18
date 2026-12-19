## ADDED Requirements

### Requirement: Save latency
ID: CGNZ95-R-0001
Recovered from: IV-78da20a6-3b03ca45-001
Saving an entry SHALL answer within 1 second at the 95th percentile.

#### Scenario: Save answers quickly
ID: CGNZ95-R-0001.01
- **GIVEN** a signed-in user and a valid entry
- **WHEN** the entry is saved
- **THEN** the answer arrives within 1 second at the 95th percentile

### Requirement: Health, metric and log
ID: CGNZ95-R-0002
Recovered from: IV-78da20a6-3b03ca45-002
The application SHALL expose a health endpoint, a Prometheus-readable counter of saved entries, and write one log line per save containing no personal data beyond the user id.

#### Scenario: Save is counted and logged
ID: CGNZ95-R-0002.01
- **GIVEN** a running application
- **WHEN** an entry is saved
- **THEN** the saved-entries counter at the Prometheus endpoint rises by one and one log line naming only the user id is written

#### Scenario: Health is reported
ID: CGNZ95-R-0002.02
- **GIVEN** a running application
- **WHEN** the health endpoint is requested
- **THEN** it reports the application's health

### Requirement: Sign-in and roles
ID: CGNZ95-R-0004
Recovered from: IV-78da20a6-633130b3-001
The product SHALL require sign-in through Microsoft Entra ID on every API call, take roles Admin and Reader from the roles claim, and enforce roles on the server.

#### Scenario: No token
ID: CGNZ95-R-0004.01
- **GIVEN** a request without a token
- **WHEN** an API endpoint is called
- **THEN** the server answers 401

#### Scenario: Role from the claim
ID: CGNZ95-R-0004.02
- **GIVEN** a token whose roles claim holds Reader
- **WHEN** the user calls an Admin-only operation
- **THEN** the server refuses it with 403

### Requirement: Stored data
ID: CGNZ95-R-0005
Recovered from: IV-78da20a6-7fb639ea-001
The database SHALL hold time entries (user id, date, hours, tidied note, created time) and week locks (week start, locked by, locked at).

#### Scenario: Entry is stored
ID: CGNZ95-R-0005.01
- **GIVEN** a valid entry
- **WHEN** it is saved
- **THEN** a row holds the user id, date, hours, tidied note and created time

#### Scenario: Week lock columns
ID: CGNZ95-R-0005.02
- **GIVEN** the database schema
- **WHEN** the week lock table is read
- **THEN** it has week start, locked by and locked at

### Requirement: Entry form
ID: CGNZ95-R-0007
Recovered from: IV-78da20a6-a7f82400-001
The product SHALL provide a form with fields labelled Date, Hours and Note and a Save button for a signed-in user to record hours worked on a date.

#### Scenario: Form is shown
ID: CGNZ95-R-0007.01
- **GIVEN** a signed-in user
- **WHEN** the entry page opens
- **THEN** fields labelled Date, Hours and Note and a Save button are shown

#### Scenario: Entry is recorded
ID: CGNZ95-R-0007.02
- **GIVEN** the user fills valid values
- **WHEN** the user presses Save
- **THEN** the entry is saved

### Requirement: Entry validation
ID: CGNZ95-R-0008
Recovered from: IV-78da20a6-a7f82400-002
The browser form and the server SHALL both reject an entry whose hours are not more than 0 and at most 24, or whose date is in the future.

#### Scenario: Hours out of range
ID: CGNZ95-R-0008.01
- **GIVEN** an entry with hours 0 or 24.5
- **WHEN** it is submitted in the browser or sent to the server
- **THEN** the browser form shows an error and sends nothing, and the server answers 400

#### Scenario: Future date
ID: CGNZ95-R-0008.02
- **GIVEN** an entry dated tomorrow
- **WHEN** it is submitted
- **THEN** it is rejected by the browser and by the server

#### Scenario: Boundary accepted
ID: CGNZ95-R-0008.03
- **GIVEN** an entry with 24 hours dated today
- **WHEN** it is saved
- **THEN** it is accepted

### Requirement: Note tidying
ID: CGNZ95-R-0009
Recovered from: IV-78da20a6-a7f82400-003
The database SHALL trim spaces at both ends of the note and collapse runs of spaces to one on every path that saves an entry.

#### Scenario: Note through the application
ID: CGNZ95-R-0009.01
- **GIVEN** the note "  worked   on  report  "
- **WHEN** the entry is saved
- **THEN** the stored note is "worked on report"

#### Scenario: Note by direct insert
ID: CGNZ95-R-0009.02
- **GIVEN** a row inserted directly into the table with the same note
- **WHEN** it is stored
- **THEN** the stored note is "worked on report"

### Requirement: Notification on save
ID: CGNZ95-R-0010
Recovered from: IV-78da20a6-a7f82400-004
The application SHALL call the Notification service (notification.v1, POST /v1/notifications) after an entry is saved.

#### Scenario: Notification sent
ID: CGNZ95-R-0010.01
- **GIVEN** a valid entry
- **WHEN** it is saved
- **THEN** one POST /v1/notifications request is sent to the Notification service

### Requirement: Notification failure
ID: CGNZ95-R-0019
Recovered from: IV-78da20a6-f7d7e6c1-001
If the Notification service call fails, the application SHALL keep the saved entry and log the failure.

#### Scenario: Notification down
ID: CGNZ95-R-0019.01
- **GIVEN** the Notification service answers 500 or is unreachable
- **WHEN** an entry is saved
- **THEN** the entry remains stored, the save succeeds and the failure is logged

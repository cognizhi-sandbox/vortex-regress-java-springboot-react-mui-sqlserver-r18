## ADDED Requirements

### Requirement: Review page render time
ID: CGNZ95-R-0003
Recovered from: IV-78da20a6-3b03ca45-003
The review page, table and chart SHALL render within 3 seconds for a user's own entries.

#### Scenario: Own entries render in time
ID: CGNZ95-R-0003.01
- **GIVEN** a signed-in user with their own entries
- **WHEN** the review page is opened
- **THEN** the page, table and chart are rendered within 3 seconds

### Requirement: Daily hours view
ID: CGNZ95-R-0006
Recovered from: IV-78da20a6-7fb639ea-002
The database SHALL provide a view of total hours per day, per user and across everyone for an Admin.

#### Scenario: Totals per user
ID: CGNZ95-R-0006.01
- **GIVEN** a user with two entries of 3 and 4 hours on one date
- **WHEN** the view is read for that user
- **THEN** the total for that date is 7 hours

#### Scenario: Totals across everyone
ID: CGNZ95-R-0006.02
- **GIVEN** two users with entries on the same date
- **WHEN** an Admin reads the totals across everyone
- **THEN** the total for that date is the sum over both users

### Requirement: Own entries table
ID: CGNZ95-R-0011
Recovered from: IV-78da20a6-c2579f96-001
The review page SHALL show a signed-in user their own entries newest first in a sortable table.

#### Scenario: Default order
ID: CGNZ95-R-0011.01
- **GIVEN** a user with entries on three dates
- **WHEN** the review page is opened
- **THEN** the entries are listed with the latest date first

#### Scenario: Sorting
ID: CGNZ95-R-0011.02
- **GIVEN** the table is shown
- **WHEN** the user sorts by hours
- **THEN** the rows are reordered by hours

### Requirement: Daily hours chart
ID: CGNZ95-R-0012
Recovered from: IV-78da20a6-c2579f96-002
The review page SHALL show a chart of total hours per day, with totals read from a database view.

#### Scenario: Chart shows totals
ID: CGNZ95-R-0012.01
- **GIVEN** a user with entries on several days
- **WHEN** the review page is opened
- **THEN** the chart shows one total per day, as given by the database view

### Requirement: Public holiday marks
ID: CGNZ95-R-0013
Recovered from: IV-78da20a6-c2579f96-003
The chart SHALL mark the public holidays of the user's country, read from the Holidays service (holidays.v3, GET /api/v3/PublicHolidays/{year}/{countryCode}).

#### Scenario: Holidays marked
ID: CGNZ95-R-0013.01
- **GIVEN** the Holidays service returns a holiday on a charted date for the user's country
- **WHEN** the chart is shown
- **THEN** that date is marked as a public holiday

### Requirement: Chart without holiday marks
ID: CGNZ95-R-0014
Recovered from: IV-78da20a6-c2579f96-004
If the Holidays service is unreachable, the chart SHALL still show without holiday marks.

#### Scenario: Holidays unreachable
ID: CGNZ95-R-0014.01
- **GIVEN** the Holidays service does not answer
- **WHEN** the review page is opened
- **THEN** the chart shows the daily totals with no holiday marks and no error page

### Requirement: Everyone's entries control
ID: CGNZ95-R-0015
Recovered from: IV-78da20a6-c2579f96-005
An Admin SHALL be offered a control labelled "Everyone's entries" that switches the table to all users' entries, and a Reader SHALL NOT be offered it.

#### Scenario: Admin switches
ID: CGNZ95-R-0015.01
- **GIVEN** a signed-in Admin
- **WHEN** the Admin uses the "Everyone's entries" control
- **THEN** the table shows all users' entries

#### Scenario: Reader not offered
ID: CGNZ95-R-0015.02
- **GIVEN** a signed-in Reader
- **WHEN** the review page is opened
- **THEN** no "Everyone's entries" control is shown

### Requirement: Server-side entry scope
ID: CGNZ95-R-0016
Recovered from: IV-78da20a6-ecd36074-001
The server SHALL restrict a Reader to their own entries and allow all entries only to an Admin.

#### Scenario: Reader asks for all
ID: CGNZ95-R-0016.01
- **GIVEN** a signed-in Reader
- **WHEN** the Reader requests everyone's entries from the API
- **THEN** the server refuses the request

#### Scenario: Admin asks for all
ID: CGNZ95-R-0016.02
- **GIVEN** a signed-in Admin
- **WHEN** the Admin requests everyone's entries
- **THEN** the server returns all users' entries

### Requirement: Admin week lock
ID: CGNZ95-R-0017
Recovered from: IV-78da20a6-ecd36074-002
An Admin SHALL be able to lock a week (Monday to Sunday) through a stored procedure in the database that the application calls; only an Admin may lock.

#### Scenario: Admin locks a week
ID: CGNZ95-R-0017.01
- **GIVEN** a signed-in Admin
- **WHEN** the Admin locks the week containing a date
- **THEN** the application calls the stored procedure and the week from Monday to Sunday is locked

#### Scenario: Reader tries to lock
ID: CGNZ95-R-0017.02
- **GIVEN** a signed-in Reader
- **WHEN** the Reader asks to lock a week
- **THEN** the server refuses and no lock is recorded

### Requirement: Locked week rejects changes
ID: CGNZ95-R-0018
Recovered from: IV-78da20a6-ecd36074-003
Once a week is locked, the server SHALL reject with a clear message any add or change of an entry dated in that week.

#### Scenario: Add in a locked week
ID: CGNZ95-R-0018.01
- **GIVEN** a locked week
- **WHEN** a user saves a new entry dated in that week
- **THEN** the server rejects it with a message that the week is locked

#### Scenario: Change in a locked week
ID: CGNZ95-R-0018.02
- **GIVEN** an existing entry in a week that is then locked
- **WHEN** the entry is changed
- **THEN** the server rejects the change with a message that the week is locked

### Requirement: User country from token
ID: CGNZ95-R-0020
Recovered from: IV-78da20a6-f7d7e6c1-002
The user's country SHALL come from a country claim in the sign-in token, with a configured default country when the claim is absent.

#### Scenario: Claim present
ID: CGNZ95-R-0020.01
- **GIVEN** a token with a country claim
- **WHEN** holidays are looked up
- **THEN** the claim's country is used

#### Scenario: Claim absent
ID: CGNZ95-R-0020.02
- **GIVEN** a token without a country claim
- **WHEN** holidays are looked up
- **THEN** the configured default country is used

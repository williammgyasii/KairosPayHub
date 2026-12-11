## ADDED Requirements

### Requirement: Saved lead counts, filters, and send order
The saved leads page SHALL show how many saved churches have not been sent an invite and how many have. Those counts SHALL cover every saved church, including churches on other pages. The operator SHALL filter the table by sent or not sent, and by outcome. The list SHALL place churches that have not been sent above churches that have. A newly sent church SHALL sort at the bottom of the sent churches.

#### Scenario: Unsent churches stay above sent churches
- **WHEN** the operator opens saved leads that include a church not yet sent and a church already sent
- **THEN** the unsent church is listed first and the sent church is listed after it

#### Scenario: Counts stay whole when the table is filtered
- **WHEN** the operator filters saved leads to sent churches
- **THEN** the table shows sent churches and the not-sent count still includes churches that were filtered out

### Requirement: Select unreached saved leads
The saved leads table SHALL show a checkbox beside each church name. A church that has already been reached SHALL have a disabled checkbox. Selecting every reachable church on the current page SHALL be available from the header checkbox. A selection SHALL remain when the operator changes pages.

#### Scenario: Operator selects churches on the page
- **WHEN** the operator checks two saved churches that have not been reached
- **THEN** both stay selected and Reach out shows that count

#### Scenario: A reached church cannot be selected
- **WHEN** a saved church has already been reached
- **THEN** its checkbox is disabled

#### Scenario: Selection survives a page change
- **WHEN** the operator selects a church and opens another page of saved leads
- **THEN** that church stays selected

### Requirement: One letter with a church-name slot
Opening a batch reach-out SHALL request one draft for the whole selection. That draft SHALL use the token `{church}` wherever the church name belongs, and SHALL NOT name one selected church. Reach out SHALL stay disabled until the message contains `{church}`. The operator MAY edit the draft before sending.

#### Scenario: Opening a batch writes one draft
- **WHEN** the operator opens Reach out for two selected churches
- **THEN** the system requests one template draft and shows that subject and message

#### Scenario: Message has no church slot
- **WHEN** the batch message does not contain `{church}`
- **THEN** Reach out stays disabled and nothing is sent

### Requirement: Send the letter one church after another
The system SHALL send the selection one church after the previous send finishes, in selection order. Every `{church}` token in the subject and the message SHALL become that church’s name. A subject with no token SHALL stay the same for every church. Each send SHALL call the existing per-church message endpoint with its own idempotency key. While sending, the button SHALL show which church in the selection is in flight. When a send fails, the loop SHALL stop, churches already sent SHALL stay reached, and the operator SHALL see the name of the church that failed. A retry in the same panel SHALL reuse the idempotency key of a church that has not succeeded.

#### Scenario: Operator sends one letter to two churches
- **WHEN** the operator reaches out to two selected churches with a message containing `{church}`
- **THEN** each church is sent its own email, in order, with that church’s name in place of `{church}`, and the two sends use different idempotency keys

#### Scenario: A send fails midway
- **WHEN** the second church’s send fails
- **THEN** the first church stays reached, no further church is sent, and the failure names the second church

#### Scenario: The same panel retries a failed church
- **WHEN** a batch send fails for a church and the operator reaches out again without closing the panel
- **THEN** that church is sent with the same idempotency key

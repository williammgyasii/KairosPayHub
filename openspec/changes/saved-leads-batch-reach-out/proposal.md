## Why

Saved-lead outreach sends one church at a time, and each draft is a fresh model call. The invitation is the same letter with a different church name, so selecting several saved churches and filling that name in is enough.

## What Changes

- Saved leads gain a checkbox beside the church name. A church already marked reached cannot be checked. The selection stays when the operator changes pages.
- With one or more churches selected, Reach out asks the writer for one letter. The letter uses `{church}` instead of a real church name. The operator can edit it, then the same letter is sent to each selected church.
- Send walks the selection one church after another. Each `{church}` in the subject and message becomes that church’s name. Each church uses the existing message endpoint and its own idempotency key.
- If a send fails, the loop stops. Churches already sent stay reached, and the toast names the church that failed.
- The single-church mail action still writes a draft for that one church. The batch path writes one template draft, then fills the name per church.

## Capabilities

### New Capabilities

- `outreach/batch-reach-out`: Select unreached saved leads and send one letter, with the church name filled in, one email after another.

### Modified Capabilities

- (none)

## Impact

- **Frontend**: saved-leads table selection, batch message panel, a pure mail-merge helper.
- **API**: none. Each email is the existing `POST /api/outreach/churches/{id}/messages` call.
- **Tests**: helper cases for the token, stop-on-failure, and page selection; saved-page cases for two sends and a disabled reached row.

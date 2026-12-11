## Context

Saved leads already send through `POST /api/outreach/churches/{id}/messages` with an `Idempotency-Key`. A failed send releases that key so the same key can retry. A new key is a new send. The draft writer is a separate call and addresses one church by name.

## Goals / Non-Goals

**Goals:**

- One pure helper fills `{church}` and walks sends in order, stopping at the first failure.
- The saved-leads page owns selection and calls that helper. The table only paints checkboxes.
- One template draft for the selection. The writer is told to use `{church}` and to leave out any real church name. The page then fans that letter out.

**Non-Goals:**

- Selecting churches on the search page.
- Generating a fresh draft per church. One template draft is the whole model cost.
- Sending churches that already have `sentAt`.

## Decisions

### 1. Mail merge is a pure function

`fillChurchName` replaces every `{church}` token. `reachOutInOrder` sends the snapshot one lead after another and returns who succeeded and who failed. The page does not loop on the endpoint itself.

**Alternative:** a batch endpoint. The per-church claim, mailbox, and idempotency key already exist, so a second write path would fork that lock.

### 2. Selection order is send order

Checking a row appends it. The header checkbox appends the current page’s reachable rows in table order. Changing pages does not clear the list. Churches already reached are ignored by the toggle.

**Alternative:** sort by name across pages. The operator cannot see that order, and pages are loaded one at a time.

### 3. Keys live for the open panel

Opening the batch panel assigns one idempotency key per selected church. A retry in that panel reuses those keys. Closing the panel drops them. Successful churches leave the selection so they are not sent again.

### 4. The table does not decide policy

Checkboxes render only when the saved page passes a selection. `leadCanBeSelected` is the rule (no `sentAt`). Search results pass nothing, so they stay a plain table.

## Risks / Trade-offs

- [A church name itself contains `{church}`] → The token is replaced with that name. Saved church names are place names, not the token.
- [The operator changes the selection while a send is in flight] → The loop uses the snapshot from when Reach out was clicked. Completed churches are removed from the selection afterward.
- [A long selection is slow] → Sends wait on each other on purpose, so a failure stops the rest.

## 1. Mail merge

- [x] 1.1 Add failing tests for `{church}` replacement, send order, stop-on-failure, and page selection. Verify they fail.
- [x] 1.2 Add `batch-reach-out` so those tests pass.

## 2. Saved leads

- [x] 2.1 Add failing saved-page tests: two churches get their own names and keys, a reached row cannot be checked, a missing token cannot send, a midway failure stops and names the church, and a retry reuses the key. Verify they fail.
- [x] 2.2 Paint checkboxes from the selection props and wire the batch panel to the helper. Verify the saved-page tests pass and the single-church tests still pass.

## 3. Verify

- [x] 3.1 Restart the dev servers and confirm the saved-leads page loads.

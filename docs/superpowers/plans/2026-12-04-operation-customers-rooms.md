# Operational customers, rooms and schedule Implementation Plan

**Goal:** Deliver the next approved Admin CRM PR: customer/room list, search, registration/detail, room-site linking and unified schedule.
**Architecture:** /operation is a super-only menu with customers/rooms tabs. Use deployed OPC/OPR operations via existing server-only reads and same-origin mutation wrapper. Explicit public schemas strip extras. Registration keys remain stable until explicit new registration; controlled form inputs survive errors. Linking has explicit confirmation for disconnect and conflict comparison/acknowledgment before version retry, never auto-replays. API remains authority for links/holds/dates.
**Tech Stack:** Next16 App Router/React19/Zod4/node:test/npm, existing design tokens/components.

1. Add response/input/query schemas, presentation, canonical routes; RED/GREEN input/null/zero/guest restrictions/query/hold behavior tests.
2. Add super-only menu/proxy/layout and safe Korean search + schedule query return paths, keeping other route rules unchanged; test allow/deny and injection cases.
3. Customer lists, bounded pagination/search, registration with duplicate candidates, detail/history. No links to unimplemented contract/application pages.
4. Room lists/search/register (paginated host selection before form), details/link candidates/manual UUID, hold/maintenance/unknown availability and online/offline schedule/date filters. No new backend mutations unsupported by API.
5. Meaningful mutation tests with mocked Next request context and mock API, full tests/tsc/lint/default build; local browser smoke with synthetic API/session only; fresh-context review.
6. Split commits by shared contracts/navigation, customers, rooms/link/schedule, validation/docs as needed; push/open main PR. No merge/deploy or production writes.

Ruling: An initial host picker is server-paginated; room inputs are entered only after selecting a verified host. A different host starts a new registration. Schedule is shown inline on room detail. Existing online /contracts routes are not used for offline contract IDs. Only API-provided availability is shown; unknown is never converted to available.

Verification ledger: Base 0bf3287 (PR29 merged). Initial new-model test failed for missing module, then all 234 tests passed. Full route typegen/tsc/lint/default production build passed. Fresh-context review checked API contracts, privilege gates, links, key retention and conflict logic with no actionable findings. Browser inspected customer list/form only; further browser authority was denied by automatic review usage limit. Safe synthetic HTTP integration of actual Next actions passed registration/conflict/retry/unlink/hold/403, including a customer action router-state payload. The temporary browser proxy delay was not reproduced on direct action requests (84ms with route state). No code change was made based only on that proxy symptom.

Ruling: Additional visual interactions remain unverified due to browser automatic-review usage limit; no alternate browser mechanism was used. HTTP checks exercised test code with synthetic fixtures and no browser state or actual service data. Local harness files live outside the repository and are not deployment changes.

Regression: Unknown API codes matching JavaScript prototype properties must use the generic conflict message; verified failing before the own-property guard and passing after it.

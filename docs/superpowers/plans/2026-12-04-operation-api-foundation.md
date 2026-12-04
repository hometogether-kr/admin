# Admin operation API foundation Implementation Plan

**Goal:** Prepare the shared Admin API layer for the deployed CRM/operation endpoints without adding feature screens.
**Architecture:** Extend the existing operation allowlist, server-only transport and authenticated mutation context. Keep legacy mutation results unchanged; opt into typed success data with mutateWithData. Parse VERSION_CONFLICT.current through explicit target-specific public schemas, never forward arbitrary upstream error bodies. Keep the existing same-origin/authorization wrapper and single 401 refresh replay.
**Tech Stack:** Next.js 16, React 19, TypeScript, Zod 4, ky 2, npm/node:test.

1. Register 23 operation endpoints (customer/room/application/offline contract) with super-only roles and exact request/query metadata. Verify paths and deny other roles.
2. Require caller-owned UUID Idempotency-Key for the three registrations. Retain it on the existing 401 replay, reject on unrelated operations, validate expectedVersion on versioned operation mutations, keep retry:0.
3. Add explicit public current schemas and target/id validation. Pass safe conflict data with stable Korean copy; malformed or unrelated current becomes a generic error requiring reload. Preserve original inputs at the future form layer; no automatic 409 replay.
4. Add opt-in typed mutation success data without changing legacy result shapes; reuse the existing auth, refresh, revalidation and mutation wrapper. Do not parse transformed success responses twice.
5. RED/GREEN regression tests, full test/typecheck/lint/build, independent final review. Split transport/contracts and typed result delivery/docs commits; push and open main-target PR. Do not merge/deploy.

Ruling: This PR adds infrastructure and consumer examples only. Comparison UI, form-specific inputs, feature navigation and screens belong to subsequent feature PRs. next/server-actions bundled documentation was read before modifying mutation code. No new raw credential or arbitrary header forwarding.

Verification: New endpoint/current tests failed on main, transport key/version/data tests reproduced missing behavior, and invalid cache-path preflight failed before fix. Final npm test: 206 passed; next typegen/tsc, lint, default Turbopack production build and git diff --check passed. Independent API/controller comparison review reported no actionable findings.

Ruling: Admin uses package-lock.json, so npm ci was used for isolated, locked dependency installation. The original shared node_modules symlink was replaced with local dependencies for Turbopack build verification; dependency versions and package-lock.json are unchanged. Test harness uses Node 22.3+ official module mocks for Next request-context boundaries only.

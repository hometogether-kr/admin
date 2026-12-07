import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_ROLES } from "@/lib/contracts/admin-role";
import { ADMIN_OPERATIONS } from "@/lib/api/operations";
import { roleCanAccessMenu } from "@/lib/auth/roles";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { allocationInputSchema, allocationLimit, settlementDetailHref } from "./models";

const contractId = "a493c6d1-3664-485d-a191-4a727676bd39";
const roundId = "16af1dc3-0548-4fcc-b7f5-3cf639a622a2";

test("all API-authorized admins can open settlement operations", () => {
  for (const role of ADMIN_ROLES) assert.equal(roleCanAccessMenu(role, "settlements"), true);
  assert.deepEqual(ADMIN_OPERATIONS.find((op) => op.id === "SET-04")?.roles, ADMIN_ROLES);
  const url = settlementDetailHref(contractId, { roundPage: 2, auditPage: 3 });
  assert.equal(normalizeReturnTo(url), url);
  assert.equal(normalizeReturnTo(`${url}&other=1`), "/");
});

test("the allocation cap is derived from eligible rounds of the same contract", () => {
  const transaction = { contractId, unallocatedKrw: 12000, reviewReason: null } as const;
  const round = { contractId, state: "WAITING", matchState: "NONE", pricingState: "FINALIZED", remainingKrw: 9000 } as const;
  assert.equal(allocationLimit(transaction, round), 9000);
  assert.equal(allocationLimit(transaction, { ...round, contractId: roundId }), 0);
  assert.equal(allocationLimit(transaction, { ...round, remainingKrw: null }), 0);
  assert.equal(allocationLimit(transaction, { ...round, state: "EXPIRED" }), 0);
});
test("allocation input accepts positive whole KRW only and normalizes the reason", () => {
  const input = { roundId, expectedRoundVersion: "1", expectedTransactionVersion: 2, amountKrw: "3000", reason: " 확인  " };
  assert.deepEqual(allocationInputSchema.parse(input), { ...input, expectedRoundVersion: 1, amountKrw: 3000, reason: "확인" });
  for (const amountKrw of ["", "0", "3.5", "3e3", "9007199254740992"]) {
    assert.equal(allocationInputSchema.safeParse({ ...input, amountKrw }).success, false);
  }
  for (const reason of ["  ", "\0bad", "가".repeat(501)]) {
    assert.equal(allocationInputSchema.safeParse({ ...input, reason }).success, false);
  }
});

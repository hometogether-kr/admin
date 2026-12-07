import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";

const transactionId = "fd6b63f4-6c39-4012-b526-481f421ccd5f";
const contractId = "a493c6d1-3664-485d-a191-4a727676bd39";
const roundId = "16af1dc3-0548-4fcc-b7f5-3cf639a622a2";
const requestKey = "e0427308-c878-4d36-97c4-b31d811539c7";
const time = "2026-12-07T10:00:00.000Z";
const invalidated: string[] = [];
const jar = new Map<string, string>();
const rounds = [{ id: roundId, version: 1, limit: 8000 }];
const valid = { roundId, amountKrw: "5000", reason: " 입금 대조 " };

mock.module("next/navigation", {
  namedExports: { forbidden: () => { throw new Error("FORBIDDEN"); }, redirect: () => { throw new Error("REDIRECT"); } },
});
mock.module("next/cache", {
  namedExports: { revalidatePath: (path: string) => invalidated.push(path) },
});
mock.module("next/headers", {
  namedExports: {
    headers: async () => new Headers({ origin: "http://127.0.0.1:3000" }),
    cookies: async () => ({
      get: (name: string) => jar.has(name) ? { value: jar.get(name) } : undefined,
      set: ({ name, value }: { name: string; value: string }) => jar.set(name, value),
    }),
  },
});
Object.assign(process.env, {
  NODE_ENV: "test",
  ADMIN_API_BASE_URL: "http://127.0.0.1:3001",
  ADMIN_PUBLIC_ORIGIN: "http://127.0.0.1:3000",
  ADMIN_SESSION_SECRET: Buffer.alloc(32, 1).toString("base64url"),
  ADMIN_SESSION_MAX_AGE_SECONDS: "3600",
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: Buffer.alloc(32, 2).toString("base64"),
});

beforeEach(async () => {
  invalidated.length = 0;
  jar.clear();
  const { commitAdminSession, sealAdminSession } = await import("@/lib/auth/session");
  const now = Math.floor(Date.now() / 1000);
  const refreshToken = await new SignJWT({ sub: contractId })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt(now).setExpirationTime(now + 3600)
    .sign(Buffer.alloc(32, 4));
  await commitAdminSession(await sealAdminSession({
    sub: contractId, adminRole: "cs", displayName: null, accessToken: "test-access", refreshToken,
  }));
});

async function send(fields = valid) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  const { allocateSettlementDeposit } = await import("./actions");
  return allocateSettlementDeposit(transactionId, 2, requestKey, rounds, { kind: "idle" }, form);
}

test("배분은 서버에 보존된 버전과 요청 키를 쓰고 거래·회차·이력을 갱신한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    requests.push(request.clone());
    return Response.json({
      amountKrw: 5000,
      transaction: { id: transactionId, contractId, sourceTransactionRef: "TX-1", evidenceReference: "ev-1",
        receivedKrw: 8000, allocatedKrw: 5000, unallocatedKrw: 3000, actualAt: time, verifiedAt: time,
        state: "PARTIALLY_ALLOCATED", reviewReason: null, version: 3 },
      round: { roundId, contractId, roundNumber: 1, dueDate: "2026-12-07", state: "WAITING",
        matchState: "PARTIAL", pricingState: "FINALIZED", matchedKrw: 5000, remainingKrw: 3000, paidAt: null, version: 2 },
      audit: { id: requestKey, roundId, actorId: contractId, action: "ALLOCATE", reason: "입금 대조", amountKrw: 5000,
        beforeUnallocatedKrw: 8000, afterUnallocatedKrw: 3000, createdAt: time },
    });
  });
  const result = await send();
  assert.equal(result.kind, "success");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, "POST");
  assert.equal(new URL(requests[0].url).pathname, `/admin/settlement-transactions/${transactionId}/allocations`);
  assert.equal(requests[0].headers.get("Idempotency-Key"), requestKey);
  assert.deepEqual(await requests[0].json(), {
    roundId, amountKrw: 5000, reason: "입금 대조", expectedTransactionVersion: 2, expectedRoundVersion: 1,
  });
  assert.deepEqual(invalidated, ["/settlements", `/settlements/${transactionId}`]);
});

test("목록 밖 회차와 배분 한도를 넘는 금액은 전송하지 않는다", async (t) => {
  const transport = t.mock.method(globalThis, "fetch", async () => { throw new Error("unexpected API call"); });
  assert.equal((await send({ ...valid, roundId: contractId })).kind, "error");
  assert.equal((await send({ ...valid, amountKrw: "8001" })).kind, "error");
  assert.equal(transport.mock.callCount(), 0);
});

test("버전 충돌은 조회를 갱신하고 자동으로 배분을 다시 보내지 않는다", async (t) => {
  const transport = t.mock.method(globalThis, "fetch", async () => Response.json({
    statusCode: 409, code: "SETTLEMENT_VERSION_CONFLICT", message: "private message",
    path: `/admin/settlement-transactions/${transactionId}/allocations`, timestamp: time,
  }, { status: 409 }));
  const result = await send();
  assert.equal(result.kind, "error");
  if (result.kind === "error") assert.match(result.message, /최신|갱신/);
  assert.deepEqual(invalidated, ["/settlements", `/settlements/${transactionId}`]);
  assert.equal(transport.mock.callCount(), 1);
});

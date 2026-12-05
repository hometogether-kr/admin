import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
import { ID, OTHER_ID, contract } from "../operation-api/test-fixtures";
const jar = new Map<string, string>();
const invalidated: string[] = [];
const invalidatedTypes = new Map<string, string | undefined>();
let origin = "http://127.0.0.1:3000";
mock.module("next/navigation", {
  namedExports: {
    forbidden: () => {
      throw new Error("NEXT_HTTP_ERROR_FALLBACK;403");
    },
    redirect: () => {
      throw new Error("NEXT_REDIRECT");
    },
  },
});
mock.module("next/cache", {
  namedExports: {
    revalidatePath: (path: string, type?: string) => {
      invalidated.push(path);
      invalidatedTypes.set(path, type);
    },
  },
});
mock.module("next/headers", {
  namedExports: {
    headers: async () => new Headers({ origin }),
    cookies: async () => ({
      get: (name: string) =>
        jar.has(name) ? { value: jar.get(name) } : undefined,
      set: ({ name, value }: { name: string; value: string }) =>
        jar.set(name, value),
    }),
  },
});
Object.assign(process.env, {
  NODE_ENV: "test",
  ADMIN_API_BASE_URL: "http://127.0.0.1:3001",
  ADMIN_PUBLIC_ORIGIN: origin,
  ADMIN_SESSION_SECRET: Buffer.alloc(32, 1).toString("base64url"),
  ADMIN_SESSION_MAX_AGE_SECONDS: "3600",
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: Buffer.alloc(32, 2).toString("base64"),
});
const form = (fields: Record<string, string | undefined>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields))
    if (v !== undefined) data.set(k, v);
  return data;
};
async function session(adminRole = "super") {
  const { sealAdminSession, commitAdminSession } =
    await import("@/lib/auth/session");
  const now = Math.floor(Date.now() / 1000);
  const refreshToken = await new SignJWT({ sub: ID })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(Buffer.alloc(32, 4));
  await commitAdminSession(
    await sealAdminSession({
      sub: ID,
      adminRole,
      displayName: null,
      accessToken: "test-access",
      refreshToken,
    }),
  );
}
beforeEach(async () => {
  jar.clear();
  invalidated.length = 0;
  invalidatedTypes.clear();
  origin = "http://127.0.0.1:3000";
  await session();
});
const fd = (fields: Record<string, string | undefined> = {}) =>
  form({ expectedVersion: "3", ...fields });
const envelope = (code: string, current?: unknown) => ({
  statusCode: 409,
  code,
  message: "private-upstream",
  path: `/admin/operation/contracts/${ID}`,
  timestamp: "2026-12-05T00:00:00.000Z",
  current,
});
for (const [change, suffix, method, input, want] of [
  [
    "update",
    "",
    "PATCH",
    {
      startDate: "2027-01-01",
      managementFeeKrwMode: "none",
      exitFeeKrwMode: "custom",
      exitFeeKrw: "0",
    },
    {
      expectedVersion: 3,
      startDate: "2027-01-01",
      managementFeeKrw: null,
      exitFeeKrw: 0,
    },
  ],
  [
    "cancel",
    "/cancel",
    "POST",
    { reason: " 일정 변경 " },
    { expectedVersion: 3, reason: "일정 변경" },
  ],
  ["end", "/end", "POST", { reason: "" }, { expectedVersion: 3, reason: null }],
  [
    "earlyExit",
    "/early-exit",
    "POST",
    { reason: " 퇴실 확인 ", actualEndDate: "2026-01-01" },
    { expectedVersion: 3, reason: "퇴실 확인", actualEndDate: "2026-01-01" },
  ],
  [
    "release",
    "/release-review-hold",
    "POST",
    { reason: "API 미사용", actualEndDate: "bad" },
    { expectedVersion: 3 },
  ],
] as const)
  test(`${change}는 정확한 API·버전·선택 필드만 보내고 관련 화면을 갱신한다`, async (t) => {
    let request: Request | undefined;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      request = (input as Request).clone();
      return Response.json({ ...contract, version: 4 });
    });
    const { changeContract } = await import("./management-actions");
    const result = await changeContract(
      ID,
      { kind: "idle" },
      fd({ change, ...input, guestId: OTHER_ID, periodReviewHold: "false" }),
    );
    assert.equal(result.kind, "success");
    assert.ok(request);
    assert.equal(request.method, method);
    assert.equal(
      new URL(request.url).pathname,
      `/admin/operation/contracts/${ID}${suffix}`,
    );
    assert.equal(request.headers.get("Idempotency-Key"), null);
    assert.deepEqual(await request.json(), want);
    assert.ok(invalidated.includes(`/operation/contracts/${ID}`));
    assert.equal(invalidatedTypes.get("/operation"), "layout");
    assert.equal(invalidatedTypes.get("/reservations/[id]"), "page");
    assert.equal(JSON.stringify(result).includes("private-canary"), false);
  });
test("정상 종료의 직접 날짜는 유지하고 미선택 날짜·금액은 생략한다", async (t) => {
  let body: unknown;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    body = await (input as Request).json();
    return Response.json(contract);
  });
  const { changeContract } = await import("./management-actions");
  const result = await changeContract(
    ID,
    { kind: "idle" },
    fd({ change: "end", actualEndDate: "2026-01-02" }),
  );
  assert.equal(result.kind, "success");
  assert.deepEqual(body, { expectedVersion: 3, actualEndDate: "2026-01-02" });
});
test("모든 변경의 버전 충돌은 최신 계약을 보존하고 자동 재전송하지 않는다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async () => {
    writes++;
    return Response.json(
      envelope("VERSION_CONFLICT", { ...contract, version: 4 }),
      { status: 409 },
    );
  });
  const { changeContract } = await import("./management-actions");
  for (const change of ["update", "cancel", "end", "earlyExit", "release"]) {
    const result = await changeContract(
      ID,
      { kind: "idle" },
      fd({
        change,
        monthlyRentKrwMode: "custom",
        monthlyRentKrw: "0",
        actualEndDate: "2026-01-01",
        reason: "확인",
      }),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error")
      assert.equal(result.conflict?.current.version, 4);
    assert.equal(JSON.stringify(result).includes("private"), false);
  }
  assert.equal(writes, 5);
  assert.equal(invalidatedTypes.get("/operation"), "layout");
});
for (const [code, match] of [
  ["OFFLINE_CONTRACT_STATE_INVALID", /상태/],
  ["ACCEPTED_PERIOD_OVERLAP", /겹/],
  ["PREVIOUS_CONTRACT_HAS_SUCCESSOR", /후속/],
  ["PREVIOUS_CONTRACT_PERIOD_OVERLAP", /이전|후속/],
  ["ROOM_SCHEDULE_UNVERIFIED", /보류|확인/],
  ["LEGACY_CONTRACT_PERIOD_UNVERIFIED", /기존 계약/],
] as const)
  test(`${code}는 원문 없이 구체적인 안내를 제공한다`, async (t) => {
    t.mock.method(globalThis, "fetch", async () =>
      Response.json(envelope(code), { status: 409 }),
    );
    const { changeContract } = await import("./management-actions");
    const result = await changeContract(
      ID,
      { kind: "idle" },
      fd({ change: "cancel", reason: "확인" }),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error") assert.match(result.message, match);
    assert.equal(JSON.stringify(result).includes("private"), false);
  });
test("잘못된 작업·입력·대상·미래 날짜는 전송 전에 차단한다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async () => {
    writes++;
    return Response.json(contract);
  });
  const { changeContract } = await import("./management-actions");
  for (const fields of [
    { change: "delete" },
    { change: "update" },
    { change: "update", startDate: "2027-02-29" },
    { change: "update", startDate: "2027-02-01", plannedEndDate: "2027-01-01" },
    { change: "earlyExit", reason: " ", actualEndDate: "2026-01-01" },
    { change: "end", actualEndDate: "9999-12-31" },
    { change: "cancel", expectedVersion: "0" },
    { change: "cancel", reason: "a".repeat(501) },
  ])
    assert.equal(
      (await changeContract(ID, { kind: "idle" }, fd(fields))).kind,
      "error",
    );
  assert.equal(
    (await changeContract("bad", { kind: "idle" }, fd({ change: "cancel" })))
      .kind,
    "error",
  );
  assert.equal(writes, 0);
});
test("응답의 계약 ID가 다르면 성공/충돌 스냅샷으로 사용하지 않는다", async (t) => {
  let conflict = false;
  t.mock.method(globalThis, "fetch", async () =>
    conflict
      ? Response.json(
          envelope("VERSION_CONFLICT", { ...contract, id: OTHER_ID }),
          { status: 409 },
        )
      : Response.json({ ...contract, id: OTHER_ID }),
  );
  const { changeContract } = await import("./management-actions");
  assert.equal(
    (await changeContract(ID, { kind: "idle" }, fd({ change: "cancel" }))).kind,
    "error",
  );
  conflict = true;
  const result = await changeContract(
    ID,
    { kind: "idle" },
    fd({ change: "cancel" }),
  );
  assert.equal(result.kind, "error");
  if (result.kind === "error") assert.equal(result.conflict, undefined);
});
test("다른 출처와 권한 없는 역할은 모든 계약 변경을 차단한다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async () => {
    writes++;
    return Response.json(contract);
  });
  const { changeContract } = await import("./management-actions");
  origin = "https://evil.test";
  assert.equal(
    (await changeContract(ID, { kind: "idle" }, fd({ change: "cancel" }))).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  for (const change of ["update", "cancel", "end", "earlyExit", "release"])
    await assert.rejects(
      changeContract(ID, { kind: "idle" }, fd({ change })),
      /403/,
    );
  assert.equal(writes, 0);
});

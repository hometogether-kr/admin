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
const NEW_ID = "00000000-0000-4000-8000-000000000003";
const dates = { startDate: "2027-04-01", plannedEndDate: "2027-06-30" };
const fd = (fields: Record<string, string | undefined> = {}) =>
  form({ ...dates, ...fields });
const created = (roomId = OTHER_ID) => ({
  ...contract,
  id: NEW_ID,
  previousContractId: ID,
  operatingRoom: { id: roomId, name: "후속 방" },
});
const envelope = (code: string) => ({
  statusCode: 409,
  code,
  message: "private-upstream",
  path: "/admin/operation/contracts",
  timestamp: "2026-12-05T00:00:00.000Z",
});
for (const mode of ["renew", "move"] as const)
  test(`${mode}는 이전 계약 게스트를 재조회해 같은 키·이전 연결·금액을 전송한다`, async (t) => {
    const posts: Request[] = [];
    let reads = 0;
    const target = mode === "renew" ? OTHER_ID : ID;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      const r = input as Request;
      if (r.method === "GET") {
        reads++;
        return Response.json(contract);
      }
      posts.push(r.clone());
      return Response.json(created(target), { status: 201 });
    });
    const { registerSuccessor } = await import("./successor-actions");
    const data = () =>
      fd({
        guestId: ID,
        previousContractId: OTHER_ID,
        managementFeeKrwMode: "none",
        exitFeeKrwMode: "custom",
        exitFeeKrw: "0",
        periodMode: "months",
        durationMonths: "3",
      });
    const result = await registerSuccessor(
      ID,
      mode,
      target,
      NEW_ID,
      { kind: "idle" },
      data(),
    );
    await registerSuccessor(ID, mode, target, NEW_ID, { kind: "idle" }, data());
    assert.equal(result.kind, "success");
    assert.equal(reads, 2);
    assert.equal(posts.length, 2);
    assert.equal(posts[0].headers.get("Idempotency-Key"), NEW_ID);
    assert.equal(new URL(posts[0].url).pathname, "/admin/operation/contracts");
    const want = {
      previousContractId: ID,
      guestId: OTHER_ID,
      operatingRoomId: target,
      durationMonths: 3,
      ...dates,
      managementFeeKrw: null,
      exitFeeKrw: 0,
    };
    assert.deepEqual(await posts[0].json(), want);
    assert.deepEqual(await posts[1].json(), want);
    assert.equal(JSON.stringify(result).includes("private-canary"), false);
    assert.equal(invalidatedTypes.get("/operation"), "layout");
  });
test("재시도는 이전 계약의 보류·취소만으로 API의 요청 키 결과 조회를 막지 않는다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) =>
    (input as Request).method === "GET"
      ? Response.json({
          ...contract,
          state: "cancelled",
          periodReviewHold: true,
        })
      : (writes++, Response.json(created(), { status: 201 })),
  );
  const { registerSuccessor } = await import("./successor-actions");
  const result = await registerSuccessor(
    ID,
    "renew",
    OTHER_ID,
    NEW_ID,
    { kind: "idle" },
    fd(),
  );
  assert.equal(result.kind, "success");
  assert.equal(writes, 1);
});
test("모드와 이전 방이 맞지 않으면 쓰지 않는다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    if ((input as Request).method !== "GET") writes++;
    return Response.json(contract);
  });
  const { registerSuccessor } = await import("./successor-actions");
  assert.equal(
    (await registerSuccessor(ID, "renew", ID, NEW_ID, { kind: "idle" }, fd()))
      .kind,
    "error",
  );
  assert.equal(
    (
      await registerSuccessor(
        ID,
        "move",
        OTHER_ID,
        NEW_ID,
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
  assert.equal(writes, 0);
});
test("입력·키·대상·모드 오류는 읽기 전에 거절한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(contract);
  });
  const { registerSuccessor } = await import("./successor-actions");
  for (const fields of [
    { startDate: "2027-02-29" },
    { plannedEndDate: "2027-03-31" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "-1" },
  ])
    assert.equal(
      (
        await registerSuccessor(
          ID,
          "renew",
          OTHER_ID,
          NEW_ID,
          { kind: "idle" },
          fd(fields),
        )
      ).kind,
      "error",
    );
  assert.equal(
    (
      await registerSuccessor(
        "bad",
        "renew",
        OTHER_ID,
        NEW_ID,
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
  assert.equal(
    (
      await registerSuccessor(
        ID,
        "bad",
        OTHER_ID,
        NEW_ID,
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
  assert.equal(
    (
      await registerSuccessor(
        ID,
        "renew",
        OTHER_ID,
        "bad",
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
  assert.equal(calls, 0);
});
for (const [code, match] of [
  ["PREVIOUS_CONTRACT_PERIOD_OVERLAP", /이전|후속|확보/],
  ["PREVIOUS_CONTRACT_INVALID", /이전|게스트|호스트/],
  ["ROOM_SCHEDULE_UNVERIFIED", /보류|확인/],
] as const)
  test(`${code}를 안전하게 안내하고 자동 재시도하지 않는다`, async (t) => {
    let writes = 0;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) =>
      (input as Request).method === "GET"
        ? Response.json(contract)
        : (writes++, Response.json(envelope(code), { status: 409 })),
    );
    const { registerSuccessor } = await import("./successor-actions");
    const result = await registerSuccessor(
      ID,
      "renew",
      OTHER_ID,
      NEW_ID,
      { kind: "idle" },
      fd(),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error") assert.match(result.message, match);
    assert.equal(writes, 1);
    assert.equal(JSON.stringify(result).includes("private"), false);
  });
test("이전 계약의 대상 불일치·게스트 누락·404는 새 계약을 쓰지 않는다", async (t) => {
  let state = 0,
    writes = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    if ((input as Request).method !== "GET") writes++;
    return state === 0
      ? Response.json({ ...contract, id: OTHER_ID })
      : state === 1
        ? Response.json({ ...contract, guest: null })
        : Response.json(
            { statusCode: 404, message: "private" },
            { status: 404 },
          );
  });
  const { registerSuccessor } = await import("./successor-actions");
  for (state = 0; state < 3; state++)
    assert.equal(
      (
        await registerSuccessor(
          ID,
          "renew",
          OTHER_ID,
          NEW_ID,
          { kind: "idle" },
          fd(),
        )
      ).kind,
      "error",
    );
  assert.equal(writes, 0);
});
test("다른 이전 계약에 연결된 결과는 등록 성공으로 내보내지 않는다", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) =>
    (input as Request).method === "GET"
      ? Response.json(contract)
      : Response.json(
          { ...created(), previousContractId: OTHER_ID },
          { status: 201 },
        ),
  );
  const { registerSuccessor } = await import("./successor-actions");
  assert.equal(
    (
      await registerSuccessor(
        ID,
        "renew",
        OTHER_ID,
        NEW_ID,
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
});
test("출처·역할 검사는 이전 계약 읽기와 새 쓰기 전에 실행한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(contract);
  });
  const { registerSuccessor } = await import("./successor-actions");
  origin = "https://evil.test";
  assert.equal(
    (
      await registerSuccessor(
        ID,
        "renew",
        OTHER_ID,
        NEW_ID,
        { kind: "idle" },
        fd(),
      )
    ).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(
    registerSuccessor(ID, "renew", OTHER_ID, NEW_ID, { kind: "idle" }, fd()),
    /403/,
  );
  assert.equal(calls, 0);
});

import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
import { ID, OTHER_ID, application } from "../operation-api/test-fixtures";
const jar = new Map<string, string>();
const invalidated: string[] = [];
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
  namedExports: { revalidatePath: (path: string) => invalidated.push(path) },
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
  origin = "http://127.0.0.1:3000";
  await session();
});
const envelope = (current: unknown, code = "VERSION_CONFLICT") => ({
  statusCode: 409,
  code,
  message: "private-message",
  path: `/admin/operation/applications/${ID}`,
  timestamp: "2026-12-05T00:00:00.000Z",
  current,
});
test("정정은 선택한 필드만 PATCH하고 null과 전화번호를 보존한다", async (t) => {
  const writes: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const req = input as Request;
    if (req.method === "GET") return Response.json(application);
    writes.push(req.clone());
    return Response.json({ ...application, version: 4 });
  });
  const { changeApplication } = await import("./actions");
  const result = await changeApplication(
    ID,
    { kind: "idle" },
    form({
      change: "metadata",
      expectedVersion: "3",
      school: "",
      guardianPhone: "+82 (10) 1234-5678",
    }),
  );
  assert.equal(result.kind, "success");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].method, "PATCH");
  assert.equal(
    new URL(writes[0].url).pathname,
    `/admin/operation/applications/${ID}`,
  );
  assert.deepEqual(await writes[0].json(), {
    expectedVersion: 3,
    school: null,
    guardianPhone: "+821012345678",
  });
  assert.equal(JSON.stringify(result).includes("private-canary"), false);
  assert.ok(invalidated.includes(`/operation/customers/${ID}`));
});
for (const [change, suffix, method, fields, want] of [
  [
    "link",
    "/link",
    "PATCH",
    { customerId: OTHER_ID },
    { expectedVersion: 3, customerId: OTHER_ID },
  ],
  [
    "close",
    "/close",
    "POST",
    { reason: " 일정 변경 " },
    { expectedVersion: 3, reason: "일정 변경" },
  ],
] as const)
  test(`${change}는 지정된 API와 버전만 전송하고 관련 고객을 갱신한다`, async (t) => {
    let write: Request | undefined;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      const req = input as Request;
      if (req.method === "GET") return Response.json(application);
      write = req.clone();
      return Response.json({ ...application, version: 4 });
    });
    const { changeApplication } = await import("./actions");
    const result = await changeApplication(
      ID,
      { kind: "idle" },
      form({ change, expectedVersion: "3", ...fields }),
    );
    assert.equal(result.kind, "success");
    assert.ok(write);
    assert.equal(write.method, method);
    assert.equal(
      new URL(write.url).pathname,
      `/admin/operation/applications/${ID}${suffix}`,
    );
    assert.deepEqual(await write.json(), want);
    for (const path of [
      "/operation/applications",
      `/operation/applications/${ID}`,
      "/operation/customers",
      `/operation/customers/${ID}`,
    ])
      assert.ok(invalidated.includes(path));
    if (change === "link")
      assert.ok(invalidated.includes(`/operation/customers/${OTHER_ID}`));
  });
test("모든 변경의 409는 최신 스냅샷을 보존하고 자동 재전송하지 않는다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const req = input as Request;
    return req.method === "GET"
      ? Response.json(application)
      : (writes++,
        Response.json(envelope({ ...application, version: 4 }), {
          status: 409,
        }));
  });
  const { changeApplication } = await import("./actions");
  for (const change of ["metadata", "link", "close"]) {
    invalidated.length = 0;
    const result = await changeApplication(
      ID,
      { kind: "idle" },
      form({
        change,
        expectedVersion: "3",
        ...(change === "metadata"
          ? { school: "학교" }
          : change === "link"
            ? { customerId: OTHER_ID }
            : { reason: "변경" }),
      }),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error")
      assert.equal(result.conflict?.current.version, 4);
    assert.ok(invalidated.includes(`/operation/applications/${ID}`));
    assert.ok(invalidated.includes(`/operation/customers/${ID}`));
    assert.equal(JSON.stringify(result).includes("private"), false);
  }
  assert.equal(writes, 3);
});
test("잘못된 변경·대상·버전·필드는 읽기와 쓰기 전 거절한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(application);
  });
  const { changeApplication } = await import("./actions");
  for (const fields of [
    { change: "confirm", expectedVersion: "3" },
    { change: "metadata", expectedVersion: "3" },
    { change: "close", expectedVersion: "3", reason: " " },
    { change: "link", expectedVersion: "3", customerId: "bad" },
    { change: "metadata", expectedVersion: "0", school: "학교" },
  ])
    assert.equal(
      (await changeApplication(ID, { kind: "idle" }, form(fields))).kind,
      "error",
    );
  assert.equal(
    (
      await changeApplication(
        "bad",
        { kind: "idle" },
        form({ change: "close", expectedVersion: "3", reason: "변경" }),
      )
    ).kind,
    "error",
  );
  assert.equal(calls, 0);
});
test("상태 오류는 고정 안내를 반환하고 409의 최신 화면을 갱신한다", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) =>
    (input as Request).method === "GET"
      ? Response.json(application)
      : Response.json(
          envelope(undefined, "STUDENT_APPLICATION_STATE_INVALID"),
          { status: 409 },
        ),
  );
  const { changeApplication } = await import("./actions");
  const result = await changeApplication(
    ID,
    { kind: "idle" },
    form({ change: "close", expectedVersion: "3", reason: "변경" }),
  );
  assert.equal(result.kind, "error");
  if (result.kind === "error") {
    assert.match(result.message, /접수/);
    assert.equal(result.conflict, undefined);
  }
  assert.ok(invalidated.includes(`/operation/applications/${ID}`));
});
test("다른 출처·비관리자 역할은 읽기와 쓰기를 차단한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(application);
  });
  const { changeApplication } = await import("./actions");
  const data = () =>
    form({ change: "close", expectedVersion: "3", reason: "변경" });
  origin = "https://evil.test";
  assert.equal(
    (await changeApplication(ID, { kind: "idle" }, data())).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(changeApplication(ID, { kind: "idle" }, data()), /403/);
  assert.equal(calls, 0);
});
test("변경 전 읽기의 다른 대상 응답과 404는 쓰지 않고 안전하게 실패한다", async (t) => {
  let writes = 0;
  let missing = false;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const req = input as Request;
    if (req.method !== "GET") writes++;
    return missing
      ? Response.json({ statusCode: 404, message: "private" }, { status: 404 })
      : Response.json({ ...application, id: OTHER_ID });
  });
  const { changeApplication } = await import("./actions");
  const data = () =>
    form({ change: "close", expectedVersion: "3", reason: "변경" });
  assert.equal(
    (await changeApplication(ID, { kind: "idle" }, data())).kind,
    "error",
  );
  missing = true;
  assert.equal(
    (await changeApplication(ID, { kind: "idle" }, data())).kind,
    "error",
  );
  assert.equal(writes, 0);
});

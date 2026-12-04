import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { z } from "zod";
import { ID, application } from "./test-fixtures";

// Next request-context effects are isolated; authorization and transport remain real.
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

const cookieJar = new Map<string, string>();
mock.module("next/headers", {
  namedExports: {
    cookies: async () => ({
      get: (name: string) =>
        cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined,
      set: ({ name, value }: { name: string; value: string }) =>
        cookieJar.set(name, value),
    }),
  },
});

// No live API or credentials: the real transport runs against a fetch seam.
Object.assign(process.env, { NODE_ENV: "test" });
process.env.ADMIN_API_BASE_URL = "http://127.0.0.1:3001";
process.env.ADMIN_PUBLIC_ORIGIN = "http://127.0.0.1:3000";
process.env.ADMIN_SESSION_SECRET = Buffer.alloc(32, 1).toString("base64url");
process.env.ADMIN_SESSION_MAX_AGE_SECONDS = "3600";
process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY = Buffer.alloc(32, 2).toString(
  "base64",
);
const session = {
  sub: ID,
  adminRole: "super" as const,
  displayName: null,
  accessToken: "test-access-token",
  refreshToken: "test-refresh-token",
};
const key = "00000000-0000-4000-8000-000000000099";

const errorPayload = (current: unknown) => ({
  statusCode: 409,
  code: "VERSION_CONFLICT",
  message: "private message",
  path: `/admin/operation/applications/${ID}`,
  timestamp: "2026-12-04T00:00:00.000Z",
  current,
});

test("실제 전송은 호출자가 소유한 요청 키를 반복 전송하고 임의 헤더·키 누락을 거절한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    requests.push(input as Request);
    return Response.json({ id: ID }, { status: 201 });
  });
  const { executeAdminJson } = await import("@/lib/api/transport");
  const request = {
    operationId: "OPC-03" as const,
    session,
    idempotencyKey: key,
    body: { type: "guest", name: "테스트", phone: "01000000000" },
  };
  for (let i = 0; i < 2; i++)
    await executeAdminJson({
      request,
      responseSchema: z.object({ id: z.uuid() }),
    });
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.headers.get("Idempotency-Key"), key);
    assert.equal(
      request.headers.get("Authorization"),
      `Bearer ${session.accessToken}`,
    );
    assert.equal(request.credentials, "omit");
  }
  for (const idempotencyKey of [
    undefined,
    "not-a-uuid",
    "bad\r\nX-Key: injected",
  ]) {
    await assert.rejects(
      executeAdminJson({
        request: { ...request, idempotencyKey },
        responseSchema: z.object({ id: z.uuid() }),
      }),
      { kind: "request" },
    );
  }
  assert.equal(requests.length, 2);
});

test("버전 누락·잘못된 버전·비대상 요청 키는 네트워크 호출 전에 거절한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({});
  });
  const { executeAdminJson } = await import("@/lib/api/transport");
  for (const expectedVersion of [undefined, null, 0, 1.5, "2", 2147483648]) {
    await assert.rejects(
      executeAdminJson({
        request: {
          operationId: "OPA-03",
          session,
          pathParameters: { id: ID },
          body: {
            ...(expectedVersion === undefined ? {} : { expectedVersion }),
            school: "학교",
          },
        },
        responseSchema: z.object({}),
      }),
      { kind: "request" },
    );
  }
  await assert.rejects(
    executeAdminJson({
      request: {
        operationId: "OPA-03",
        session,
        pathParameters: { id: ID },
        idempotencyKey: key,
        body: { expectedVersion: 1, school: "학교" },
      },
      responseSchema: z.object({}),
    }),
    { kind: "request" },
  );
  assert.equal(calls, 0);
});

test("권한 없는 운영 요청은 전송하지 않는다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({});
  });
  const { executeAdminJson } = await import("@/lib/api/transport");
  for (const adminRole of ["room", "reservation", "payment", "cs"] as const) {
    await assert.rejects(
      executeAdminJson({
        request: {
          operationId: "OPA-02",
          session: { ...session, adminRole },
          pathParameters: { id: ID },
        },
        responseSchema: z.object({}),
      }),
    );
  }
  assert.equal(calls, 0);
});

test("mutateWithData는 성공 응답을 한 번만 변환하고 legacy mutate는 기존 결과를 유지한다", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ id: ID, version: 2, privateKey: "must-not-leak" }),
  );
  const { createAdminMutationActionContext } = await import("@/lib/api/client");
  const context = createAdminMutationActionContext("OPA-03", session);
  const request = {
    pathParameters: { id: ID },
    body: { expectedVersion: 1, school: "학교" },
    revalidatePaths: [],
    successMessage: "저장했습니다.",
    responseSchema: z
      .object({ id: z.uuid(), version: z.number() })
      .transform((value) => ({ ...value, marker: "once" as const })),
  };
  let parses = 0;
  const schema = request.responseSchema.transform((value) => {
    parses++;
    return value;
  });
  const result = await context.mutateWithData({
    ...request,
    responseSchema: schema,
  });
  assert.deepEqual(result, {
    kind: "success",
    message: request.successMessage,
    data: { id: ID, version: 2, marker: "once" },
  });
  assert.equal(parses, 1);
  assert.deepEqual(await context.mutate(request), {
    kind: "success",
    message: request.successMessage,
  });
});

test("409 충돌은 최신 검증 데이터와 함께 전달하고 재전송하지 않는다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(errorPayload(application), { status: 409 });
  });
  const { createAdminMutationActionContext } = await import("@/lib/api/client");
  const result = await createAdminMutationActionContext(
    "OPA-03",
    session,
  ).mutate({
    pathParameters: { id: ID },
    body: { expectedVersion: 1, school: "수정입력" },
    responseSchema: z.object({}),
    revalidatePaths: [],
    successMessage: "저장",
  });
  assert.equal(result.kind, "error");
  if (result.kind === "error")
    assert.equal(result.conflict?.current.version, 3);
  assert.equal(JSON.stringify(result).includes("private-canary"), false);
  assert.equal(calls, 1);
});

async function prepareRefresh(adminRole = "super") {
  const { SignJWT } = await import("jose");
  const { sealAdminSession, commitAdminSession } =
    await import("@/lib/auth/session");
  const now = Math.floor(Date.now() / 1000);
  const refreshToken = await new SignJWT({ sub: ID })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(Buffer.alloc(32, 4));
  const accessToken = await new SignJWT({
    sub: ID,
    role: "student",
    adminRole,
    onboardingCompleted: true,
    sv: 1,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(Buffer.alloc(32, 4));
  cookieJar.clear();
  await commitAdminSession(
    await sealAdminSession({ ...session, refreshToken }),
  );
  return { accessToken, refreshToken };
}

for (const replayStatus of [201, 401]) {
  test(`401 인증 갱신 후 동일 요청 키·본문으로 한 번만 재전송한다: ${replayStatus}`, async (t) => {
    const pair = await prepareRefresh();
    const writes: Request[] = [];
    let refreshes = 0;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      const request = input as Request;
      if (new URL(request.url).pathname === "/auth/refresh") {
        refreshes++;
        assert.equal(request.headers.get("Idempotency-Key"), null);
        return Response.json(pair);
      }
      writes.push(request.clone());
      if (writes.length === 1 || replayStatus === 401)
        return Response.json(
          { ...errorPayload(null), statusCode: 401 },
          { status: 401 },
        );
      return Response.json({ id: ID, version: 1 }, { status: 201 });
    });
    const { createAdminMutationActionContext } =
      await import("@/lib/api/client");
    const result = await createAdminMutationActionContext(
      "OPC-03",
      session,
    ).mutateWithData({
      body: { type: "guest", name: "테스트", phone: "01000000000" },
      idempotencyKey: key,
      responseSchema: z.object({ id: z.uuid(), version: z.number().int() }),
      revalidatePaths: [],
      successMessage: "등록",
    });
    assert.equal(result.kind, replayStatus === 201 ? "success" : "error");
    assert.equal(writes.length, 2);
    assert.equal(refreshes, 1);
    assert.equal(writes[0].headers.get("Idempotency-Key"), key);
    assert.equal(writes[1].headers.get("Idempotency-Key"), key);
    assert.equal(
      writes[1].headers.get("Authorization"),
      `Bearer ${pair.accessToken}`,
    );
    assert.deepEqual(await writes[0].json(), await writes[1].json());
    if (result.kind === "success") assert.equal(result.data.version, 1);
  });
}

test("갱신 후 super 권한을 잃으면 수정 재전송을 차단한다", async (t) => {
  const pair = await prepareRefresh("room");
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    if (new URL((input as Request).url).pathname === "/auth/refresh")
      return Response.json(pair);
    writes++;
    return Response.json(
      { ...errorPayload(null), statusCode: 401 },
      { status: 401 },
    );
  });
  const { createAdminMutationActionContext } = await import("@/lib/api/client");
  await assert.rejects(
    createAdminMutationActionContext("OPC-03", session).mutate({
      body: { type: "guest", name: "테스트", phone: "01000000000" },
      idempotencyKey: key,
      responseSchema: z.object({}),
      revalidatePaths: [],
      successMessage: "등록",
    }),
    /403/,
  );
  assert.equal(writes, 1);
});

test("잘못된 재검증 경로는 저장 요청 전에 차단한다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async () => {
    writes++;
    return Response.json({ id: ID, version: 2 });
  });
  const { createAdminMutationActionContext } = await import("@/lib/api/client");
  const result = await createAdminMutationActionContext(
    "OPA-03",
    session,
  ).mutate({
    body: { expectedVersion: 1, school: "학교" },
    pathParameters: { id: ID },
    responseSchema: z.object({ id: z.uuid(), version: z.number() }),
    revalidatePaths: ["/rooms?status=published"],
    successMessage: "저장",
  });
  assert.equal(result.kind, "error");
  assert.equal(writes, 0);
});

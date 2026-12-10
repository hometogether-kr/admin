import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
const ID = "11111111-1111-4111-8111-111111111111";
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

const key = "22222222-2222-4222-8222-222222222222";
const draft = {
  registeredPhone: "010-0000-0000",
  monthlyRentKrw: "200000",
  depositKrw: "0",
  specialTerms: "테스트",
};
test("초안 생성은 같은 멱등키·정규화된 입력을 재전송한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    requests.push((input as Request).clone());
    return Response.json(
      { id: ID, status: "in_progress", version: 1 },
      { status: 201 },
    );
  });
  const { createHostContract } = await import("./actions");
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await createHostContract(key, { kind: "idle" }, form(draft))).kind,
      "success",
    );
  for (const request of requests) {
    assert.equal(request.headers.get("Idempotency-Key"), key);
    assert.equal((await request.json()).registeredPhone, "01000000000");
  }
});
test("조건 변경과 변경 없는 저장 모두 성공하고 버전과 멱등키를 전달한다", async (t) => {
  let body: Record<string, unknown> = {};
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const request = input as Request;
    body = (await request.json()) as Record<string, unknown>;
    assert.equal(request.headers.get("Idempotency-Key"), key);
    return Response.json({ id: ID, status: "in_progress", version: 1 });
  });
  const { updateHostContract } = await import("./actions");
  const result = await updateHostContract(
    { kind: "idle" },
    form({
      ...draft,
      id: ID,
      expectedVersion: "1",
      requestKey: key,
      templateVersionId: ID,
    }),
  );
  assert.equal(result.kind, "success");
  assert.equal(body.expectedVersion, 1);
  assert.equal(body.monthlyRentKrw, 200000);
});
test("다른 역할·외부 origin·잘못된 입력은 네트워크 전에 차단한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new Error("must not call");
  });
  const { createHostContract } = await import("./actions");
  assert.equal(
    (
      await createHostContract(
        key,
        { kind: "idle" },
        form({ ...draft, monthlyRentKrw: "" }),
      )
    ).kind,
    "error",
  );
  origin = "https://attacker.example";
  assert.equal(
    (await createHostContract(key, { kind: "idle" }, form(draft))).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(
    createHostContract(key, { kind: "idle" }, form(draft)),
    /403/,
  );
  assert.equal(calls, 0);
});
test("PDF route는 익명·다른 관리자 역할 차단, PDF와 오류 모두 no-store", async (t) => {
  const { GET } =
    await import("../../app/(dashboard)/host-contracts/[id]/pdf/route");
  const context = { params: Promise.resolve({ id: ID }) };
  const request = new Request(`http://127.0.0.1:3000/host-contracts/${ID}/pdf`);
  jar.clear();
  assert.equal((await GET(request, context)).status, 401);
  await session("cs");
  assert.equal((await GET(request, context)).status, 403);
  await session();
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    assert.equal(
      (input as Request).headers.get("Authorization"),
      "Bearer test-access",
    );
    return new Response("%PDF-1.7\nfixture", {
      headers: { "Content-Type": "application/pdf" },
    });
  });
  const response = await GET(request, context);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.match(response.headers.get("Content-Disposition")!, /attachment/);
  assert.equal(await response.text(), "%PDF-1.7\nfixture");
});

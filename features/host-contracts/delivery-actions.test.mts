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

test("알림톡 등록은 202를 발송 완료로 오인하지 않고 버전·동일 멱등키를 전달한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    requests.push((input as Request).clone());
    return Response.json(
      { jobId: ID, invitationId: ID, expiresAt: "2026-12-14T00:00:00.000Z" },
      { status: 202 },
    );
  });
  const { queueHostContractNotice } = await import("./actions");
  for (let i = 0; i < 2; i++) {
    const result = await queueHostContractNotice(
      { kind: "idle" },
      form({ id: ID, expectedVersion: "2", requestKey: key }),
    );
    assert.equal(result.kind, "success");
    if (result.kind === "success") assert.match(result.message, /발송 대기/);
  }
  for (const r of requests) {
    assert.equal(r.headers.get("Idempotency-Key"), key);
    assert.equal((await r.json()).expectedVersion, 2);
    assert.match(r.url, /notification-invitations$/);
  }
});
test("알림톡 작업은 다른 역할·잘못된 버전·외부 출처에서 거부한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    throw new Error("must not call");
  });
  const { queueHostContractNotice } = await import("./actions");
  assert.equal(
    (
      await queueHostContractNotice(
        { kind: "idle" },
        form({ id: ID, expectedVersion: "0", requestKey: key }),
      )
    ).kind,
    "error",
  );
  origin = "https://attacker.example";
  assert.equal(
    (
      await queueHostContractNotice(
        { kind: "idle" },
        form({ id: ID, expectedVersion: "1", requestKey: key }),
      )
    ).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(
    queueHostContractNotice(
      { kind: "idle" },
      form({ id: ID, expectedVersion: "1", requestKey: key }),
    ),
    /403/,
  );
  assert.equal(calls, 0);
});

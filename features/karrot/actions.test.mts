import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
const ID = "11111111-1111-4111-8111-111111111111";
const jar = new Map<string, string>();
const invalidated: string[] = [];
const origin = "http://127.0.0.1:3000";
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
async function session() {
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
      adminRole: "cs",
      displayName: null,
      accessToken: "test-access",
      refreshToken,
    }),
  );
}
beforeEach(async () => {
  jar.clear();
  invalidated.length = 0;
  await session();
});

const list = "/host-consultations/karrot";
const endpoint = `/admin/karrot-consultations/${ID}`;

test("CS 상담 완료는 해당 건의 완료 API만 한 번 호출하고 목록과 상세를 갱신한다", async (t) => {
  const { complete } = await import("./actions");
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    requests.push(request.clone());
    return Response.json({ completed: true });
  });
  const result = await complete(ID);
  assert.equal(result.kind, "success");
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.method, "PATCH");
  assert.equal(new URL(request.url).pathname, endpoint + "/complete");
  assert.equal(await request.text(), "");
  assert.deepEqual(invalidated, [list, list + "/" + ID]);
});

test("잘못된 상담 ID는 차단하고 완료 미확인 응답을 성공으로 표시하지 않는다", async (t) => {
  const { complete } = await import("./actions");
  const calls = t.mock.method(globalThis, "fetch", async () => Response.json({ completed: false }));
  assert.equal((await complete("../invalid")).kind, "error");
  assert.equal(calls.mock.callCount(), 0);
  assert.equal((await complete(ID)).kind, "error");
  assert.equal(calls.mock.callCount(), 1);
  assert.deepEqual(invalidated, []);
});

test("메모 저장은 상담 완료나 알림톡 발송을 요청하지 않는다", async (t) => {
  const { saveMemo } = await import("./actions");
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    requests.push(request.clone());
    return Response.json({ version: 2 });
  });
  const data = new FormData();
  data.set("memo", "내부 기록");
  const result = await saveMemo(ID, 1, { kind: "idle" }, data);
  assert.equal(result.kind, "success");
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(new URL(request.url).pathname, endpoint + "/memo");
  assert.deepEqual(await request.json(), { memo: "내부 기록", version: 1 });
  assert.deepEqual(invalidated, [list + "/" + ID]);
});

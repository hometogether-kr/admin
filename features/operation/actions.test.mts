import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
import { ID, OTHER_ID, customer, room } from "../operation-api/test-fixtures";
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
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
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
test("고객 등록은 같은 키·본문으로 재시도하고 중복 후보를 보존한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    requests.push((input as Request).clone());
    return Response.json(
      {
        customer,
        duplicateCandidates: [
          {
            id: OTHER_ID,
            name: "동명이인",
            status: "inquiry",
            crmCustomerId: null,
          },
        ],
      },
      { status: 201 },
    );
  });
  const { registerCustomer } = await import("./actions");
  const fields = {
    type: "guest",
    name: " 학생 ",
    phone: "01000000000",
    gender: "",
    address: "",
  };
  const first = await registerCustomer(ID, { kind: "idle" }, form(fields));
  await registerCustomer(ID, { kind: "idle" }, form(fields));
  assert.equal(first.kind, "success");
  if (first.kind === "success")
    assert.equal(first.data.duplicateCandidates.length, 1);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].headers.get("Idempotency-Key"), ID);
  assert.deepEqual(await requests[0].json(), await requests[1].json());
  assert.equal(JSON.stringify(first).includes("private-canary"), false);
  assert.ok(invalidated.includes("/operation/customers"));
});
test("게스트 주소·커플·잘못된 등록 키는 쓰기 전에 거절한다", async (t) => {
  let writes = 0;
  t.mock.method(globalThis, "fetch", async () => {
    writes++;
    return Response.json({});
  });
  const { registerCustomer } = await import("./actions");
  const base = {
    type: "guest",
    name: "학생",
    phone: "01000000000",
    gender: "",
    address: "",
  };
  for (const fields of [
    { ...base, address: "주소" },
    { ...base, gender: "couple" },
    { ...base, name: "" },
  ])
    assert.equal(
      (await registerCustomer(ID, { kind: "idle" }, form(fields))).kind,
      "error",
    );
  assert.equal(
    (await registerCustomer("bad", { kind: "idle" }, form(base))).kind,
    "error",
  );
  assert.equal(writes, 0);
});
test("방 등록은 호스트·null·0·자동 보증금을 구별해 전송한다", async (t) => {
  let body: unknown;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const req = input as Request;
    assert.equal(req.headers.get("Idempotency-Key"), ID);
    body = await req.json();
    return Response.json(room, { status: 201 });
  });
  const { registerRoom } = await import("./actions");
  const result = await registerRoom(
    OTHER_ID,
    ID,
    { kind: "idle" },
    form({
      name: "101호",
      monthlyRentKrw: "0",
      managementFeeKrw: "",
      exitFeeKrw: "",
      depositKrw: "",
      depositAuto: "true",
      hostAddress: "",
    }),
  );
  assert.equal(result.kind, "success");
  assert.deepEqual(body, {
    hostId: OTHER_ID,
    name: "101호",
    monthlyRentKrw: 0,
    managementFeeKrw: null,
    exitFeeKrw: null,
    depositKrw: null,
    depositAuto: true,
    hostAddress: null,
  });
  assert.ok(invalidated.includes(`/operation/customers/${OTHER_ID}`));
});
for (const action of ["review", "unlink"])
  test(`${action}는 매물 ID를 제거하고 버전을 숫자로 전송한다`, async (t) => {
    let body: unknown;
    t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
      body = await (input as Request).json();
      return Response.json({ ...room, version: 4 });
    });
    const { changeRoomLink } = await import("./actions");
    const result = await changeRoomLink(
      ID,
      { kind: "idle" },
      form({ action, expectedVersion: "3", siteRoomId: OTHER_ID }),
    );
    assert.equal(result.kind, "success");
    assert.deepEqual(body, { action, expectedVersion: 3 });
  });
test("연결 409는 재전송 없이 최신 상세·일정을 갱신한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(
      {
        statusCode: 409,
        code: "VERSION_CONFLICT",
        message: "private",
        path: `/admin/operation/rooms/${ID}/link`,
        timestamp: "2026-12-04T00:00:00.000Z",
        current: { ...room, version: 4 },
      },
      { status: 409 },
    );
  });
  const { changeRoomLink } = await import("./actions");
  const result = await changeRoomLink(
    ID,
    { kind: "idle" },
    form({ action: "confirm", expectedVersion: "3", siteRoomId: OTHER_ID }),
  );
  assert.equal(result.kind, "error");
  if (result.kind === "error")
    assert.equal(result.conflict?.current.version, 4);
  assert.equal(calls, 1);
  assert.deepEqual(invalidated, ["/operation/rooms", `/operation/rooms/${ID}`]);
  assert.equal(JSON.stringify(result).includes("private"), false);
});
test("다른 출처와 권한 없는 역할은 쓰기를 차단한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({});
  });
  const { registerCustomer } = await import("./actions");
  const data = () =>
    form({
      type: "guest",
      name: "학생",
      phone: "01000000000",
      gender: "",
      address: "",
    });
  origin = "https://evil.example";
  assert.equal(
    (await registerCustomer(ID, { kind: "idle" }, data())).kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(registerCustomer(ID, { kind: "idle" }, data()), /403/);
  assert.equal(calls, 0);
});

import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
import {
  ID,
  OTHER_ID,
  application,
  contract,
} from "../operation-api/test-fixtures";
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
const dates = { startDate: "2027-01-01", plannedEndDate: "2027-03-31" };
const fd = (patch: Record<string, string | undefined> = {}) =>
  form({ ...dates, ...patch });
const terms = {
  monthlyRentKrw: 500000,
  signedOn: "2026-12-20",
  houseStructure: "villa",
};
const confirmFd = (patch: Record<string, string | undefined> = {}) =>
  fd({
    expectedVersion: "3",
    periodMode: "months",
    durationMonths: "3",
    monthlyRentKrwMode: "custom",
    monthlyRentKrw: "500000",
    signedOn: terms.signedOn,
    houseStructure: terms.houseStructure,
    ...patch,
  });
const envelope = (code: string, current?: unknown) => ({
  statusCode: 409,
  code,
  message: "private-message",
  path: `/admin/operation/applications/${ID}/confirm`,
  timestamp: "2026-12-05T00:00:00.000Z",
  current,
});
test("직접 등록은 같은 요청 키와 본문을 유지하며 기본값 생략·null·0을 전송한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    requests.push((input as Request).clone());
    return Response.json(contract, { status: 201 });
  });
  const { registerContract } = await import("./actions");
  const data = () =>
    fd({
      managementFeeKrwMode: "none",
      exitFeeKrwMode: "custom",
      exitFeeKrw: "0",
      depositKrwMode: "custom",
      depositKrw: "1000000",
      previousContractId: OTHER_ID,
    });
  const first = await registerContract(
    ID,
    OTHER_ID,
    ID,
    { kind: "idle" },
    data(),
  );
  await registerContract(ID, OTHER_ID, ID, { kind: "idle" }, data());
  assert.equal(first.kind, "success");
  assert.equal(requests.length, 2);
  assert.equal(requests[0].method, "POST");
  assert.equal(new URL(requests[0].url).pathname, "/admin/operation/contracts");
  assert.equal(requests[0].headers.get("Idempotency-Key"), ID);
  assert.deepEqual(await requests[0].json(), {
    operatingRoomId: OTHER_ID,
    guestId: ID,
    ...dates,
    managementFeeKrw: null,
    exitFeeKrw: 0,
    depositKrw: 1000000,
  });
  assert.deepEqual(await requests[1].json(), {
    operatingRoomId: OTHER_ID,
    guestId: ID,
    ...dates,
    managementFeeKrw: null,
    exitFeeKrw: 0,
    depositKrw: 1000000,
  });
  assert.equal(JSON.stringify(first).includes("private-canary"), false);
  assert.ok(invalidated.includes("/operation"));
  assert.ok(invalidated.includes("/reservations/[id]"));
});
test("신청 확정은 고객 ID·요청 키 없이 신청 버전과 최초 입력만 전송한다", async (t) => {
  let req: Request | undefined;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    req = (input as Request).clone();
    return Response.json({
      ...application,
      processingStatus: "contracted",
      version: 4,
      contract: {
        id: OTHER_ID,
        state: "confirmed",
        lifecycle: "upcoming",
        operatingRoom: { id: OTHER_ID, name: "방" },
        ...dates,
      },
    });
  });
  const { confirmApplication } = await import("./actions");
  const result = await confirmApplication(
    ID,
    OTHER_ID,
    { kind: "idle" },
    confirmFd({ guestId: OTHER_ID, previousContractId: ID }),
  );
  assert.equal(result.kind, "success");
  assert.ok(req);
  assert.equal(
    new URL(req.url).pathname,
    `/admin/operation/applications/${ID}/confirm`,
  );
  assert.equal(req.headers.get("Idempotency-Key"), null);
  assert.deepEqual(await req.json(), {
    operatingRoomId: OTHER_ID,
    ...dates,
    ...terms,
    durationMonths: 3,
    expectedVersion: 3,
  });
  assert.ok(invalidated.includes(`/operation/applications/${ID}/confirm`));
  assert.ok(invalidated.includes("/operation"));
});
test("개월 수 등록은 계산한 종료일과 개월 수를 함께 전송한다", async (t) => {
  let req: Request | undefined;
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    req = (input as Request).clone();
    return Response.json(contract, { status: 201 });
  });
  const { registerContract } = await import("./actions");
  const result = await registerContract(
    ID,
    OTHER_ID,
    ID,
    { kind: "idle" },
    form({
      periodMode: "months",
      startDate: "2027-01-31",
      durationMonths: "1",
    }),
  );
  assert.equal(result.kind, "success");
  assert.deepEqual(await req!.json(), {
    operatingRoomId: OTHER_ID,
    guestId: ID,
    startDate: "2027-01-31",
    plannedEndDate: "2027-02-28",
    durationMonths: 1,
  });
});
test("신청 확정의 필수 조건 누락과 지난 종료일은 구체적으로 안내하고 전송하지 않는다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(application);
  });
  const { confirmApplication } = await import("./actions");
  for (const [patch, match] of [
    [{ durationMonths: "" }, /개월/],
    [{ monthlyRentKrw: "0" }, /월세/],
    [{ monthlyRentKrwMode: "default" }, /월세/],
    [{ signedOn: "" }, /체결일/],
    [{ houseStructure: "" }, /건물 구조/],
    [{ startDate: "2026-01-01" }, /종료일이 지난/],
  ] as const) {
    const result = await confirmApplication(
      ID,
      OTHER_ID,
      { kind: "idle" },
      confirmFd(patch),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error") assert.match(result.message, match);
  }
  assert.equal(calls, 0);
});
test("신청 확정의 409는 최신 상세를 보존하고 재전송 없이 관련 화면을 갱신한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(
      envelope("VERSION_CONFLICT", { ...application, version: 4 }),
      { status: 409 },
    );
  });
  const { confirmApplication } = await import("./actions");
  const result = await confirmApplication(
    ID,
    OTHER_ID,
    { kind: "idle" },
    confirmFd(),
  );
  assert.equal(result.kind, "error");
  if (result.kind === "error")
    assert.equal(result.conflict?.current.version, 4);
  assert.equal(calls, 1);
  assert.ok(invalidated.includes("/operation"));
  assert.equal(JSON.stringify(result).includes("private"), false);
});
for (const [code, match] of [
  ["ACCEPTED_PERIOD_OVERLAP", /겹/],
  ["ROOM_SCHEDULE_UNVERIFIED", /보류|확인/],
  ["LEGACY_CONTRACT_PERIOD_UNVERIFIED", /기존 계약/],
  ["STUDENT_APPLICATION_NOT_LINKED", /연결/],
  ["STUDENT_APPLICATION_CONFIRMATION_MISMATCH", /기존 계약/],
  ["STUDENT_APPLICATION_CONFIRMATION_UNVERIFIED", /기존 계약/],
  ["STUDENT_APPLICATION_STATE_INVALID", /접수/],
] as const)
  test(`${code}는 안전한 구체 안내를 반환한다`, async (t) => {
    t.mock.method(globalThis, "fetch", async () =>
      Response.json(envelope(code), { status: 409 }),
    );
    const { confirmApplication } = await import("./actions");
    const result = await confirmApplication(
      ID,
      OTHER_ID,
      { kind: "idle" },
      confirmFd(),
    );
    assert.equal(result.kind, "error");
    if (result.kind === "error") assert.match(result.message, match);
    assert.equal(JSON.stringify(result).includes("private"), false);
  });
test("등록 키 재사용은 결과 확인을 안내하고 임의 코드도 문자열 오류로 처리한다", async (t) => {
  let code = "IDEMPOTENCY_KEY_REUSED";
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(envelope(code), { status: 409 }),
  );
  const { registerContract } = await import("./actions");
  let result = await registerContract(ID, OTHER_ID, ID, { kind: "idle" }, fd());
  assert.equal(result.kind, "error");
  if (result.kind === "error") assert.match(result.message, /기존|결과/);
  code = "__proto__";
  result = await registerContract(ID, OTHER_ID, ID, { kind: "idle" }, fd());
  assert.equal(result.kind, "error");
  if (result.kind === "error") assert.equal(typeof result.message, "string");
});
test("잘못된 날짜·금액·키·버전은 API 전송 전에 차단한다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(contract, { status: 201 });
  });
  const { registerContract, confirmApplication } = await import("./actions");
  for (const patch of [
    { startDate: "2027-02-30" },
    { plannedEndDate: "2026-12-31" },
    { exitFeeKrwMode: "custom", exitFeeKrw: "-1" },
    { depositKrwMode: "custom", depositKrw: "" },
  ])
    assert.equal(
      (await registerContract(ID, OTHER_ID, ID, { kind: "idle" }, fd(patch)))
        .kind,
      "error",
    );
  assert.equal(
    (await registerContract(ID, OTHER_ID, "bad", { kind: "idle" }, fd())).kind,
    "error",
  );
  assert.equal(
    (
      await confirmApplication(
        ID,
        OTHER_ID,
        { kind: "idle" },
        confirmFd({ expectedVersion: "0" }),
      )
    ).kind,
    "error",
  );
  assert.equal(calls, 0);
});
test("다른 신청 응답은 확정 성공으로 노출하지 않는다", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ...application, id: OTHER_ID }),
  );
  const { confirmApplication } = await import("./actions");
  assert.equal(
    (await confirmApplication(ID, OTHER_ID, { kind: "idle" }, confirmFd()))
      .kind,
    "error",
  );
});
test("다른 출처와 권한 없는 역할은 계약과 확정 전송을 모두 막는다", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json(contract, { status: 201 });
  });
  const { registerContract, confirmApplication } = await import("./actions");
  origin = "https://evil.test";
  assert.equal(
    (await registerContract(ID, OTHER_ID, ID, { kind: "idle" }, fd())).kind,
    "error",
  );
  assert.equal(
    (await confirmApplication(ID, OTHER_ID, { kind: "idle" }, confirmFd()))
      .kind,
    "error",
  );
  origin = "http://127.0.0.1:3000";
  await session("cs");
  await assert.rejects(
    registerContract(ID, OTHER_ID, ID, { kind: "idle" }, fd()),
    /403/,
  );
  await assert.rejects(
    confirmApplication(ID, OTHER_ID, { kind: "idle" }, confirmFd()),
    /403/,
  );
  assert.equal(calls, 0);
});

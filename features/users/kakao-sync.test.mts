import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { SignJWT } from "jose";
import { userIdSchema } from "./contracts";
import { parseMemberSearch } from "./kakao-sync-contracts";

const id = userIdSchema.parse("11111111-1111-4111-8111-111111111111");
const evidenceId = "22222222-2222-4222-8222-222222222222";
const timestamp = "2026-12-28T12:00:00.000Z";
const origin = "http://127.0.0.1:3000";
const jar = new Map<string, string>();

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
mock.module("next/cache", { namedExports: { revalidatePath: () => {} } });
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

beforeEach(async () => {
  jar.clear();
  const { sealAdminSession, commitAdminSession } =
    await import("@/lib/auth/session");
  const refreshToken = await new SignJWT({ sub: id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(Buffer.alloc(32, 4));
  await commitAdminSession(
    await sealAdminSession({
      sub: id,
      adminRole: "super",
      displayName: null,
      accessToken: "test-access",
      refreshToken,
    }),
  );
});

const member = {
  id,
  name: "회원",
  email: null,
  phone: "+821012345678",
  joinedAt: timestamp,
};
const legacy = {
  id,
  name: "회원",
  email: null,
  role: "student",
  adminRole: null,
  createdAt: timestamp,
};
const detail = {
  ...member,
  connectedAt: timestamp,
  checkedAt: timestamp,
  policyVersion: "1.0.0",
  grantedScopes: ["name"],
  ageCheckedAt: timestamp,
  birthYear: 2000,
  gender: null,
  nameCheck: "MATCHED",
  emailCheck: "MISSING",
  phoneCheck: "DIFFERENT",
  emailValid: null,
  emailVerified: null,
  consents: [],
  evidence: [],
  operatingCustomerLinks: [],
};
const errorResponse = (statusCode: number, path: string, code?: string) =>
  Response.json(
    {
      statusCode,
      path,
      timestamp,
      message: "내부 메시지",
      ...(code ? { code } : {}),
    },
    { status: statusCode },
  );
const form = (fields: Record<string, string>) => {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) result.set(key, value);
  return result;
};

test("회원 목록은 v2 검색 키와 페이지를 전달하고 비활성 404만 기존 목록으로 넘긴다", async (t) => {
  let status = 200;
  const requests: URL[] = [];
  t.mock.method(globalThis, "fetch", async (input: Request) => {
    const url = new URL(input.url);
    requests.push(url);
    return status === 200
      ? Response.json({
          items: [{ ...member, connectionStatus: "CONNECTED" }],
          total: 21,
          page: 2,
          limit: 20,
        })
      : errorResponse(status, url.pathname);
  });
  const { getMemberPage } = await import("./kakao-sync-queries");
  const query = parseMemberSearch({ keyword: "  +8210 ", page: "2" });
  assert.equal(
    (await getMemberPage(query))?.items[0].connectionStatus,
    "CONNECTED",
  );
  assert.equal(requests[0].pathname, "/admin/v2/users");
  assert.equal(requests[0].searchParams.get("keyword"), "+8210");
  assert.equal(requests[0].searchParams.get("page"), "2");
  status = 404;
  assert.equal(await getMemberPage(query), null);
  status = 403;
  await assert.rejects(getMemberPage(query), { status: 403 });
});

test("활성 환경에서 열람 사유를 제출한 뒤에만 v2 상세를 호출하고 기존 학생 인증 역할을 유지한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    requests.push(request);
    const path = new URL(request.url).pathname;
    if (path === `/admin/users/${id}`)
      return errorResponse(409, path, "MEMBER_MANAGEMENT_VERSION_REQUIRED");
    if (path === `/admin/v2/users/${id}`) return Response.json(detail);
    assert.equal(path, "/admin/users");
    return Response.json([legacy]);
  });
  const { getMemberScreen } = await import("./kakao-sync-queries");
  assert.equal((await getMemberScreen(id)).kind, "audit-required");
  assert.equal(requests.length, 1);
  const result = await getMemberScreen(id, "PRIVACY_REQUEST");
  assert.equal(result.kind, "kakao-sync");
  if (result.kind === "kakao-sync") assert.equal(result.role, "student");
  assert.equal(requests[2].headers.get("x-audit-reason"), "PRIVACY_REQUEST");
  assert.equal(requests[2].headers.get("authorization"), "Bearer test-access");
  assert.equal(requests[3].headers.get("x-audit-reason"), null);
});

test("v2 열람 전송은 누락된 사유와 개행값을 네트워크 요청 전에 거절한다", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json(detail),
  );
  const { executeAdminJson } = await import("@/lib/api/transport");
  const { memberDetailSchema } = await import("./kakao-sync-contracts");
  const request = {
    operationId: "USR-11" as const,
    pathParameters: { id },
    session: { adminRole: "super" as const, accessToken: "test-access" },
  };
  await assert.rejects(
    executeAdminJson({ request, responseSchema: memberDetailSchema }),
    { kind: "request" },
  );
  await assert.rejects(
    executeAdminJson({
      request: { ...request, auditReason: "invalid\r\n" as never },
      responseSchema: memberDetailSchema,
    }),
    { kind: "request" },
  );
  assert.equal(fetchMock.mock.callCount(), 0);
});

test("정정과 개인정보·운영 고객 작업은 올바른 경로와 증빙만 전달한다", async (t) => {
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (request: Request) => {
    requests.push(request.clone());
    return new Response(null, { status: 204 });
  });
  const {
    correctMemberAction,
    deleteMemberGenderAction,
    approveMemberLinkAction,
    unlinkMemberCustomerAction,
  } = await import("./kakao-sync-actions");
  const idle = { kind: "idle" } as const;
  assert.equal(
    (
      await correctMemberAction(
        idle,
        form({
          userId: id,
          name: "",
          email: "",
          phone: " +82 10-1234-5678 ",
          reason: "IDENTITY_REVIEW",
          verificationId: evidenceId,
        }),
      )
    ).kind,
    "success",
  );
  assert.equal(
    (
      await deleteMemberGenderAction(
        idle,
        form({ userId: id, requestId: evidenceId }),
      )
    ).kind,
    "success",
  );
  assert.equal(
    (
      await approveMemberLinkAction(
        idle,
        form({
          linkRequestId: id,
          customerId: evidenceId,
          verificationId: evidenceId,
          consentRecordId: evidenceId,
          verificationMethod: "EXISTING_CONTACT_AND_CONTRACT",
        }),
      )
    ).kind,
    "success",
  );
  assert.equal(
    (
      await unlinkMemberCustomerAction(
        idle,
        form({
          linkId: evidenceId,
          userId: id,
          reason: "INCORRECT_MATCH",
        }),
      )
    ).kind,
    "success",
  );
  assert.deepEqual(
    requests.map((request) => [request.method, new URL(request.url).pathname]),
    [
      ["PATCH", `/admin/v2/users/${id}`],
      ["POST", `/admin/v2/users/${id}/privacy-actions`],
      ["POST", `/admin/operating-customer-link-requests/${id}/approvals`],
      ["DELETE", `/admin/operating-customer-links/${evidenceId}`],
    ],
  );
  assert.deepEqual(await requests[0].json(), {
    reason: "IDENTITY_REVIEW",
    verificationId: evidenceId,
    phone: "+82 10-1234-5678",
  });
  assert.deepEqual(await requests[1].json(), {
    action: "DELETE_GENDER",
    reason: "MEMBER_REQUEST",
    requestId: evidenceId,
  });
  assert.deepEqual(await requests[2].json(), {
    customerId: evidenceId,
    verificationId: evidenceId,
    consentRecordId: evidenceId,
    verificationMethod: "EXISTING_CONTACT_AND_CONTRACT",
  });
  assert.deepEqual(await requests[3].json(), { reason: "INCORRECT_MATCH" });
});

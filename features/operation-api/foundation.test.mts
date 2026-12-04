import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_OPERATIONS } from "@/lib/api/operations";
import { adminApiFailureResult, adminApiStatusError } from "@/lib/api/errors";
import {
  buildAdminOperationPath,
  buildAdminSearchParams,
} from "@/lib/api/request-path";
import { ID, application } from "./test-fixtures";

test("운영 API 23개는 기존 API와 분리된 super 전용 계약으로 등록된다", () => {
  const operations = ADMIN_OPERATIONS.filter((item) =>
    item.path.startsWith("/admin/operation/"),
  );
  assert.equal(operations.length, 23);
  assert.equal(
    new Set(ADMIN_OPERATIONS.map((item) => item.id)).size,
    ADMIN_OPERATIONS.length,
  );
  for (const operation of operations)
    assert.deepEqual(operation.roles, ["super"]);
});

test("VERSION_CONFLICT 최신 신청 상세는 원본 오류 대신 검증된 폼 데이터로 전달한다", async () => {
  const error = await adminApiStatusError(
    Response.json(
      {
        statusCode: 409,
        message: "private upstream message",
        code: "VERSION_CONFLICT",
        path: `/admin/operation/applications/${ID}`,
        timestamp: "2026-12-04T00:00:00.000Z",
        current: application,
      },
      { status: 409 },
    ),
    "OPA-03",
    ID,
  );
  assert.equal(error.code, "VERSION_CONFLICT");
  const result = adminApiFailureResult(error);
  assert.equal(result.conflict?.target, "application");
  assert.equal(result.conflict?.current.version, 3);
  assert.equal(JSON.stringify(result).includes("private-canary"), false);
});

test("운영 경로는 UUID와 쿼리 키를 제한한다", () => {
  const operation = ADMIN_OPERATIONS.find((item) => item.id === "OPA-02");
  assert.ok(operation);
  assert.equal(
    buildAdminOperationPath(operation, { id: ID }),
    `/admin/operation/applications/${ID}`,
  );
  assert.throws(() =>
    buildAdminOperationPath(operation, { id: "../customers" }),
  );
  assert.throws(() => buildAdminSearchParams(operation, { customerId: ID }));
});

import { parseOperationConflict } from "@/lib/api/operation-schemas";
import { room, contract, OTHER_ID } from "./test-fixtures";

for (const [operationId, current, target] of [
  ["OPR-05", room, "room"],
  ["OCT-03", contract, "contract"],
  ["OCT-07", contract, "contract"],
  ["OPA-04", application, "application"],
  ["OPA-05", application, "application"],
  ["OPA-06", application, "application"],
] as const) {
  test(`${operationId} current는 대상별 공개 스키마만 전달한다`, () => {
    const result = parseOperationConflict(operationId, current, ID);
    assert.equal(result?.target, target);
    assert.equal(result?.current.version, 3);
    assert.equal(JSON.stringify(result).includes("private-canary"), false);
    assert.equal(JSON.stringify(result).includes("adminMetadataFields"), false);
  });
}

for (const current of [
  undefined,
  null,
  { id: ID, version: 3 },
  { ...application, id: OTHER_ID },
  { ...application, version: "3" },
  { ...application, version: 0 },
  {
    ...application,
    customer: { ...application.customer, address: "guest-private-address" },
  },
]) {
  test("잘못된 current·다른 신청·게스트 비공개 주소는 폼으로 전달하지 않는다", () => {
    assert.equal(parseOperationConflict("OPA-03", current, ID), undefined);
  });
}

for (const operationId of [
  "OPA-01",
  "OPA-02",
  "OPC-03",
  "OCT-02",
  "ROM-13",
  "RIN-03",
]) {
  test(`${operationId}는 임의 current를 공개하지 않는다`, () => {
    assert.equal(
      parseOperationConflict(operationId, application, ID),
      undefined,
    );
  });
}

for (const [status, code, envelopeStatus] of [
  [400, "VERSION_CONFLICT", 400],
  [409, "ACCEPTED_PERIOD_OVERLAP", 409],
  [401, "VERSION_CONFLICT", 401],
  [409, "VERSION_CONFLICT", 400],
] as const) {
  test(`${status}/${code}/${envelopeStatus}는 검증된 버전 충돌만 노출한다`, async () => {
    const error = await adminApiStatusError(
      Response.json(
        {
          statusCode: envelopeStatus,
          message: "private upstream message",
          code,
          path: `/admin/operation/applications/${ID}`,
          timestamp: "2026-12-04T00:00:00.000Z",
          current: application,
        },
        { status },
      ),
      "OPA-03",
      ID,
    );
    const result = adminApiFailureResult(error);
    assert.equal(result.conflict, undefined);
    assert.equal(JSON.stringify(result).includes("private"), false);
  });
}

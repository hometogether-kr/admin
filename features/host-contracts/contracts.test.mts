import assert from "node:assert/strict";
import test from "node:test";
import {
  createInputSchema,
  conditionsInputSchema,
  stageLabel,
  parseListQuery,
} from "./models";
import {
  ADMIN_OPERATIONS,
  IDEMPOTENT_OPERATION_IDS,
} from "@/lib/api/operations";
import { roleCanAccessMenu } from "@/lib/auth/roles";
import { normalizeReturnTo } from "@/lib/auth/return-to";
const id = "11111111-1111-4111-8111-111111111111";
test("금액 빈칸/소수/음수/상한 초과를 거부하고 원 단위 정수만 받는다", () => {
  for (const amount of ["", "-1", "0.5", "2147483648", "1e3", "  "])
    assert.equal(
      createInputSchema.safeParse({
        registeredPhone: "010-0000-1234",
        monthlyRentKrw: amount,
        depositKrw: "0",
        specialTerms: "",
      }).success,
      false,
    );
  assert.deepEqual(
    createInputSchema.parse({
      registeredPhone: "010-0000-1234",
      monthlyRentKrw: "200000",
      depositKrw: "0",
      specialTerms: " 특약 ",
    }),
    {
      registeredPhone: "01000001234",
      monthlyRentKrw: 200000,
      depositKrw: 0,
      specialTerms: "특약",
    },
  );
  assert.equal(
    conditionsInputSchema.safeParse({
      monthlyRentKrw: "1",
      depositKrw: "0",
      specialTerms: "",
      templateVersionId: "latest",
    }).success,
    false,
  );
});
test("계약 상태와 PDF 상태를 구분한다", () => {
  assert.equal(
    stageLabel({
      status: "closed",
      inputVersion: 1,
      currentDocumentVersion: 1,
      pdfStatus: "not_requested",
    }),
    "진행 종료",
  );
  assert.equal(
    stageLabel({
      status: "completed",
      inputVersion: 1,
      currentDocumentVersion: 1,
      pdfStatus: "needs_attention",
    }),
    "체결 완료 · PDF 확인 필요",
  );
  assert.equal(
    stageLabel({
      status: "completed",
      inputVersion: 1,
      currentDocumentVersion: 1,
      pdfStatus: "ready",
    }),
    "체결 완료",
  );
  assert.equal(
    stageLabel({
      status: "in_progress",
      inputVersion: 1,
      currentDocumentVersion: null,
      pdfStatus: "not_requested",
    }),
    "계약서 생성 대기",
  );
});
test("목록 query를 안전하게 정규화한다", () => {
  assert.deepEqual(parseListQuery({ page: "-1", status: "unknown" }), {
    page: 1,
    limit: 20,
  });
  assert.deepEqual(parseListQuery({ page: "2", status: "completed" }), {
    page: 2,
    limit: 20,
    status: "completed",
  });
});
test("메뉴·명령 권한과 멱등키, 로그인 복귀 경로를 연결한다", () => {
  assert.equal(roleCanAccessMenu("super", "hostContracts"), true);
  for (const role of ["cs", "room", "reservation", "payment"] as const)
    assert.equal(roleCanAccessMenu(role, "hostContracts"), false);
  const operations = ADMIN_OPERATIONS.filter(
    (o) => o.domain === "hostContracts",
  );
  assert.ok(operations.length >= 7);
  for (const operation of operations) {
    assert.deepEqual(operation.roles, ["super"]);
    if (operation.method !== "GET")
      assert.ok(IDEMPOTENT_OPERATION_IDS.some((k) => k === operation.id));
  }
  assert.equal(
    normalizeReturnTo("/host-contracts?page=2&status=completed"),
    "/host-contracts?page=2&status=completed",
  );
  assert.equal(
    normalizeReturnTo(`/host-contracts/${id}`),
    `/host-contracts/${id}`,
  );
  assert.equal(normalizeReturnTo("/host-contracts/../users"), "/");
});

test("계약 버전이 바뀌면 이전 멱등키를 재사용하지 않는다", async () => {
  const { commandRequestKey } = await import("./models");
  const previous = { version: 1, key: "previous" };
  assert.equal(commandRequestKey(previous, 1, () => "new").key, "previous");
  assert.deepEqual(
    commandRequestKey(previous, 2, () => "new"),
    { version: 2, key: "new" },
  );
  assert.deepEqual(
    commandRequestKey(null, 2, () => "first"),
    { version: 2, key: "first" },
  );
});

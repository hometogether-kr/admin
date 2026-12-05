import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { studentApplicationDetailSchema } from "@/lib/api/operation-schemas";
import { application, ID, OTHER_ID } from "../operation-api/test-fixtures";
import {
  parseApplicationQuery,
  applicationListHref,
  applicationHref,
  applicationListSchema,
  metadataInputSchema,
  linkInputSchema,
  closeInputSchema,
  applicationChangeState,
  safePhotoHref,
} from "./models";
const current = studentApplicationDetailSchema.parse(application);
test("입주신청 목록은 처리·연결 상태와 한글·연락처 검색을 보존한다", () => {
  const q = parseApplicationQuery({
    page: "2",
    limit: "50",
    processingStatus: "received",
    linkStatus: "review",
    name: " 학생 ",
    phone: "010-12",
  });
  assert.deepEqual(q, {
    page: 2,
    limit: 50,
    processingStatus: "received",
    linkStatus: "review",
    name: "학생",
    phone: "01012",
  });
  assert.equal(
    applicationListHref(q),
    "/operation/applications?page=2&limit=50&processingStatus=received&linkStatus=review&name=%ED%95%99%EC%83%9D&phone=01012",
  );
  assert.equal(
    applicationHref(ID.toUpperCase()),
    `/operation/applications/${ID}`,
  );
});
test("잘못된 조회 값은 bounded 기본값으로 대체한다", () => {
  assert.deepEqual(
    parseApplicationQuery({
      page: "999999",
      limit: "101",
      name: ["a", "b"],
      phone: "abc",
      processingStatus: "invalid",
      linkStatus: "confirmed",
    }),
    { page: 1, limit: 20 },
  );
});
test("신청 목록 응답은 전체 답변·내부 필드를 제거한다", () => {
  const data = applicationListSchema.parse({
    items: [
      {
        ...application,
        customer: { id: OTHER_ID, name: "학생", crmRaw: "secret" },
      },
    ],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    crmRaw: "secret",
  });
  assert.equal("answers" in data.items[0], false);
  assert.equal(JSON.stringify(data).includes("secret"), false);
  assert.equal(data.items[0].customer?.id, OTHER_ID);
});
test("신청 복귀 경로는 검색과 빈 GET 필드를 정규화한다", () => {
  assert.equal(
    normalizeReturnTo(
      "/operation/applications?processingStatus=&linkStatus=review&name=&phone=010-12&limit=20",
    ),
    "/operation/applications?linkStatus=review&phone=01012&limit=20",
  );
  assert.equal(
    normalizeReturnTo(`/operation/applications/${ID}`),
    `/operation/applications/${ID}`,
  );
  for (const path of [
    "/operation/applications/new",
    "/operation/applications?linkStatus=confirmed",
    "/operation/applications?processingStatus=received&processingStatus=closed",
    `/operation/applications/${ID}?customerId=${OTHER_ID}`,
    "/operation/applications?returnTo=https://evil.test",
    "/operation/rooms?processingStatus=received",
  ])
    assert.equal(normalizeReturnTo(path), "/");
});
test("정정은 지정한 항목만 보내고 공란은 null로 삭제한다", () => {
  assert.deepEqual(
    metadataInputSchema.parse({
      id: ID,
      expectedVersion: "3",
      guardianPhone: "+82 (10) 1234-5678",
      school: "   ",
    }),
    {
      id: ID,
      expectedVersion: 3,
      guardianPhone: "+821012345678",
      school: null,
    },
  );
  assert.deepEqual(
    metadataInputSchema.parse({
      id: ID,
      expectedVersion: "3",
      school: " 학교 ",
    }),
    { id: ID, expectedVersion: 3, school: "학교" },
  );
});
test("정정은 빈 변경·허용하지 않은 필드·전화·길이·버전을 거절한다", () => {
  for (const patch of [
    {},
    { answers: {} },
    { guardianPhone: "abc" },
    { guardianPhone: "123" },
    { guardianPhone: "１２３４５６７" },
    { school: "a".repeat(201) },
    { guardianRelation: "a".repeat(51) },
    { acquisitionSource: "a".repeat(201) },
    { school: "학교", expectedVersion: "0" },
    { school: "학교", expectedVersion: "2147483648" },
  ])
    assert.equal(
      metadataInputSchema.safeParse({ id: ID, expectedVersion: "3", ...patch })
        .success,
      false,
    );
});
test("연결은 게스트 UUID와 버전만 허용하고 이탈은 필수 사유를 다듬는다", () => {
  assert.deepEqual(
    linkInputSchema.parse({
      id: ID,
      expectedVersion: "3",
      customerId: OTHER_ID,
    }),
    { id: ID, expectedVersion: 3, customerId: OTHER_ID },
  );
  assert.equal(
    linkInputSchema.safeParse({
      id: ID,
      expectedVersion: "3",
      customerId: "bad",
    }).success,
    false,
  );
  assert.equal(
    closeInputSchema.parse({
      id: ID,
      expectedVersion: "3",
      reason: " 일정 변경 ",
    }).reason,
    "일정 변경",
  );
  for (const reason of ["", "  ", "a".repeat(2001)])
    assert.equal(
      closeInputSchema.safeParse({ id: ID, expectedVersion: "3", reason })
        .success,
      false,
    );
});
test("수신한 최신 충돌은 입력을 보존하고 해당 응답 확인 전 재전송을 막는다", () => {
  const result = {
    kind: "error" as const,
    message: "conflict",
    conflict: {
      target: "application" as const,
      current: { ...current, version: 4, school: "최신학교" },
    },
  };
  const state = applicationChangeState(current, 3, result, null);
  assert.equal(state.current.school, "최신학교");
  assert.equal(state.needsAcknowledgment, true);
  const acceptance = { result, version: 4 };
  assert.equal(
    applicationChangeState(current, 3, result, acceptance).needsAcknowledgment,
    false,
  );
  assert.equal(
    applicationChangeState(current, 3, { ...result }, acceptance)
      .needsAcknowledgment,
    true,
  );
  assert.equal(
    applicationChangeState({ ...current, version: 5 }, 3, result, acceptance)
      .needsAcknowledgment,
    true,
  );
});
test("성공의 최신 버전을 쓰고 외부 갱신과 확정·이탈 상태를 구별한다", () => {
  const success = {
    kind: "success" as const,
    message: "saved",
    data: { ...current, version: 4 },
  };
  assert.equal(
    applicationChangeState(current, 3, success, null).needsAcknowledgment,
    false,
  );
  assert.equal(
    applicationChangeState({ ...current, version: 5 }, 3, success, null)
      .needsAcknowledgment,
    true,
  );
  for (const processingStatus of ["contracted", "closed"] as const)
    assert.equal(
      applicationChangeState(
        { ...current, processingStatus },
        3,
        { kind: "idle" },
        null,
      ).canDecide,
      false,
    );
  assert.equal(
    applicationChangeState(current, 3, { kind: "idle" }, null).canDecide,
    true,
  );
  assert.equal(
    applicationChangeState(
      { ...current, version: 2147483647 },
      2147483647,
      { kind: "idle" },
      null,
    ).canWrite,
    false,
  );
});
test("다른 신청의 결과 스냅샷은 현재 신청에 적용하지 않는다", () => {
  const result = {
    kind: "success" as const,
    message: "saved",
    data: { ...current, id: OTHER_ID, version: 10 },
  };
  assert.equal(applicationChangeState(current, 3, result, null).current.id, ID);
});
test("사진 링크는 HTTPS만 허용하고 자격증명·실행 URL은 거절한다", () => {
  assert.equal(
    safePhotoHref("https://example.com/photo?id=1"),
    "https://example.com/photo?id=1",
  );
  for (const href of [
    null,
    "javascript:alert(1)",
    "data:text/html,x",
    "http://example.com",
    "https://user:pass@example.com",
    "//example.com",
  ])
    assert.equal(safePhotoHref(href), null);
});

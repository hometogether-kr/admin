import assert from "node:assert/strict";
import { test } from "node:test";
import { ADMIN_OPERATIONS } from "@/lib/api/operations";
import { normalizeReturnTo } from "@/lib/auth/return-to";
import { detailPath, pagePath, karrotList, karrotDetail, memoInput } from "./schema";

const id = "9f3dd07e-dee1-41b3-81b4-a1e66b9f08a9";
const submittedAt = "2026-12-28T01:00:00.000Z";
const row = { id, name: "김○영", submittedAt, region: "노원구", completed: false };

test("당근 상담 권한과 복귀 경로", () => {
  const operations = ADMIN_OPERATIONS.filter(({ id }) => id.startsWith("KRT-"));
  assert.equal(operations.length, 4);
  for (const op of operations) assert.deepEqual(op.roles, ["cs", "super"]);
  assert.equal(normalizeReturnTo(pagePath(2)), pagePath(2));
  assert.equal(normalizeReturnTo(detailPath(id)), detailPath(id));
  assert.equal(normalizeReturnTo(detailPath("../users")), "/");
});

test("목록에서는 연락처와 메모를 내려받지 않는다", () => {
  assert.ok(karrotList.safeParse({ items: [row], totalPages: 1 }).success);
  for (const extra of [{ phone: "01000000000" }, { memo: "내부 기록" }]) {
    assert.equal(karrotList.safeParse({ items: [{ ...row, ...extra }], totalPages: 1 }).success, false);
  }
});

test("상세에서 미응답 및 복수 응답과 검수 중 발송 제외를 구분한다", () => {
  const detail = karrotDetail.parse({
    ...row, phone: "01000000000", memo: "", version: 1,
    answers: [{ questionId: "1", question: "기타", answer: null },
      { questionId: "2", question: "항목", answer: ["A", "B"] }],
    deliveries: [{ kind: "received", state: "excluded", reason: "disabled", updatedAt: submittedAt }],
  });
  assert.equal(detail.answers[0].answer, null);
  assert.equal(detail.deliveries[0].reason, "disabled");
  assert.ok(memoInput.safeParse({ id, version: 1, memo: "" }).success);
  assert.equal(memoInput.safeParse({ id, version: 1, memo: "가".repeat(2001) }).success, false);
});
